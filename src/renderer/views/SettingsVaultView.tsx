import React, { useEffect, useState } from 'react';
import {
  Shield,
  History,
  RotateCcw,
  Download,
  Upload,
  Palette,
  Bell,
  MapPin,
  GitBranch,
  CheckCircle2,
  Trash2,
  AppWindow,
  Save,
  Users,
  HardDrive,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  AnimationLevel,
  AuthStatus,
  SnapshotMeta,
  VaultData,
  WallpaperPreset,
} from '@shared/types';
import {
  ACCENT_PALETTES,
  CITY_PRESETS,
  PRAYER_METHODS,
  SEASON_THEMES,
} from '@shared/themes';
import { getT } from '@shared/i18n';
import {
  deleteCloudAccountAndData,
  deleteLocalProfile,
  enableWebCryptoOnActiveProfile,
  exportVaultJsonFile,
  getActiveLocalProfileId,
  importBackupIntoActiveVault,
  isCloudWebMode,
  listLocalProfiles,
  selectLocalProfile,
  wipeAllLocalBrowserData,
} from '../webAdapter';

interface SettingsVaultViewProps {
  vault: VaultData;
  authStatus: AuthStatus;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
  onReplaceVault: (next: VaultData) => void;
  onAuthStatusChange: (next: AuthStatus) => void;
  onOpenProfiles?: () => void;
}

const isDesktop = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

