import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  powerMonitor,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { SecurityManager } from './security';
import { VaultStore } from './store';
import { ExternalServices } from './services';
import type { NoteColor, PrayerName, VaultData } from '../shared/types';
import { todayKey, uid } from '../shared/defaults';

// Keep app name clean for Windows notifications & userData directory
app.setName('Daylight Planner');

const ROOT_DIR = path.resolve(__dirname, '../..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ICON_PNG = path.join(ROOT_DIR, 'assets', 'daylight.png');
const ICON_ICO = path.join(ROOT_DIR, 'assets', 'daylight.ico');

let mainWindow: BrowserWindow | null = null;
let quickNoteWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

let security: SecurityManager;
let store: VaultStore;
let services: ExternalServices;

const notifiedKeys = new Set<string>();
let lastWaterNotifyTs = 0;

function getAppIcon() {
  const iconPath = fs.existsSync(ICON_ICO) ? ICON_ICO : fs.existsSync(ICON_PNG) ? ICON_PNG : '';
  if (iconPath) {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) return img;
  }
  return undefined;
}

function getTrayIcon() {
  if (fs.existsSync(ICON_PNG)) {
    const img = nativeImage.createFromPath(ICON_PNG);
    if (!img.isEmpty()) return img.resize({ width: 16, height: 16 });
  }
  return nativeImage.createEmpty();
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 660,
    show: false,
    title: 'Daylight Planner',
    backgroundColor: '#eef3f9',
    autoHideMenuBar: true,
    icon: getAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  win.loadFile(path.join(DIST_DIR, 'index.html'));

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  // Prevent unintended navigation away from app bundle; validate external URLs strictly
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (!url.includes('\0')) {
        const parsed = new URL(url);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          shell.openExternal(parsed.toString());
        }
      }
    } catch {
      // Reject malformed URLs
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  win.on('close', (event) => {
    const keepTray = store?.getCached()?.settings.keepRunningInTray ?? true;
    if (!isQuitting && keepTray && tray) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  return win;
}

function showMainWindow(): void {
  if (!mainWindow) {
    mainWindow = createMainWindow();
  } else {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
}

function openQuickNoteWindow(payload?: {
  noteId?: string;
  title?: string;
  content?: string;
  color?: NoteColor;
}): void {
  if (!security.isUnlocked()) {
    showMainWindow();
    return;
  }

  if (quickNoteWindow && !quickNoteWindow.isDestroyed()) {
    quickNoteWindow.show();
    quickNoteWindow.focus();
    if (payload) {
      quickNoteWindow.webContents.send('quicknote:payload', payload);
    }
    return;
  }

  quickNoteWindow = new BrowserWindow({
    width: 360,
    height: 360,
    minWidth: 280,
    minHeight: 260,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    resizable: true,
    transparent: false,
    backgroundColor: '#fef9c3',
    title: 'Daylight Quick Note',
    icon: getAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  quickNoteWindow.loadFile(path.join(DIST_DIR, 'quick-note.html'));
  quickNoteWindow.webContents.once('did-finish-load', () => {
    quickNoteWindow?.webContents.send('quicknote:payload', payload ?? {
      title: '',
      content: '',
      color: 'butter',
    });
  });

  quickNoteWindow.on('closed', () => {
    quickNoteWindow = null;
  });
}

function createTray(): void {
  try {
    tray = new Tray(getTrayIcon());
    tray.setToolTip('Daylight Planner — Running');
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Open Daylight Planner', click: () => showMainWindow() },
      { label: 'Quick Pop-up Note (Ctrl+Alt+N)', click: () => openQuickNoteWindow() },
      { type: 'separator' },
      {
        label: 'Lock Planner',
        click: () => {
          lockVault();
          showMainWindow();
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Daylight',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => showMainWindow());
  } catch {
    tray = null;
  }
}

function lockVault(): void {
  security.lock();
  store.unload();
  if (quickNoteWindow && !quickNoteWindow.isDestroyed()) {
    quickNoteWindow.close();
  }
  const status = security.getStatus(0);
  mainWindow?.webContents.send('auth:locked', status);
}

function sendNotification(title: string, body: string): void {
  if (!Notification.isSupported()) return;
  try {
    const n = new Notification({
      title,
      body,
      icon: fs.existsSync(ICON_PNG) ? ICON_PNG : undefined,
      silent: false,
    });
    n.on('click', () => showMainWindow());
    n.show();
  } catch {
    // Non-fatal
  }
}

function minutesFromHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

async function runSchedulerTick(): Promise<void> {
  if (!security.isUnlocked()) return;
  const vault = store.getCached();
  if (!vault) return;

  // Auto-lock check
  const autoLockMin = vault.settings.autoLockMinutes;
  if (autoLockMin > 0) {
    const idleSec = powerMonitor.getSystemIdleTime();
    if (idleSec >= autoLockMin * 60) {
      lockVault();
      return;
    }
  }

  const now = new Date();
  const dateKey = todayKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const prefs = vault.settings.notifications;
  const isAr = vault.settings.language === 'ar';

  // Prune old notification keys when day rolls over
  for (const k of notifiedKeys) {
    if (!k.startsWith(dateKey)) notifiedKeys.delete(k);
  }

  // 1) Prayer reminders
  if (prefs.prayers) {
    try {
      const pData = await services.getPrayerTimes(
        dateKey,
        vault.profile.latitude,
        vault.profile.longitude,
        vault.profile.prayerMethod,
        false
      );
      const names: PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      for (const name of names) {
        const key = `${dateKey}:prayer:${name}`;
        if (notifiedKeys.has(key)) continue;
        const pMin = minutesFromHHMM(pData.timings[name]);
        if (nowMin === pMin) {
          notifiedKeys.add(key);
          sendNotification(
            isAr ? `حان وقت صلاة ${name}` : `${name} Prayer Time`,
            isAr ? `${pData.timings[name]} — ${vault.profile.city}` : `${pData.timings[name]} in ${vault.profile.city}`
          );
        }
      }
    } catch { /* ignore */ }
  }

  // 2) Supplements / Vitamins / Medications
  if (prefs.supplements) {
    const day = now.getDay();
    for (const sup of vault.supplements) {
      if (!sup.active || !sup.reminderEnabled) continue;
      if (!sup.days.includes(day)) continue;
      if (sup.logs[dateKey]) continue;
      const key = `${dateKey}:sup:${sup.id}`;
      if (notifiedKeys.has(key)) continue;
      const sMin = minutesFromHHMM(sup.time);
      if (nowMin === sMin) {
        notifiedKeys.add(key);
        sendNotification(
          isAr ? `تذكير: ${sup.name}` : `Reminder: ${sup.name}`,
          `${sup.dose}${sup.notes ? ` · ${sup.notes}` : ''}`
        );
      }
    }
  }

  // 3) Classes today
  if (prefs.classes) {
    const day = now.getDay();
    for (const course of vault.courses) {
      for (const slot of course.slots) {
        if (slot.dayOfWeek !== day) continue;
        const key = `${dateKey}:cls:${slot.id}`;
        if (notifiedKeys.has(key)) continue;
        const startMin = minutesFromHHMM(slot.start);
        if (nowMin >= startMin - prefs.leadMinutes && nowMin < startMin) {
          notifiedKeys.add(key);
          sendNotification(
            isAr ? `محاضرة قريباً: ${course.code}` : `Class soon: ${course.code}`,
            `${course.title} (${slot.start}) · ${slot.room || course.room}`
          );
        }
      }
    }
  }

  // 4) Upcoming exams (day before at 20:00 or morning of exam)
  if (prefs.exams) {
    for (const exam of vault.exams) {
      if (exam.completed) continue;
      if (exam.date === dateKey) {
        const key = `${dateKey}:exam:${exam.id}`;
        if (notifiedKeys.has(key)) continue;
        const startMin = minutesFromHHMM(exam.startTime);
        if (nowMin >= startMin - 60 && nowMin < startMin) {
          notifiedKeys.add(key);
          sendNotification(
            isAr ? `امتحان اليوم: ${exam.title}` : `Exam in <1 hour: ${exam.title}`,
            `${exam.startTime} · ${exam.room}${exam.seat ? ` (${exam.seat})` : ''}`
          );
        }
      }
    }
  }

  // 5) Water reminder between 09:00 and 22:00
  if (prefs.water && now.getHours() >= 9 && now.getHours() <= 22) {
    const currentMl = vault.waterLogs[dateKey] ?? 0;
    const intervalMs = Math.max(30, prefs.waterIntervalMin) * 60_000;
    if (currentMl < vault.settings.waterGoalMl && Date.now() - lastWaterNotifyTs > intervalMs) {
      if (lastWaterNotifyTs > 0) {
        sendNotification(
          isAr ? 'وقت شرب الماء' : 'Hydration check',
          isAr
            ? `${currentMl} / ${vault.settings.waterGoalMl} مل اليوم`
            : `${currentMl} / ${vault.settings.waterGoalMl} ml today`
        );
      }
      lastWaterNotifyTs = Date.now();
    }
  }
}

function requireUnlockedVault(): VaultData {
  if (!security.isUnlocked()) {
    throw new Error('Vault is locked.');
  }
  return store.load();
}

function registerIpcHandlers(): void {
  // --- Auth ---
  ipcMain.handle('auth:status', () => {
    const autoLock = store.getCached()?.settings.autoLockMinutes ?? 30;
    return security.getStatus(autoLock);
  });

  ipcMain.handle('auth:setup', (_e, payload) => {
    security.setup(String(payload.password ?? ''), payload.pin ? String(payload.pin) : undefined);
    const vault = store.initializeNewVault(String(payload.name ?? '').trim(), {
      city: String(payload.city ?? 'Cairo'),
      country: String(payload.country ?? 'Egypt'),
      lat: Number(payload.lat ?? 30.0444),
      lon: Number(payload.lon ?? 31.2357),
      method: Number(payload.method ?? 5),
    });
    return {
      status: security.getStatus(vault.settings.autoLockMinutes),
      vault,
    };
  });

  ipcMain.handle('auth:unlockPassword', (_e, password: string) => {
    security.unlockWithPassword(String(password ?? ''));
    const vault = store.load();
    return {
      status: security.getStatus(vault.settings.autoLockMinutes),
      vault,
    };
  });

  ipcMain.handle('auth:unlockPin', (_e, pin: string) => {
    security.unlockWithPin(String(pin ?? ''));
    const vault = store.load();
    return {
      status: security.getStatus(vault.settings.autoLockMinutes),
      vault,
    };
  });

  ipcMain.handle('auth:lock', () => {
    lockVault();
    return security.getStatus(30);
  });

  ipcMain.handle('auth:changePassword', (_e, currentPassword: string, newPassword: string) => {
    security.changePassword(String(currentPassword ?? ''), String(newPassword ?? ''));
    return true;
  });

  ipcMain.handle('auth:setPin', (_e, currentPassword: string, pin: string | null) => {
    security.setPin(String(currentPassword ?? ''), pin ? String(pin) : null);
    const autoLock = store.getCached()?.settings.autoLockMinutes ?? 30;
    return security.getStatus(autoLock);
  });

  // --- Vault ---
  ipcMain.handle('vault:get', () => requireUnlockedVault());

  ipcMain.handle('vault:save', (_e, data: VaultData) => {
    requireUnlockedVault();
    const saved = store.save(data);
    return saved;
  });

  // --- Snapshots / Rollback ---
  ipcMain.handle('snapshots:list', () => {
    requireUnlockedVault();
    return store.listSnapshots();
  });

  ipcMain.handle('snapshots:create', (_e, label: string) => {
    requireUnlockedVault();
    return store.createSnapshot(String(label ?? 'Manual restore point'), 'manual');
  });

  ipcMain.handle('snapshots:restore', (_e, id: string) => {
    requireUnlockedVault();
    const vault = store.restoreSnapshot(String(id));
    mainWindow?.webContents.send('vault:updated', vault);
    return { vault, snapshots: store.listSnapshots() };
  });

  ipcMain.handle('snapshots:remove', (_e, id: string) => {
    requireUnlockedVault();
    store.deleteSnapshot(String(id));
    return store.listSnapshots();
  });

  ipcMain.handle('snapshots:exportEncrypted', async (_e, passphrase: string) => {
    const vault = requireUnlockedVault();
    if (!passphrase || passphrase.length < 6) {
      throw new Error('Backup passphrase must be at least 6 characters.');
    }
    const res = await dialog.showSaveDialog({
      title: 'Export Encrypted Daylight Backup',
      defaultPath: `daylight-backup-${todayKey()}.daylight-backup`,
      filters: [{ name: 'Daylight Backup', extensions: ['daylight-backup', 'json'] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    const encrypted = security.exportWithPassphrase(vault, passphrase);
    fs.writeFileSync(res.filePath, encrypted, 'utf8');
    return { canceled: false, filePath: res.filePath };
  });

  ipcMain.handle('snapshots:importEncrypted', async (_e, passphrase: string) => {
    const current = requireUnlockedVault();
    const res = await dialog.showOpenDialog({
      title: 'Import Daylight Backup',
      filters: [{ name: 'Daylight Backup', extensions: ['daylight-backup', 'json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths[0]) return { canceled: true };
    const raw = fs.readFileSync(res.filePaths[0], 'utf8');
    const imported = security.importWithPassphrase<VaultData>(raw, passphrase);
    store.createSnapshot('Auto safety backup before import', 'pre-import', current);
    const saved = store.save(imported);
    mainWindow?.webContents.send('vault:updated', saved);
    return { canceled: false, vault: saved };
  });

  ipcMain.handle('snapshots:exportJson', async () => {
    const vault = requireUnlockedVault();
    const res = await dialog.showSaveDialog({
      title: 'Export Readable JSON',
      defaultPath: `daylight-export-${todayKey()}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    fs.writeFileSync(res.filePath, JSON.stringify(vault, null, 2), 'utf8');
    return { canceled: false, filePath: res.filePath };
  });

  // --- Live external services (main process, cached, non-blocking) ---
  ipcMain.handle('services:weather', (_e, lat: number, lon: number, force = false) =>
    services.getWeather(Number(lat), Number(lon), Boolean(force))
  );

  ipcMain.handle(
    'services:prayers',
    (_e, dateKey: string, lat: number, lon: number, method: number, force = false) =>
      services.getPrayerTimes(String(dateKey), Number(lat), Number(lon), Number(method), Boolean(force))
  );

  ipcMain.handle(
    'services:football',
    (_e, dateKey: string, enabledLeagues: string[], favoriteTeams: string[], force = false) =>
      services.getFootballMatches(
        String(dateKey),
        Array.isArray(enabledLeagues) ? enabledLeagues : [],
        Array.isArray(favoriteTeams) ? favoriteTeams : [],
        Boolean(force)
      )
  );

  ipcMain.handle('services:surah', (_e, num: number) => services.getSurahText(Number(num)));

  // --- App shell & Quick Note ---
  ipcMain.handle('app:openQuickNote', (_e, payload) => {
    openQuickNoteWindow(payload);
  });

  ipcMain.handle('app:closeQuickNote', () => {
    if (quickNoteWindow && !quickNoteWindow.isDestroyed()) {
      quickNoteWindow.close();
    }
  });

  ipcMain.handle(
    'app:saveQuickNote',
    (_e, payload: { id?: string; title: string; content: string; color: NoteColor }) => {
      const vault = requireUnlockedVault();
      const now = Date.now();
      const title = String(payload.title ?? '').trim();
      const content = String(payload.content ?? '').trim();
      if (!title && !content) return false;

      let notes = [...vault.notes];
      if (payload.id) {
        const idx = notes.findIndex((n) => n.id === payload.id);
        if (idx >= 0) {
          notes[idx] = { ...notes[idx], title, content, color: payload.color, updatedAt: now };
        } else {
          notes.unshift({
            id: payload.id,
            title: title || 'Quick Note',
            content,
            color: payload.color,
            pinned: false,
            tags: ['popup'],
            createdAt: now,
            updatedAt: now,
            isQuickCapture: true,
          });
        }
      } else {
        notes.unshift({
          id: uid('note'),
          title: title || 'Quick Note',
          content,
          color: payload.color,
          pinned: false,
          tags: ['popup'],
          createdAt: now,
          updatedAt: now,
          isQuickCapture: true,
        });
      }
      const saved = store.save({ ...vault, notes });
      mainWindow?.webContents.send('vault:updated', saved);
      return true;
    }
  );

  ipcMain.handle('app:setStartup', (_e, enabled: boolean) => {
    try {
      if (process.platform === 'win32') {
        app.setLoginItemSettings({
          openAtLogin: Boolean(enabled),
          path: process.execPath,
          args: [ROOT_DIR],
        });
      }
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('app:testNotification', () => {
    sendNotification('Daylight Planner', 'Desktop notifications are working smoothly.');
    return true;
  });

  ipcMain.handle('app:getVersion', () => app.getVersion());

  ipcMain.handle('app:getRepoInfo', () => ({
    path: ROOT_DIR,
    isGitRepo: fs.existsSync(path.join(ROOT_DIR, '.git')),
    userDataPath: app.getPath('userData'),
  }));

  ipcMain.handle('app:createDesktopShortcut', () => {
    return new Promise<{ ok: boolean; message: string }>((resolve) => {
      const script = path.join(ROOT_DIR, 'scripts', 'create-shortcut.mjs');
      if (!fs.existsSync(script)) {
        resolve({ ok: false, message: 'Shortcut script not found.' });
        return;
      }
      execFile(process.execPath, [script], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }, (err, stdout, stderr) => {
        if (err) {
          resolve({ ok: false, message: stderr || err.message });
        } else {
          resolve({ ok: true, message: stdout.trim() || 'Desktop shortcut created.' });
        }
      });
    });
  });
}

// Single-instance lock: launching again focuses existing window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(() => {
    const dataDir = path.join(app.getPath('userData'), 'vault');
    security = new SecurityManager(dataDir);
    store = new VaultStore(dataDir, security);
    services = new ExternalServices(store.getCacheDir());

    registerIpcHandlers();
    mainWindow = createMainWindow();
    createTray();

    // Global shortcut: Ctrl+Alt+N pops up Quick Note from anywhere on Windows
    try {
      globalShortcut.register('CommandOrControl+Alt+N', () => openQuickNoteWindow());
    } catch {
      // Non-fatal if OS rejects shortcut
    }

    // Check reminders & idle auto-lock every 30 seconds without blocking UI
    setInterval(() => {
      runSchedulerTick().catch(() => {});
    }, 30_000);
  });

  app.on('before-quit', () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) {
      app.quit();
    }
  });
}