export const SettingsVaultView: React.FC<SettingsVaultViewProps> = ({
  vault,
  authStatus,
  onUpdate,
  onReplaceVault,
  onAuthStatusChange,
  onOpenProfiles,
}) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const isWeb = isCloudWebMode();
  const isLocalProfile = Boolean(getActiveLocalProfileId());
  const jsonFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [snapLabel, setSnapLabel] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [feedback, setFeedback] = useState('');
  const [repoInfo, setRepoInfo] = useState<{ path: string; isGitRepo: boolean; userDataPath: string } | null>(null);

  // Password / PIN / WebCrypto / Deletion forms
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pinPw, setPinPw] = useState('');
  const [newPin, setNewPin] = useState('');
  const [webPassphrase, setWebPassphrase] = useState('');
  const [webPassConfirm, setWebPassConfirm] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const activeLocalId = getActiveLocalProfileId();
  const activeLocalMeta = listLocalProfiles().find((p) => p.id === activeLocalId);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  useEffect(() => {
    window.daylight.snapshots.list().then(setSnapshots).catch(() => {});
    window.daylight.app.getRepoInfo().then(setRepoInfo).catch(() => {});
  }, []);

  const handleCreateSnapshot = async () => {
    const meta = await window.daylight.snapshots.create(
      snapLabel.trim() || `Manual backup (${new Date().toLocaleTimeString()})`
    );
    setSnapshots((prev) => [meta, ...prev]);
    setSnapLabel('');
    flash('Restore point created.');
  };

  const handleRestore = async (id: string, label: string) => {
    if (!confirm(`Restore "${label}"? A safety snapshot of your current state will be saved first.`)) return;
    const res = await window.daylight.snapshots.restore(id);
    onReplaceVault(res.vault);
    setSnapshots(res.snapshots);
    flash('Restored cleanly! Safety snapshot saved.');
  };

  const handleDeleteSnapshot = async (id: string) => {
    const next = await window.daylight.snapshots.remove(id);
    setSnapshots(next);
  };

  const handleExportEncrypted = async () => {
    try {
      const res = await window.daylight.snapshots.exportEncrypted(backupPassphrase);
      if (!res.canceled) flash(`Encrypted backup saved to ${res.filePath}`);
    } catch (err: any) {
      flash(err?.message ?? 'Export failed');
    }
  };

  const handleImportEncrypted = async () => {
    try {
      const res = await window.daylight.snapshots.importEncrypted(backupPassphrase);
      if (!res.canceled && res.vault) {
        onReplaceVault(res.vault);
        const list = await window.daylight.snapshots.list();
        setSnapshots(list);
        flash('Backup imported & previous state saved!');
      }
    } catch (err: any) {
      flash(err?.message ?? 'Import failed (check passphrase).');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await window.daylight.auth.changePassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      flash('Master password updated.');
    } catch (err: any) {
      flash(err?.message ?? 'Failed to update password.');
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const status = await window.daylight.auth.setPin(pinPw, newPin || null);
      onAuthStatusChange(status);
      setPinPw('');
      setNewPin('');
      flash(newPin ? 'Quick PIN updated.' : 'Quick PIN removed.');
    } catch (err: any) {
      flash(err?.message ?? 'Failed to update PIN.');
    }
  };

  const handleCreateShortcut = async () => {
    const res = await window.daylight.app.createDesktopShortcut();
    flash(res.message);
  };

  const presetOptions: { id: WallpaperPreset; label: string }[] = [
    { id: 'auto', label: t.settings.autoSeason },
    { id: 'spring', label: isAr ? SEASON_THEMES.spring.labelAr : SEASON_THEMES.spring.labelEn },
    { id: 'summer', label: isAr ? SEASON_THEMES.summer.labelAr : SEASON_THEMES.summer.labelEn },
    { id: 'autumn', label: isAr ? SEASON_THEMES.autumn.labelAr : SEASON_THEMES.autumn.labelEn },
    { id: 'winter', label: isAr ? SEASON_THEMES.winter.labelAr : SEASON_THEMES.winter.labelEn },
    { id: 'ramadan', label: isAr ? SEASON_THEMES.ramadan.labelAr : SEASON_THEMES.ramadan.labelEn },
    { id: 'eid-fitr', label: isAr ? SEASON_THEMES['eid-fitr'].labelAr : SEASON_THEMES['eid-fitr'].labelEn },
    { id: 'eid-adha', label: isAr ? SEASON_THEMES['eid-adha'].labelAr : SEASON_THEMES['eid-adha'].labelEn },
    { id: 'christmas', label: isAr ? SEASON_THEMES.christmas.labelAr : SEASON_THEMES.christmas.labelEn },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t.settings.title}</h1>
          <p className="text-xs mt-1 flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
            <HardDrive className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>
              {!isWeb
                ? isAr
                  ? 'مخزن محلي مشفر على جهازك (AES-256-GCM)'
                  : 'Encrypted locally on this computer (AES-256-GCM)'
                : isLocalProfile
                ? isAr
                  ? 'محفوظ محلياً في هذا المتصفح فقط (لا يتزامن بين الأجهزة إلا مع المزامنة السحابية الاختيارية)'
                  : 'Stored locally in this browser on this device (does not sync across devices unless Cloud Sync is connected)'
                : isAr
                ? 'متصل بالمزامنة السحابية الاختيارية عبر الأجهزة'
                : 'Synced across signed-in devices via optional Cloud Sync'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenProfiles && (
            <button
              type="button"
              onClick={onOpenProfiles}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{isAr ? 'الملفات الشخصية والنسخ الاحتياطي' : 'Profiles & JSON Backups'}</span>
            </button>
          )}
          {feedback && (
            <div className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {feedback}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Profile & Location */}
        <div className="lg:col-span-6 glass-card p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            <MapPin className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{t.settings.profileSection}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.displayName}</span>
              <input
                type="text"
                className="glass-input w-full px-3 py-2 text-sm"
                value={vault.profile.name}
                onChange={(e) => onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, name: e.target.value } }))}
              />
            </label>

            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.city}</span>
              <select
                className="glass-input w-full px-3 py-2 text-sm"
                value={CITY_PRESETS.findIndex((c) => c.city === vault.profile.city)}
                onChange={(e) => {
                  const c = CITY_PRESETS[Number(e.target.value)];
                  if (!c) return;
                  onUpdate((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, city: c.city, country: c.country, latitude: c.lat, longitude: c.lon, prayerMethod: c.method },
                  }));
                }}
              >
                {CITY_PRESETS.map((c, i) => (
                  <option key={c.city} value={i}>{c.city}, {c.country}</option>
                ))}
              </select>
            </label>

            <label className="text-xs space-y-1 block sm:col-span-2">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.prayerMethod}</span>
              <select
                className="glass-input w-full px-3 py-2 text-xs"
                value={vault.profile.prayerMethod}
                onChange={(e) => onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, prayerMethod: Number(e.target.value) } }))}
              >
                {PRAYER_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>{isAr ? m.labelAr : m.labelEn}</option>
                ))}
              </select>
            </label>

            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.tempUnit}</span>
              <select
                className="glass-input w-full px-3 py-2 text-xs"
                value={vault.profile.tempUnit}
                onChange={(e) => onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, tempUnit: e.target.value as 'C' | 'F' } }))}
              >
                <option value="C">Celsius (°C)</option>
                <option value="F">Fahrenheit (°F)</option>
              </select>
            </label>

            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.timeFormat}</span>
              <select
                className="glass-input w-full px-3 py-2 text-xs"
                value={vault.profile.timeFormat}
                onChange={(e) => onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, timeFormat: e.target.value as '12h' | '24h' } }))}
              >
                <option value="12h">12-hour (AM/PM)</option>
                <option value="24h">24-hour</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>Water goal (ml)</span>
              <input
                type="number"
                step={250}
                className="glass-input w-full px-3 py-1.5 text-xs tabular"
                value={vault.settings.waterGoalMl}
                onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, waterGoalMl: Math.max(500, Number(e.target.value)) } }))}
              />
            </label>
            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>Cup size (ml)</span>
              <input
                type="number"
                step={50}
                className="glass-input w-full px-3 py-1.5 text-xs tabular"
                value={vault.settings.waterCupMl}
                onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, waterCupMl: Math.max(100, Number(e.target.value)) } }))}
              />
            </label>
          </div>
        </div>

        {/* Appearance, Wallpapers & Occasions */}
        <div className="lg:col-span-6 glass-card p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{t.settings.themeSection}</span>
          </div>

          <label className="text-xs space-y-1 block">
            <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.wallpaper}</span>
            <select
              className="glass-input w-full px-3 py-2 text-sm"
              value={vault.settings.wallpaperPreset}
              onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, wallpaperPreset: e.target.value as WallpaperPreset } }))}
            >
              {presetOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </label>

          <div>
            <span className="text-xs font-semibold block mb-1.5" style={{ color: 'var(--ink-secondary)' }}>{t.settings.accent}</span>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ACCENT_PALETTES) as (keyof typeof ACCENT_PALETTES)[]).map((k) => {
                const pal = ACCENT_PALETTES[k];
                const active = vault.settings.accentColor === k;
                return (
                  <button
                    key={k}
                    onClick={() => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, accentColor: k } }))}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition ${
                      active ? 'border-[var(--ink-primary)] bg-[var(--surface-hover)]' : 'border-transparent bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full" style={{ background: pal.light }} />
                    {isAr ? pal.labelAr : pal.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{t.settings.animations}</span>
              <select
                className="glass-input w-full px-3 py-2 text-xs"
                value={vault.settings.animationLevel}
                onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, animationLevel: e.target.value as AnimationLevel } }))}
              >
                <option value="full">{t.settings.animFull}</option>
                <option value="subtle">{t.settings.animSubtle}</option>
                <option value="off">{t.settings.animOff}</option>
              </select>
            </label>
            <label className="text-xs space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? 'تعديل التاريخ الهجري (رؤية الهلال)' : 'Hijri Date Offset (Moon Sighting)'}
              </span>
              <select
                className="glass-input w-full px-3 py-2 text-xs tabular"
                value={vault.settings.hijriOffsetDays ?? 0}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, hijriOffsetDays: Number(e.target.value) },
                  }))
                }
              >
                <option value={-2}>-2 days</option>
                <option value={-1}>-1 day</option>
                <option value={0}>0 (Standard AlAdhan)</option>
                <option value={1}>+1 day</option>
                <option value={2}>+2 days</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={vault.settings.showHijriDate}
                onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, showHijriDate: e.target.checked } }))}
              />
              <span>{t.settings.showHijri}</span>
            </label>
          </div>
        </div>

        {/* Always Running, Tray & Notifications */}
        <div className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{t.settings.alwaysRunningSection}</span>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-subtle)] cursor-pointer">
              <span>{isAr ? 'تنبيهات تعارض المواعيد في اليوم والتقويم' : 'Scheduling conflict alerts on Today & Calendar'}</span>
              <input
                type="checkbox"
                checked={vault.settings.conflictReminders !== false}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, conflictReminders: e.target.checked },
                  }))
                }
              />
            </label>
            {isDesktop && (
              <>
                <label className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-subtle)] cursor-pointer">
                  <span>{t.settings.keepTray}</span>
                  <input
                    type="checkbox"
                    checked={vault.settings.keepRunningInTray}
                    onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, keepRunningInTray: e.target.checked } }))}
                  />
                </label>
                <label className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-subtle)] cursor-pointer">
                  <span>{t.settings.launchStartup}</span>
                  <input
                    type="checkbox"
                    checked={vault.settings.launchAtStartup}
                    onChange={async (e) => {
                      const val = e.target.checked;
                      onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, launchAtStartup: val } }));
                      await window.daylight.app.setStartup(val);
                    }}
                  />
                </label>
              </>
            )}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {([
                ['prayers', 'Prayer times'],
                ['supplements', 'Vitamins & Meds'],
                ['water', 'Hydration checks'],
                ['classes', 'University classes'],
                ['exams', 'Upcoming exams'],
                ['gym', 'Gym reminders'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 p-2 rounded-xl bg-[var(--surface-subtle)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vault.settings.notifications[key]}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          notifications: { ...prev.settings.notifications, [key]: e.target.checked },
                        },
                      }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {isDesktop && (
              <button
                onClick={handleCreateShortcut}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5"
                style={{ background: 'var(--accent)' }}
              >
                <AppWindow className="w-3.5 h-3.5" />
                Create Desktop Shortcut
              </button>
            )}
            <button
              onClick={() => window.daylight.app.testNotification()}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]"
            >
              Test Notification
            </button>
          </div>
        </div>

        {/* Security & Authentication */}
        <div className="lg:col-span-6 glass-card p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            <Shield className="w-4 h-4 text-emerald-500" />
            <span>{t.settings.securitySection}</span>
          </div>

          <label className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[var(--surface-subtle)]">
            <span className="font-semibold">{t.settings.autoLock}</span>
            <select
              className="glass-input px-2.5 py-1 text-xs"
              value={vault.settings.autoLockMinutes}
              onChange={(e) => onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, autoLockMinutes: Number(e.target.value) } }))}
            >
              <option value={0}>Never</option>
              <option value={5}>5 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={60}>60 min</option>
            </select>
          </label>

          {!isWeb ? (
            <>
              <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="password" className="glass-input px-3 py-1.5 text-xs" placeholder="Current password" value={curPw} onChange={(e) => setCurPw(e.target.value)} required />
                <input type="password" className="glass-input px-3 py-1.5 text-xs" placeholder="New password" value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                <button type="submit" className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white">
                  {t.settings.changePassword}
                </button>
              </form>

              <form onSubmit={handleSetPin} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="password" className="glass-input px-3 py-1.5 text-xs" placeholder="Master password" value={pinPw} onChange={(e) => setPinPw(e.target.value)} required />
                <input type="password" inputMode="numeric" maxLength={6} className="glass-input px-3 py-1.5 text-xs tabular" placeholder={authStatus.hasPin ? 'New PIN (blank removes)' : 'Set 4-6 digit PIN'} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} />
                <button type="submit" className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)]">
                  {t.settings.managePin}
                </button>
              </form>
            </>
          ) : isLocalProfile ? (
            <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-500" />
                  {isAr ? 'تشفير الملف المحلي في المتصفح (AES-GCM-256)' : 'Local Browser Vault Encryption (AES-GCM-256)'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${activeLocalMeta?.encrypted ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'}`}>
                  {activeLocalMeta?.encrypted ? (isAr ? 'مشفّر' : 'Encrypted') : (isAr ? 'غير مشفّر' : 'Unencrypted')}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'اسم العرض وحده ليس تشفيراً. يمكنك حماية هذا الملف بكلمة مرور قوية (8+ أحرف) لتشفير بياناتك في المتصفح عبر Web Crypto (PBKDF2 + AES-GCM-256).'
                  : 'A display name is not encryption. Set an 8+ character passphrase to encrypt this profile at rest in browser storage using Web Crypto (PBKDF2-SHA256 + AES-GCM-256).'}
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (webPassphrase.length < 8) {
                    flash('Passphrase must be at least 8 characters.');
                    return;
                  }
                  if (webPassphrase !== webPassConfirm) {
                    flash('Passphrases do not match.');
                    return;
                  }
                  try {
                    await enableWebCryptoOnActiveProfile(webPassphrase);
                    setWebPassphrase('');
                    setWebPassConfirm('');
                    flash('Local profile encrypted with AES-GCM-256!');
                  } catch (err: any) {
                    flash(err?.message ?? 'Encryption failed.');
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                <input
                  type="password"
                  minLength={8}
                  placeholder={isAr ? 'كلمة مرور التشفير (8+)' : 'Passphrase (8+ chars)'}
                  value={webPassphrase}
                  onChange={(e) => setWebPassphrase(e.target.value)}
                  className="glass-input px-3 py-1.5 text-xs"
                  required
                />
                <input
                  type="password"
                  minLength={8}
                  placeholder={isAr ? 'تأكيد كلمة المرور' : 'Confirm passphrase'}
                  value={webPassConfirm}
                  onChange={(e) => setWebPassConfirm(e.target.value)}
                  className="glass-input px-3 py-1.5 text-xs"
                  required
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {activeLocalMeta?.encrypted
                    ? isAr
                      ? 'تحديث كلمة التشفير'
                      : 'Rotate passphrase'
                    : isAr
                    ? 'تفعيل التشفير'
                    : 'Encrypt profile'}
                </button>
              </form>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {isAr
                ? 'أنت مسجل الدخول عبر Supabase Auth مع عزل كامل للبيانات (Row-Level Security) بحيث لا يمكن لأي مستخدم آخر قراءة أو تعديل خزنتك.'
                : 'Authenticated via Supabase Auth (JWT + bcrypt) with strict PostgreSQL Row-Level Security (auth.uid() = user_id) isolating your vault from all other users.'}
            </div>
          )}
        </div>

        {/* Restore Points / Rollback */}
        <div className="lg:col-span-8 glass-card p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            <History className="w-4 h-4 text-amber-500" />
            <span>{t.settings.rollbackSection}</span>
          </div>
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            {t.settings.restoreWarning}
          </p>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              className="glass-input flex-1 min-w-[200px] px-3 py-2 text-xs"
              placeholder="Restore point label (e.g. Before exam week changes)"
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
            />
            <button
              onClick={handleCreateSnapshot}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5"
              style={{ background: 'var(--accent)' }}
            >
              <Save className="w-3.5 h-3.5" />
              {t.settings.createSnapshot}
            </button>
          </div>

          <div className="space-y-2 max-h-[260px] scroll-area">
            {snapshots.map((s) => (
              <div key={s.id} className="p-3 rounded-xl bg-[var(--surface-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold flex items-center gap-2">
                    <span>{s.label}</span>
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded-full bg-white/60 dark:bg-white/10">
                      {s.reason}
                    </span>
                  </div>
                  <div className="tabular text-[10px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {new Date(s.createdAt).toLocaleString()} · {s.counts.tasks} tasks · {s.counts.courses} courses · {s.counts.exams} exams · {s.counts.notes} notes · sha:{s.checksum}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleRestore(s.id, s.label)}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-500/30 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {t.settings.restore}
                  </button>
                  <button
                    onClick={() => handleDeleteSnapshot(s.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Backup Export/Import + Git Info */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-5 space-y-3">
            <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              {isAr ? 'النسخ الاحتياطي الشخصي (تصدير واستيراد)' : 'Personal Backups (Export & Import)'}
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const file = exportVaultJsonFile(vault);
                  flash(isAr ? `تم تصدير ${file}` : `Exported ${file}`);
                }}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تصدير نسخة JSON احتياطية' : 'Export JSON Backup'}</span>
              </button>
              <input
                ref={jsonFileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const imported = await importBackupIntoActiveVault(text);
                    onReplaceVault(imported);
                    const list = await window.daylight.snapshots.list();
                    setSnapshots(list);
                    flash(isAr ? 'تم استيراد ملف JSON وحفظ نسخة أمان!' : 'JSON backup imported & safety snapshot saved!');
                  } catch (err: any) {
                    flash(err?.message ?? 'Invalid JSON backup file.');
                  }
                }}
              />
              <button
                type="button"
                onClick={() => jsonFileInputRef.current?.click()}
                className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isAr ? 'استيراد نسخة JSON احتياطية' : 'Import JSON Backup'}</span>
              </button>
            </div>
            {!isWeb && (
              <div className="pt-2 border-t border-[var(--glass-border)] space-y-2">
                <input
                  type="password"
                  className="glass-input w-full px-3 py-2 text-xs"
                  placeholder="Encrypted backup passphrase (6+ chars)"
                  value={backupPassphrase}
                  onChange={(e) => setBackupPassphrase(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleExportEncrypted}
                    className="py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center justify-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.settings.exportEncrypted}</span>
                  </button>
                  <button
                    onClick={handleImportEncrypted}
                    className="py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center justify-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t.settings.importBackup}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {isDesktop && (
            <div className="glass-card p-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <GitBranch className="w-3.5 h-3.5" />
                <span>{t.settings.gitSection}</span>
              </div>
              {repoInfo && (
                <>
                  <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    Repo: <code className="break-all">{repoInfo.path}</code>
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    Git initialized: <b>{repoInfo.isGitRepo ? 'Yes' : 'No'}</b>
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                    Encrypted vault lives safely outside Git in AppData so your private data is never uploaded to GitHub.
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Custom Special Occasions Manager */}
      <CustomOccasionsCard vault={vault} onUpdate={onUpdate} />

      {/* Account Deletion & Local Data Wipe (Phase 9E) */}
      {isWeb && (
        <div className="glass-card p-5 space-y-3 border border-rose-500/30">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-400">
            <AlertTriangle className="w-4 h-4" />
            <span>
              {isAr ? 'إدارة حذف البيانات والحساب' : 'Data & Account Deletion'}
            </span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {isAr
              ? 'يمكنك تصدير نسخة احتياطية JSON أولاً، ثم حذف الملف المحلي الحالي أو مسح جميع بيانات المتصفح والمستندات المخزنة على هذا الجهاز، أو حذف حساب المزامنة السحابية نهائياً.'
              : 'Export a JSON backup first if needed. Below you can delete the active local profile, wipe all browser & IndexedDB data on this device, or permanently delete your Cloud Sync account and server records.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {activeLocalId && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm('Delete the current local profile from this browser?')) return;
                  deleteLocalProfile(activeLocalId);
                  const nextId = getActiveLocalProfileId();
                  if (nextId) {
                    const nextV = await selectLocalProfile(nextId);
                    onReplaceVault(nextV);
                  } else {
                    const locked = await window.daylight.auth.lock();
                    onAuthStatusChange(locked);
                  }
                }}
                className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer"
              >
                {isAr ? 'حذف الملف المحلي الحالي' : 'Delete Current Local Profile'}
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                if (
                  !confirm(
                    'Wipe ALL local profiles, cached Surahs, and uploaded documents from this browser?'
                  )
                ) {
                  return;
                }
                await wipeAllLocalBrowserData();
                const locked = await window.daylight.auth.lock();
                onAuthStatusChange(locked);
              }}
              className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer"
            >
              {isAr ? 'مسح جميع البيانات المحلية على هذا المتصفح' : 'Wipe All Local Browser Data'}
            </button>

            {!isLocalProfile && !vault.isDemo && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder='Type "DELETE" to confirm account removal'
                  className="glass-input px-3 py-1.5 text-xs min-w-[230px]"
                />
                <button
                  type="button"
                  disabled={deleteConfirmText.trim() !== 'DELETE'}
                  onClick={async () => {
                    try {
                      await deleteCloudAccountAndData();
                      setDeleteConfirmText('');
                      const locked = await window.daylight.auth.lock();
                      onAuthStatusChange(locked);
                    } catch (err: any) {
                      flash(err?.message ?? 'Could not delete cloud account.');
                    }
                  }}
                  className="min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white cursor-pointer"
                >
                  {isAr ? 'حذف الحساب السحابي نهائياً' : 'Permanently Delete Cloud Account'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};

const CustomOccasionsCard: React.FC<{
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}> = ({ vault, onUpdate }) => {
  const isAr = vault.settings.language === 'ar';
  const [name, setName] = useState('');
  const [dateMMDD, setDateMMDD] = useState('01-01');
  const [theme, setTheme] = useState<'spring' | 'summer' | 'autumn' | 'winter' | 'ramadan' | 'eid' | 'christmas'>('spring');
  const list = vault.settings.customOccasions ?? [];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^\d{2}-\d{2}$/.test(dateMMDD)) return;
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        customOccasions: [
          ...(prev.settings.customOccasions ?? []),
          {
            id: `occ_${Date.now()}`,
            name: name.trim(),
            greetingEn: name.trim(),
            greetingAr: name.trim(),
            dateMMDD,
            theme,
          },
        ],
      },
    }));
    setName('');
  };

  return (
    <div className="glass-card p-5 space-y-3">
      <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
        {isAr ? 'مناسبات خاصة مخصصة (تُفعّل تلقائياً في موعدها)' : 'Custom special occasions (auto-activate in Auto theme mode)'}
      </div>
      <form onSubmit={handleAdd} className="flex flex-wrap gap-2">
        <input
          type="text"
          className="glass-input flex-1 min-w-[180px] px-3 py-2 text-xs"
          placeholder={isAr ? 'اسم المناسبة (مثلاً: عيد ميلادي أو يوم التخرج)' : 'Occasion name (e.g. Graduation Day)'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          type="text"
          className="glass-input w-24 px-3 py-2 text-xs tabular"
          placeholder="MM-DD"
          value={dateMMDD}
          onChange={(e) => setDateMMDD(e.target.value)}
          pattern="\d{2}-\d{2}"
          required
        />
        <select
          className="glass-input px-3 py-2 text-xs"
          value={theme}
          onChange={(e) => setTheme(e.target.value as any)}
        >
          <option value="spring">Spring</option>
          <option value="summer">Summer</option>
          <option value="autumn">Autumn</option>
          <option value="winter">Winter</option>
          <option value="ramadan">Ramadan</option>
          <option value="eid-fitr">Eid al-Fitr</option>
          <option value="eid-adha">Eid al-Adha</option>
          <option value="christmas">Winter Lights</option>
        </select>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white"
          style={{ background: 'var(--accent)' }}
        >
          {isAr ? 'إضافة' : 'Add'}
        </button>
      </form>
      {list.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {list.map((o) => (
            <span
              key={o.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs"
            >
              <span className="tabular font-semibold" style={{ color: 'var(--accent)' }}>{o.dateMMDD}</span>
              <span>{o.name}</span>
              <span className="opacity-60">({o.theme})</span>
              <button
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      customOccasions: (prev.settings.customOccasions ?? []).filter((x) => x.id !== o.id),
                    },
                  }))
                }
                className="hover:text-rose-400"
                aria-label={`Remove ${o.name}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
