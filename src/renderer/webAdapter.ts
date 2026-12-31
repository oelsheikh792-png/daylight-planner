// Local-first multi-profile browser & mobile PWA adapter with isolated Demo Mode,
// optional Web Crypto passphrase encryption, and optional Supabase Cloud Sync.
import type { DaylightAPI } from '../main/preload';
import type {
  AuthStatus,
  EnabledModules,
  FootballMatch,
  FootballResponse,
  LocalProfileMeta,
  PrayerTimesData,
  SnapshotMeta,
  SurahReaderData,
  VaultData,
  WeatherData,
} from '../shared/types';
import { createCleanWeeklySplits, createDefaultVault, createDemoVault, todayKey, uid } from '../shared/defaults';
import { CITY_PRESETS, DEFAULT_MODULES, LEAGUE_CATALOG } from '../shared/themes';
import { OFFLINE_VERIFIED_SURAHS } from '../shared/azkar';
import { supabase } from './supabaseClient';
import {
  cacheSurahInIdb,
  clearAllIdbData,
  decryptJsonWebCrypto,
  encryptJsonWebCrypto,
  readCachedSurahFromIdb,
  type WebEncryptedEnvelope,
} from './utils/idbStorage';

const CACHE_PREFIX = 'daylight_cloud_cache_';

// Legacy single-guest keys (preserved & auto-migrated once into multi-profile store)
const LEGACY_GUEST_ACTIVE_KEY = 'daylight_guest_active_v1';
const LEGACY_GUEST_VAULT_KEY = 'daylight_guest_vault_v1';
const LEGACY_GUEST_SNAPS_KEY = 'daylight_guest_snaps_v1';
const LEGACY_DEMO_VAULT_V3 = 'daylight_web_demo_vault_v3';

// Multi-profile local storage keys
const PROFILES_INDEX_KEY = 'daylight_profiles_index_v1';
const ACTIVE_PROFILE_KEY = 'daylight_active_profile_v1';
const PROFILE_VAULT_PREFIX = 'daylight_profile_vault_';
const PROFILE_ENC_PREFIX = 'daylight_profile_enc_';
const PROFILE_SNAPS_PREFIX = 'daylight_profile_snaps_';

// Isolated Demo Mode keys (never mixed with real profiles!)
const DEMO_ACTIVE_KEY = 'daylight_demo_mode_active_v1';
const DEMO_VAULT_KEY = 'daylight_demo_mode_vault_v1';

const PROFILE_COLORS = [
  '#10b981',
  '#22d3ee',
  '#a78bfa',
  '#f59e0b',
  '#38bdf8',
  '#fb7185',
];

// In-memory unlocked cache for WebCrypto-protected browser profiles (cleared on lock/reload)
const unlockedEncryptedCache = new Map<
  string,
  { passphrase: string; vault: VaultData; snaps: LocalSnap[] }
>();

// Serialises encrypted writes so an older one can never overwrite a newer one.
let encQueue: Promise<unknown> = Promise.resolve();
function persistEncrypted(key: string, value: unknown, passphrase: string): Promise<void> {
  const job = encQueue.then(async () => {
    const env = await encryptJsonWebCrypto(value, passphrase);
    localStorage.setItem(key, JSON.stringify(env));
  });
  encQueue = job.catch(() => {});
  return job;
}

interface LocalSnap {
  meta: SnapshotMeta;
  data: VaultData;
}

export function normalizeVaultData(raw: Partial<VaultData> | null | undefined, fallbackName = ''): VaultData {
  const base = createDefaultVault(fallbackName);
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    isDemo: Boolean(raw.isDemo),
    profile: {
      ...base.profile,
      ...(raw.profile ?? {}),
      name: typeof raw.profile?.name === 'string' ? raw.profile.name : fallbackName,
    },
    settings: {
      ...base.settings,
      ...(raw.settings ?? {}),
      hijriOffsetDays: typeof raw.settings?.hijriOffsetDays === 'number' ? raw.settings.hijriOffsetDays : 0,
      conflictReminders: raw.settings?.conflictReminders ?? true,
      waterUnit: raw.settings?.waterUnit ?? 'ml',
      modules: { ...DEFAULT_MODULES, ...(raw.settings?.modules ?? {}) },
      notifications: {
        ...base.settings.notifications,
        ...(raw.settings?.notifications ?? {}),
        categories: {
          ...base.settings.notifications.categories,
          ...(raw.settings?.notifications?.categories ?? {}),
        },
        dhikr: {
          enabled: raw.settings?.notifications?.dhikr?.enabled ?? false,
          intervalMinutes: raw.settings?.notifications?.dhikr?.intervalMinutes ?? 120,
          includeQuranVerses: raw.settings?.notifications?.dhikr?.includeQuranVerses ?? true,
          includeAzkar: raw.settings?.notifications?.dhikr?.includeAzkar ?? true,
        },
      },
      football: {
        ...base.settings.football,
        ...(raw.settings?.football ?? {}),
        matchReminders: Array.isArray(raw.settings?.football?.matchReminders)
          ? raw.settings.football.matchReminders
          : [],
      },
    },
    quran: {
      ...base.quran,
      ...(raw.quran ?? {}),
      wirdLogs: raw.quran?.wirdLogs ?? {},
      hifzItems: Array.isArray(raw.quran?.hifzItems) ? raw.quran.hifzItems : [],
      bookmarks: Array.isArray(raw.quran?.bookmarks) ? raw.quran.bookmarks : [],
      lastReadSurah: raw.quran?.lastReadSurah ?? 1,
      lastReadAyah: raw.quran?.lastReadAyah ?? 1,
    },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    supplements: Array.isArray(raw.supplements) ? raw.supplements : [],
    workoutSplits:
      Array.isArray(raw.workoutSplits) && raw.workoutSplits.length > 0
        ? raw.workoutSplits
        : createCleanWeeklySplits(),
    workoutSessions: Array.isArray(raw.workoutSessions) ? raw.workoutSessions : [],
    courses: Array.isArray(raw.courses) ? raw.courses : [],
    exams: Array.isArray(raw.exams) ? raw.exams : [],
    assignments: Array.isArray(raw.assignments) ? raw.assignments : [],
    studySessions: Array.isArray(raw.studySessions) ? raw.studySessions : [],
    academicDocs: Array.isArray(raw.academicDocs) ? raw.academicDocs : [],
    azkarLogs: raw.azkarLogs ?? {},
    tasbeehTotal: typeof raw.tasbeehTotal === 'number' ? raw.tasbeehTotal : 0,
    notificationHistory: Array.isArray(raw.notificationHistory) ? raw.notificationHistory : [],
    pomodoroLogs: raw.pomodoroLogs ?? {},
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    timeBlocks: Array.isArray(raw.timeBlocks) ? raw.timeBlocks : [],
    calendarEvents: Array.isArray(raw.calendarEvents)
      ? raw.calendarEvents.map((ev) => ({
          ...ev,
          allDay: ev.allDay ?? !ev.startTime,
        }))
      : [],
    customTrackers: Array.isArray(raw.customTrackers) ? raw.customTrackers : [],
    waterLogs: raw.waterLogs ?? {},
    sleepLogs: raw.sleepLogs ?? {},
    prayerLogs: raw.prayerLogs ?? {},
    journal: raw.journal ?? {},
  };
}

function readProfilesIndexRaw(): LocalProfileMeta[] | null {
  try {
    const raw = localStorage.getItem(PROFILES_INDEX_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalProfileMeta[]) : null;
  } catch {
    return null;
  }
}

function writeProfilesIndex(list: LocalProfileMeta[]): void {
  try {
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

function ensureMigratedProfilesIndex(): LocalProfileMeta[] {
  const existing = readProfilesIndexRaw();
  if (existing !== null) return existing;

  try {
    const legacyRaw =
      localStorage.getItem(LEGACY_GUEST_VAULT_KEY) ??
      localStorage.getItem(LEGACY_DEMO_VAULT_V3);
    if (legacyRaw) {
      const parsed = normalizeVaultData(JSON.parse(legacyRaw), '');
      const migratedId = uid('prf');
      const now = Date.now();
      const meta: LocalProfileMeta = {
        id: migratedId,
        name: parsed.profile.name.trim(),
        avatarColor: PROFILE_COLORS[0],
        city: parsed.profile.city || 'Cairo',
        createdAt: now,
        lastActiveAt: now,
      };
      localStorage.setItem(`${PROFILE_VAULT_PREFIX}${migratedId}`, JSON.stringify(parsed));

      const legacySnaps = localStorage.getItem(LEGACY_GUEST_SNAPS_KEY);
      if (legacySnaps) {
        localStorage.setItem(`${PROFILE_SNAPS_PREFIX}${migratedId}`, legacySnaps);
      }

      writeProfilesIndex([meta]);
      if (localStorage.getItem(LEGACY_GUEST_ACTIVE_KEY) === '1') {
        localStorage.setItem(ACTIVE_PROFILE_KEY, migratedId);
      }
      return [meta];
    }
  } catch {
    /* ignore */
  }

  writeProfilesIndex([]);
  return [];
}

export function isDemoModeActive(): boolean {
  try {
    return localStorage.getItem(DEMO_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

export async function enterDemoWorkspace(): Promise<VaultData> {
  setActiveLocalProfileId(null);
  try {
    localStorage.setItem(DEMO_ACTIVE_KEY, '1');
    const existing = localStorage.getItem(DEMO_VAULT_KEY);
    if (existing) {
      return normalizeVaultData({ ...JSON.parse(existing), isDemo: true }, 'Demo Workspace');
    }
    const freshDemo = createDemoVault(CITY_PRESETS[0]);
    localStorage.setItem(DEMO_VAULT_KEY, JSON.stringify(freshDemo));
    return freshDemo;
  } catch {
    return createDemoVault(CITY_PRESETS[0]);
  }
}

export function exitDemoWorkspace(): void {
  try {
    localStorage.removeItem(DEMO_ACTIVE_KEY);
  } catch {
    /* ignore */
  }
}

export function resetDemoWorkspace(): VaultData {
  const fresh = createDemoVault(CITY_PRESETS[0]);
  try {
    localStorage.setItem(DEMO_VAULT_KEY, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

export function listLocalProfiles(): LocalProfileMeta[] {
  return [...ensureMigratedProfilesIndex()].sort((a, b) => b.lastActiveAt - a.lastActiveAt);
}

export function getActiveLocalProfileId(): string | null {
  if (isDemoModeActive()) return null;
  const list = ensureMigratedProfilesIndex();
  try {
    const id = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (id && list.some((p) => p.id === id)) {
      const meta = list.find((p) => p.id === id);
      if (meta?.encrypted && !unlockedEncryptedCache.has(id)) {
        return null; // Encrypted profile requires passphrase unlock on reload!
      }
      return id;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function setActiveLocalProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.removeItem(DEMO_ACTIVE_KEY);
      localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_PROFILE_KEY);
    }
  } catch {
    /* ignore */
  }
}

function readProfileVault(profileId: string): VaultData {
  const mem = unlockedEncryptedCache.get(profileId);
  if (mem) return mem.vault;

  const list = ensureMigratedProfilesIndex();
  const meta = list.find((p) => p.id === profileId);
  if (meta?.encrypted) {
    throw new Error('Profile is encrypted at rest. Enter your passphrase to unlock it.');
  }
  try {
    const raw = localStorage.getItem(`${PROFILE_VAULT_PREFIX}${profileId}`);
    if (raw) {
      return normalizeVaultData(JSON.parse(raw), meta?.name ?? '');
    }
  } catch {
    /* ignore */
  }
  const fresh = createDefaultVault(meta?.name ?? '', CITY_PRESETS[0]);
  try {
    localStorage.setItem(`${PROFILE_VAULT_PREFIX}${profileId}`, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

function writeProfileVault(profileId: string, v: VaultData): VaultData {
  const next: VaultData = { ...v, isDemo: false, updatedAt: Date.now() };
  const list = ensureMigratedProfilesIndex();
  const meta = list.find((p) => p.id === profileId);

  if (meta?.encrypted) {
    const mem = unlockedEncryptedCache.get(profileId);
    if (mem) {
      unlockedEncryptedCache.set(profileId, { ...mem, vault: next });
      persistEncrypted(`${PROFILE_ENC_PREFIX}${profileId}`, next, mem.passphrase)
        .then(() => localStorage.removeItem(`${PROFILE_VAULT_PREFIX}${profileId}`))
        .catch(() => {});
    }
  } else {
    try {
      localStorage.setItem(`${PROFILE_VAULT_PREFIX}${profileId}`, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  const updatedList = list.map((p) =>
    p.id === profileId
      ? {
          ...p,
          name: next.profile.name.trim(),
          city: next.profile.city,
          lastActiveAt: next.updatedAt,
        }
      : p
  );
  writeProfilesIndex(updatedList);
  return next;
}

export async function enableWebCryptoOnActiveProfile(passphrase: string): Promise<void> {
  const profileId = getActiveLocalProfileId();
  if (!profileId) throw new Error('Switch to a local profile first.');
  const current = readProfileVault(profileId);
  const snaps = readProfileSnaps(profileId);
  await persistEncrypted(`${PROFILE_ENC_PREFIX}${profileId}`, current, passphrase);
  await persistEncrypted(`${PROFILE_SNAPS_PREFIX}${profileId}`, snaps, passphrase);
  localStorage.removeItem(`${PROFILE_VAULT_PREFIX}${profileId}`);
  unlockedEncryptedCache.set(profileId, { passphrase, vault: current, snaps });
  const list = ensureMigratedProfilesIndex().map((p) =>
    p.id === profileId ? { ...p, encrypted: true } : p
  );
  writeProfilesIndex(list);
}

export async function unlockEncryptedLocalProfile(
  profileId: string,
  passphrase: string
): Promise<VaultData> {
  const raw = localStorage.getItem(`${PROFILE_ENC_PREFIX}${profileId}`);
  if (!raw) throw new Error('Encrypted vault data not found.');
  const env = JSON.parse(raw) as WebEncryptedEnvelope;
  const decrypted = await decryptJsonWebCrypto<VaultData>(env, passphrase);
  const normalized = normalizeVaultData(decrypted);
  // Restore points: decrypt them, or encrypt ones left in plaintext by an older version.
  let snaps: LocalSnap[] = [];
  const snapsKey = `${PROFILE_SNAPS_PREFIX}${profileId}`;
  const rawSnaps = localStorage.getItem(snapsKey);
  if (rawSnaps) {
    const parsed = JSON.parse(rawSnaps);
    if (Array.isArray(parsed)) {
      snaps = parsed as LocalSnap[];
      await persistEncrypted(snapsKey, snaps, passphrase);
    } else {
      snaps = await decryptJsonWebCrypto<LocalSnap[]>(parsed as WebEncryptedEnvelope, passphrase);
    }
  }
  unlockedEncryptedCache.set(profileId, { passphrase, vault: normalized, snaps });
  setActiveLocalProfileId(profileId);
  const list = ensureMigratedProfilesIndex();
  writeProfilesIndex(
    list.map((p) => (p.id === profileId ? { ...p, lastActiveAt: Date.now() } : p))
  );
  return normalized;
}

function readProfileSnaps(profileId: string): LocalSnap[] {
  const mem = unlockedEncryptedCache.get(profileId);
  if (mem) return mem.snaps;
  try {
    const raw = localStorage.getItem(`${PROFILE_SNAPS_PREFIX}${profileId}`);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) return parsed as LocalSnap[];
  } catch {
    /* ignore */
  }
  return [];
}

function saveProfileSnap(
  profileId: string,
  label: string,
  reason: SnapshotMeta['reason'],
  data: VaultData
): SnapshotMeta {
  const serialized = JSON.stringify(data);
  const meta: SnapshotMeta = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: label || 'Local restore point',
    reason,
    createdAt: Date.now(),
    sizeBytes: serialized.length,
    checksum: `local-${serialized.length.toString(16)}`,
    counts: computeCounts(data),
  };
  const next = [{ meta, data }, ...readProfileSnaps(profileId)].slice(0, 25);
  const mem = unlockedEncryptedCache.get(profileId);
  try {
    if (mem) {
      mem.snaps = next;
      persistEncrypted(`${PROFILE_SNAPS_PREFIX}${profileId}`, next, mem.passphrase).catch(() => {});
    } else {
      localStorage.setItem(`${PROFILE_SNAPS_PREFIX}${profileId}`, JSON.stringify(next));
    }
  } catch {
    /* ignore */
  }
  return meta;
}

export async function createAndEnterLocalProfile(
  displayName: string,
  cityIdx = 0,
  importedVault?: VaultData
): Promise<VaultData> {
  exitDemoWorkspace();
  const list = ensureMigratedProfilesIndex();
  const id = uid('prf');
  const now = Date.now();
  const city = CITY_PRESETS[cityIdx] ?? CITY_PRESETS[0];
  const cleanName = displayName.trim();
  const vault = importedVault
    ? normalizeVaultData(
        {
          ...importedVault,
          isDemo: false,
          profile: {
            ...importedVault.profile,
            name: cleanName || importedVault.profile?.name?.trim() || '',
          },
        },
        cleanName
      )
    : createDefaultVault(cleanName, city);

  const meta: LocalProfileMeta = {
    id,
    name: vault.profile.name.trim(),
    avatarColor: PROFILE_COLORS[list.length % PROFILE_COLORS.length],
    city: vault.profile.city,
    createdAt: now,
    lastActiveAt: now,
    isDemo: false,
    encrypted: false,
  };

  writeProfilesIndex([meta, ...list]);
  try {
    localStorage.setItem(`${PROFILE_VAULT_PREFIX}${id}`, JSON.stringify(vault));
  } catch {
    /* ignore */
  }
  saveProfileSnap(
    id,
    importedVault ? 'Imported Backup' : 'Clean Profile Created',
    importedVault ? 'pre-import' : 'setup',
    vault
  );
  setActiveLocalProfileId(id);
  return vault;
}

export async function selectLocalProfile(profileId: string): Promise<VaultData> {
  exitDemoWorkspace();
  const list = ensureMigratedProfilesIndex();
  const found = list.find((p) => p.id === profileId);
  if (!found) {
    throw new Error('Profile not found on this device.');
  }
  if (found.encrypted && !unlockedEncryptedCache.has(profileId)) {
    throw new Error('ENCRYPTED_PROFILE_REQUIRES_PASSPHRASE');
  }
  setActiveLocalProfileId(profileId);
  const v = readProfileVault(profileId);
  writeProfilesIndex(
    list.map((p) => (p.id === profileId ? { ...p, lastActiveAt: Date.now() } : p))
  );
  return v;
}

export function deleteLocalProfile(profileId: string): LocalProfileMeta[] {
  unlockedEncryptedCache.delete(profileId);
  const list = ensureMigratedProfilesIndex().filter((p) => p.id !== profileId);
  writeProfilesIndex(list);
  try {
    localStorage.removeItem(`${PROFILE_VAULT_PREFIX}${profileId}`);
    localStorage.removeItem(`${PROFILE_ENC_PREFIX}${profileId}`);
    localStorage.removeItem(`${PROFILE_SNAPS_PREFIX}${profileId}`);
  } catch {
    /* ignore */
  }
  if (localStorage.getItem(ACTIVE_PROFILE_KEY) === profileId) {
    const nextPlain = list.find((p) => !p.encrypted);
    setActiveLocalProfileId(nextPlain?.id ?? null);
  }
  return list;
}

export async function wipeAllLocalBrowserData(): Promise<void> {
  unlockedEncryptedCache.clear();
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('daylight_') || k.startsWith('sb-'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  await clearAllIdbData();
}

export async function deleteCloudAccountAndData(): Promise<void> {
  const { error } = await supabase.rpc('delete_own_account');
  if (error) throw error;
  await supabase.auth.signOut().catch(() => {});
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(CACHE_PREFIX) || k.startsWith('sb-'))) {
        keys.push(k);
      }
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export async function enterGuestMode(): Promise<VaultData> {
  const existing = listLocalProfiles().filter((p) => !p.encrypted);
  if (existing.length > 0) {
    return selectLocalProfile(existing[0].id);
  }
  return createAndEnterLocalProfile('');
}

export function exportVaultJsonFile(vault: VaultData): string {
  const slug =
    (vault.profile.name.trim() || 'local-profile')
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28) || 'profile';
  const filename = `daylight-backup-${slug}-${todayKey()}.json`;
  const payload = {
    format: 'daylight-planner-backup-v1',
    exportedAt: new Date().toISOString(),
    vault: { ...vault, isDemo: false },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export function parseBackupJson(rawText: string): VaultData {
  const parsed = JSON.parse(rawText);
  const candidate =
    parsed && typeof parsed === 'object' && parsed.format === 'daylight-planner-backup-v1' && parsed.vault
      ? parsed.vault
      : parsed;
  if (!candidate || typeof candidate !== 'object' || (!candidate.profile && !candidate.tasks && !candidate.settings)) {
    throw new Error('This file is not a valid Daylight Planner JSON backup.');
  }
  return normalizeVaultData({ ...candidate, isDemo: false }, candidate.profile?.name ?? '');
}

export async function importBackupIntoActiveVault(rawText: string): Promise<VaultData> {
  const imported = parseBackupJson(rawText);
  const activeProfileId = getActiveLocalProfileId();
  if (activeProfileId) {
    const current = readProfileVault(activeProfileId);
    saveProfileSnap(activeProfileId, 'Auto backup before JSON import', 'pre-import', current);
    return writeProfileVault(activeProfileId, imported);
  }
  return window.daylight.vault.save(imported);
}

function cacheVault(userId: string, v: VaultData) {
  try { localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(v)); } catch { /* ignore */ }
}

function readCachedVault(userId: string): VaultData | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (raw) return normalizeVaultData(JSON.parse(raw));
  } catch { /* ignore */ }
  return null;
}

function computeCounts(v: VaultData): SnapshotMeta['counts'] {
  return {
    tasks: v.tasks.length,
    habits: v.habits.length,
    courses: v.courses.length,
    exams: v.exams.length,
    notes: v.notes.length,
    supplements: v.supplements.length,
    workouts: v.workoutSessions.length,
    hifzItems: v.quran.hifzItems.length,
  };
}

async function fetchJson<T>(url: string, timeoutMs = 6500): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

export async function signInCloud(email: string, password: string): Promise<VaultData> {
  exitDemoWorkspace();
  setActiveLocalProfileId(null);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!data.user) throw new Error('No user returned.');
  return ensureAndLoadVault(data.user.id, data.user.user_metadata);
}

export async function signUpCloud(payload: {
  email: string;
  password: string;
  name: string;
  cityIdx: number;
  modules: EnabledModules;
}): Promise<{ needsEmailConfirm: boolean; vault?: VaultData }> {
  const city = CITY_PRESETS[payload.cityIdx] ?? CITY_PRESETS[0];
  const { data, error } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      data: {
        display_name: payload.name.trim(),
        city_idx: payload.cityIdx,
        modules: payload.modules,
      },
      emailRedirectTo: window.location.origin + window.location.pathname,
    },
  });
  if (error) throw error;
  if (!data.session || !data.user) {
    return { needsEmailConfirm: true };
  }
  exitDemoWorkspace();
  setActiveLocalProfileId(null);
  const initial = createDefaultVault(payload.name.trim(), city);
  initial.settings.modules = { ...DEFAULT_MODULES, ...payload.modules };
  await saveVaultRow(data.user.id, initial);
  await createCloudSnapshot(data.user.id, 'Initial Workspace Setup', 'setup', initial).catch(() => {});
  return { needsEmailConfirm: false, vault: initial };
}

async function saveVaultRow(userId: string, v: VaultData): Promise<VaultData> {
  const next: VaultData = { ...v, isDemo: false, updatedAt: Date.now() };
  cacheVault(userId, next);
  const { error } = await supabase.from('planner_vaults').upsert(
    {
      user_id: userId,
      data: next,
      updated_at: new Date(next.updatedAt).toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
  return next;
}

async function ensureAndLoadVault(
  userId: string,
  meta?: Record<string, any>
): Promise<VaultData> {
  const { data, error } = await supabase
    .from('planner_vaults')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    const cached = readCachedVault(userId);
    if (cached) return cached;
    throw error;
  }
  if (data?.data) {
    const loaded = normalizeVaultData(data.data as VaultData);
    cacheVault(userId, loaded);
    return loaded;
  }
  const cityIdx = Number(meta?.city_idx ?? 0);
  const city = CITY_PRESETS[cityIdx] ?? CITY_PRESETS[0];
  const initial = createDefaultVault(String(meta?.display_name ?? ''), city);
  if (meta?.modules) {
    initial.settings.modules = { ...DEFAULT_MODULES, ...meta.modules };
  }
  const saved = await saveVaultRow(userId, initial);
  await createCloudSnapshot(userId, 'Initial Workspace Setup', 'setup', saved).catch(() => {});
  return saved;
}

async function createCloudSnapshot(
  userId: string,
  label: string,
  reason: SnapshotMeta['reason'],
  v: VaultData
): Promise<SnapshotMeta> {
  const serialized = JSON.stringify(v);
  const id = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const checksum = `${serialized.length.toString(16)}-${Math.abs(
    serialized.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0)
  ).toString(16)}`;
  const counts = computeCounts(v);
  const { error } = await supabase.from('planner_snapshots').insert({
    id,
    user_id: userId,
    label: label || 'Cloud restore point',
    reason,
    checksum,
    counts,
    size_bytes: serialized.length,
    data: v,
  });
  if (error) throw error;
  return {
    id,
    label,
    reason,
    createdAt: Date.now(),
    sizeBytes: serialized.length,
    checksum,
    counts,
  };
}

export function isCloudWebMode(): boolean {
  return typeof window !== 'undefined' && window.location.protocol.startsWith('http');
}

async function fetchEgyptianLeagueMatches(dateKey: string, favLower: string[]): Promise<FootballMatch[]> {
  try {
    const [dayRes, nextRes, pastRes] = await Promise.allSettled([
      fetchJson<any>(`https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=${dateKey}&s=Soccer`, 5500),
      fetchJson<any>('https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=4829', 5500),
      fetchJson<any>('https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=4829', 5500),
    ]);

    const pool: any[] = [];
    if (dayRes.status === 'fulfilled' && Array.isArray(dayRes.value?.events)) {
      pool.push(...dayRes.value.events.filter((e: any) => String(e.idLeague) === '4829'));
    }
    if (nextRes.status === 'fulfilled' && Array.isArray(nextRes.value?.events)) {
      pool.push(...nextRes.value.events.filter((e: any) => e.dateEvent === dateKey));
    }
    if (pastRes.status === 'fulfilled' && Array.isArray(pastRes.value?.events)) {
      pool.push(...pastRes.value.events.filter((e: any) => e.dateEvent === dateKey));
    }

    const seen = new Set<string>();
    const out: FootballMatch[] = [];
    for (const ev of pool) {
      const id = `tsdb_${ev.idEvent}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const homeName = String(ev.strHomeTeam ?? 'TBD');
      const awayName = String(ev.strAwayTeam ?? 'TBD');
      const hasScore = ev.intHomeScore !== null && ev.intHomeScore !== undefined && ev.intHomeScore !== '';
      const statusRaw = String(ev.strStatus ?? '').toLowerCase();
      const status: FootballMatch['status'] =
        statusRaw.includes('post') ? 'postponed' :
        statusRaw.includes('ft') || statusRaw.includes('finished') || (hasScore && ev.dateEvent < todayKey()) ? 'finished' :
        statusRaw.includes('live') || statusRaw.includes('1h') || statusRaw.includes('2h') ? 'live' :
        'scheduled';

      const kickoffIso = ev.strTimestamp
        ? new Date(ev.strTimestamp.endsWith('Z') ? ev.strTimestamp : `${ev.strTimestamp}Z`).toISOString()
        : ev.dateEvent && ev.strTime
        ? `${ev.dateEvent}T${String(ev.strTime).slice(0, 5)}:00Z`
        : '';

      const tv = typeof ev.strTVStation === 'string' && ev.strTVStation.trim()
        ? ev.strTVStation.split(/[,/]/).map((s: string) => s.trim()).filter(Boolean)
        : undefined;

      const isFav = favLower.some(
        (f) => f && (homeName.toLowerCase().includes(f) || awayName.toLowerCase().includes(f))
      );

      out.push({
        id,
        leagueSlug: 'egy.1',
        leagueName: 'Egyptian Premier League',
        leagueNameAr: 'الدوري المصري الممتاز',
        homeTeam: homeName,
        awayTeam: awayName,
        homeShort: homeName.slice(0, 3).toUpperCase(),
        awayShort: awayName.slice(0, 3).toUpperCase(),
        homeScore: hasScore ? String(ev.intHomeScore) : null,
        awayScore: hasScore ? String(ev.intAwayScore ?? '0') : null,
        homeLogo: ev.strHomeTeamBadge || undefined,
        awayLogo: ev.strAwayTeamBadge || undefined,
        kickoffIso,
        status,
        statusText: ev.strStatus || '',
        venue: ev.strVenue || undefined,
        broadcastChannels: tv && tv.length > 0 ? tv : undefined,
        provider: 'thesportsdb',
        isBigMatch: isFav || /ahly|zamalek|pyramids/i.test(`${homeName} ${awayName}`),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function installWebDemoAdapterIfNeeded(): void {
  if (typeof window === 'undefined' || window.daylight) return;

  ensureMigratedProfilesIndex();

  const updateListeners = new Set<(v: VaultData) => void>();
  const lockListeners = new Set<(s: AuthStatus) => void>();
  let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
  let activeUserId: string | null = null;
  let latestLocalUpdatedAt = 0;

  const subscribeRealtime = (userId: string) => {
    if (realtimeChannel) {
      supabase.removeChannel(realtimeChannel).catch(() => {});
      realtimeChannel = null;
    }
    activeUserId = userId;
    realtimeChannel = supabase
      .channel(`vault-sync-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'planner_vaults',
          filter: `user_id=eq.${userId}`,
        },
        (payload: any) => {
          const remote = payload.new?.data as VaultData | undefined;
          if (!remote) return;
          if (remote.updatedAt && remote.updatedAt <= latestLocalUpdatedAt) return;
          latestLocalUpdatedAt = remote.updatedAt ?? Date.now();
          const normalized = normalizeVaultData(remote);
          cacheVault(userId, normalized);
          updateListeners.forEach((cb) => cb(normalized));
        }
      )
      .subscribe();
  };

  const makeAuthStatus = (unlocked: boolean): AuthStatus => ({
    initialized: true,
    unlocked,
    hasPin: false,
    lockedUntil: null,
    failedAttempts: 0,
    autoLockMinutes: 0,
  });

  const requireUserId = async (): Promise<string> => {
    if (activeUserId) return activeUserId;
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user?.id) throw new Error('Not signed in.');
    activeUserId = data.session.user.id;
    return activeUserId;
  };

  const api: DaylightAPI = {
    auth: {
      status: async () => {
        if (isDemoModeActive()) {
          return makeAuthStatus(true);
        }
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) {
          return makeAuthStatus(true);
        }
        const { data } = await supabase.auth.getSession();
        const userId = data.session?.user?.id ?? null;
        if (userId) {
          subscribeRealtime(userId);
          return makeAuthStatus(true);
        }
        return makeAuthStatus(false);
      },
      setup: async () => { throw new Error('Use Start Planning.'); },
      unlockPassword: async () => { throw new Error('Use Start Planning.'); },
      unlockPin: async () => { throw new Error('Use Start Planning.'); },
      lock: async () => {
        if (isDemoModeActive()) {
          exitDemoWorkspace();
          const s = makeAuthStatus(false);
          lockListeners.forEach((cb) => cb(s));
          return s;
        }
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) {
          unlockedEncryptedCache.delete(localProfileId);
          setActiveLocalProfileId(null);
          const s = makeAuthStatus(false);
          lockListeners.forEach((cb) => cb(s));
          return s;
        }
        if (realtimeChannel) {
          await supabase.removeChannel(realtimeChannel).catch(() => {});
          realtimeChannel = null;
        }
        activeUserId = null;
        await supabase.auth.signOut().catch(() => {});
        const s = makeAuthStatus(false);
        lockListeners.forEach((cb) => cb(s));
        return s;
      },
      changePassword: async (_cur, next) => {
        if (isDemoModeActive() || getActiveLocalProfileId()) {
          throw new Error('Local profiles do not use a cloud account password.');
        }
        const { error } = await supabase.auth.updateUser({ password: next });
        if (error) throw error;
        return true;
      },
      setPin: async () => makeAuthStatus(true),
    },
    vault: {
      get: async () => {
        if (isDemoModeActive()) {
          return enterDemoWorkspace();
        }
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) return readProfileVault(localProfileId);
        const { data } = await supabase.auth.getSession();
        if (!data.session?.user) throw new Error('No active profile.');
        const uidVal = data.session.user.id;
        subscribeRealtime(uidVal);
        const v = await ensureAndLoadVault(uidVal, data.session.user.user_metadata);
        latestLocalUpdatedAt = v.updatedAt ?? 0;
        return v;
      },
      save: async (v) => {
        if (isDemoModeActive()) {
          const demoNext: VaultData = { ...v, isDemo: true, updatedAt: Date.now() };
          try {
            localStorage.setItem(DEMO_VAULT_KEY, JSON.stringify(demoNext));
          } catch {
            /* ignore */
          }
          return demoNext;
        }
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) return writeProfileVault(localProfileId, v);
        const uidVal = await requireUserId();
        latestLocalUpdatedAt = Date.now();
        const saved = await saveVaultRow(uidVal, { ...v, updatedAt: latestLocalUpdatedAt });
        return saved;
      },
      onUpdated: (cb) => { updateListeners.add(cb); return () => updateListeners.delete(cb); },
      onLocked: (cb) => { lockListeners.add(cb); return () => lockListeners.delete(cb); },
    },
    snapshots: {
      list: async () => {
        if (isDemoModeActive()) return [];
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) return readProfileSnaps(localProfileId).map((s) => s.meta);
        const uidVal = await requireUserId();
        const { data, error } = await supabase
          .from('planner_snapshots')
          .select('id, label, reason, checksum, counts, size_bytes, created_at')
          .eq('user_id', uidVal)
          .order('created_at', { ascending: false })
          .limit(30);
        if (error) throw error;
        return (data ?? []).map((row: any): SnapshotMeta => ({
          id: row.id,
          label: row.label,
          reason: row.reason,
          checksum: row.checksum,
          counts: row.counts,
          sizeBytes: row.size_bytes,
          createdAt: new Date(row.created_at).getTime(),
        }));
      },
      create: async (label) => {
        if (isDemoModeActive()) {
          throw new Error('Switch to a personal profile to save restore points.');
        }
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) return saveProfileSnap(localProfileId, label, 'manual', readProfileVault(localProfileId));
        const uidVal = await requireUserId();
        const current = await ensureAndLoadVault(uidVal);
        return createCloudSnapshot(uidVal, label, 'manual', current);
      },
      restore: async (id) => {
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) {
          const snaps = readProfileSnaps(localProfileId);
          const found = snaps.find((s) => s.meta.id === id);
          if (!found) throw new Error('Snapshot not found.');
          saveProfileSnap(localProfileId, 'Auto safety backup before restore', 'pre-restore', readProfileVault(localProfileId));
          const saved = writeProfileVault(localProfileId, normalizeVaultData(found.data));
          updateListeners.forEach((cb) => cb(saved));
          return { vault: saved, snapshots: readProfileSnaps(localProfileId).map((s) => s.meta) };
        }
        const uidVal = await requireUserId();
        const current = await ensureAndLoadVault(uidVal);
        await createCloudSnapshot(uidVal, 'Auto safety backup before restore', 'pre-restore', current);
        const { data, error } = await supabase
          .from('planner_snapshots')
          .select('data')
          .eq('user_id', uidVal)
          .eq('id', id)
          .single();
        if (error || !data?.data) throw new Error('Snapshot not found.');
        latestLocalUpdatedAt = Date.now();
        const restored = await saveVaultRow(uidVal, { ...normalizeVaultData(data.data as VaultData), updatedAt: latestLocalUpdatedAt });
        updateListeners.forEach((cb) => cb(restored));
        const list = await api.snapshots.list();
        return { vault: restored, snapshots: list };
      },
      remove: async (id) => {
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) {
          const next = readProfileSnaps(localProfileId).filter((s) => s.meta.id !== id);
          const mem = unlockedEncryptedCache.get(localProfileId);
          try {
            if (mem) {
              mem.snaps = next;
              await persistEncrypted(`${PROFILE_SNAPS_PREFIX}${localProfileId}`, next, mem.passphrase);
            } else {
              localStorage.setItem(`${PROFILE_SNAPS_PREFIX}${localProfileId}`, JSON.stringify(next));
            }
          } catch {
            /* ignore */
          }
          return next.map((s) => s.meta);
        }
        const uidVal = await requireUserId();
        await supabase.from('planner_snapshots').delete().eq('user_id', uidVal).eq('id', id);
        return api.snapshots.list();
      },
      exportEncrypted: async () => {
        alert('Use "Export Encrypted Web Backup" or "Export JSON Backup" in Settings.');
        return { canceled: true };
      },
      importEncrypted: async () => {
        alert('Use "Import JSON Backup" in Settings.');
        return { canceled: true };
      },
      exportJson: async () => {
        if (isDemoModeActive()) {
          const demo = await enterDemoWorkspace();
          const f = exportVaultJsonFile(demo);
          return { canceled: false, filePath: f };
        }
        const localProfileId = getActiveLocalProfileId();
        const v = localProfileId
          ? readProfileVault(localProfileId)
          : await ensureAndLoadVault(await requireUserId());
        const filename = exportVaultJsonFile(v);
        return { canceled: false, filePath: filename };
      },
    },
    services: {
      weather: async (lat, lon) => {
        try {
          const raw = await fetchJson<any>(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=7`
          );
          return {
            tempC: Math.round(raw.current.temperature_2m),
            feelsLikeC: Math.round(raw.current.apparent_temperature),
            humidity: Math.round(raw.current.relative_humidity_2m),
            windKmh: Math.round(raw.current.wind_speed_10m),
            weatherCode: Number(raw.current.weather_code ?? 0),
            isDay: Number(raw.current.is_day ?? 1) === 1,
            highC: Math.round(raw.daily.temperature_2m_max[0] ?? raw.current.temperature_2m),
            lowC: Math.round(raw.daily.temperature_2m_min[0] ?? raw.current.temperature_2m),
            hourly: [],
            daily: [],
            updatedAt: Date.now(),
            source: 'open-meteo',
          } satisfies WeatherData;
        } catch {
          return null;
        }
      },
      prayers: async (dateKey, lat, lon, method) => {
        const [y, m, d] = dateKey.split('-').map(Number);
        const ddmmyyyy = `${String(d).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y}`;
        try {
          const raw = await fetchJson<any>(
            `https://api.aladhan.com/v1/timings/${ddmmyyyy}?latitude=${lat}&longitude=${lon}&method=${method}`
          );
          const t = raw.data.timings;
          const h = raw.data.date.hijri;
          const clean = (s: string) => String(s || '00:00').split(' ')[0].slice(0, 5);
          return {
            date: dateKey,
            timings: { Fajr: clean(t.Fajr), Sunrise: clean(t.Sunrise), Dhuhr: clean(t.Dhuhr), Asr: clean(t.Asr), Maghrib: clean(t.Maghrib), Isha: clean(t.Isha) },
            hijri: {
              day: Number(h.day),
              monthNumber: Number(h.month.number),
              monthEn: String(h.month.en),
              monthAr: String(h.month.ar),
              year: Number(h.year),
              formattedEn: `${Number(h.day)} ${h.month.en} ${h.year}`,
              formattedAr: `${Number(h.day)} ${h.month.ar} ${h.year}`,
            },
            source: 'aladhan',
            updatedAt: Date.now(),
          } satisfies PrayerTimesData;
        } catch {
          return {
            date: dateKey,
            timings: { Fajr: '05:17', Sunrise: '06:49', Dhuhr: '11:56', Asr: '14:44', Maghrib: '17:02', Isha: '18:26' },
            hijri: { day: 1, monthNumber: 1, monthEn: 'Hijri', monthAr: 'هجري', year: 1448, formattedEn: 'Offline estimate', formattedAr: 'تقدير محلي' },
            source: 'offline-calc',
            updatedAt: Date.now(),
          };
        }
      },
      football: async (dateKey, enabledLeagues, favoriteTeams) => {
        const espnDate = dateKey.replace(/-/g, '');
        const wantEgypt = enabledLeagues.includes('egy.1');
        const espnSlugs = enabledLeagues.filter((s) => s !== 'egy.1').slice(0, 8);
        const favLower = favoriteTeams.map((t) => t.toLowerCase());
        const matches: FootballMatch[] = [];

        const STAT_KEYS: [string, string][] = [
          ['possessionPct', 'Possession %'],
          ['totalShots', 'Shots'],
          ['shotsOnTarget', 'On Target'],
          ['wonCorners', 'Corners'],
          ['foulsCommitted', 'Fouls'],
        ];

        const [espnRes, egyptMatches] = await Promise.all([
          Promise.allSettled(
            espnSlugs.map(async (slug) => {
              const meta = LEAGUE_CATALOG.find((l) => l.slug === slug);
              const raw = await fetchJson<any>(
                `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/scoreboard?dates=${espnDate}`
              );
              return (raw.events ?? []).map((ev: any): FootballMatch => {
                const comp = ev.competitions?.[0];
                const competitors = comp?.competitors ?? [];
                const home = competitors.find((c: any) => c.homeAway === 'home') ?? competitors[0];
                const away = competitors.find((c: any) => c.homeAway === 'away') ?? competitors[1];
                const homeName = String(home?.team?.displayName ?? 'TBD');
                const awayName = String(away?.team?.displayName ?? 'TBD');
                const state = String(ev.status?.type?.state ?? 'pre');
                const status: FootballMatch['status'] =
                  state === 'in' ? 'live' : state === 'post' ? 'finished' : 'scheduled';
                const isFav = favLower.some(
                  (f) => f && (homeName.toLowerCase().includes(f) || awayName.toLowerCase().includes(f))
                );

                const broadcasts: string[] = [];
                for (const b of Array.isArray(comp?.broadcasts) ? comp.broadcasts : []) {
                  if (Array.isArray(b?.names)) {
                    for (const n of b.names) {
                      if (typeof n === 'string' && n.trim() && !broadcasts.includes(n.trim())) {
                        broadcasts.push(n.trim());
                      }
                    }
                  }
                }

                const homeStats = Array.isArray(home?.statistics) ? home.statistics : [];
                const awayStats = Array.isArray(away?.statistics) ? away.statistics : [];
                const stats = STAT_KEYS.map(([key, label]) => {
                  const hVal = homeStats.find((s: any) => s?.name === key)?.displayValue;
                  const aVal = awayStats.find((s: any) => s?.name === key)?.displayValue;
                  return hVal != null && aVal != null
                    ? { label, home: String(hVal), away: String(aVal) }
                    : null;
                }).filter(Boolean) as FootballMatch['stats'];

                return {
                  id: String(ev.id),
                  leagueSlug: slug,
                  leagueName: meta?.name ?? slug,
                  leagueNameAr: meta?.nameAr,
                  homeTeam: homeName,
                  awayTeam: awayName,
                  homeShort: String(home?.team?.abbreviation ?? homeName.slice(0, 3).toUpperCase()),
                  awayShort: String(away?.team?.abbreviation ?? awayName.slice(0, 3).toUpperCase()),
                  homeScore: status === 'scheduled' ? null : String(home?.score ?? '0'),
                  awayScore: status === 'scheduled' ? null : String(away?.score ?? '0'),
                  homeLogo: home?.team?.logo,
                  awayLogo: away?.team?.logo,
                  kickoffIso: String(ev.date ?? ''),
                  status,
                  statusText: String(ev.status?.type?.shortDetail ?? ''),
                  venue: comp?.venue?.fullName || undefined,
                  broadcastChannels: broadcasts.length > 0 ? broadcasts : undefined,
                  stats: stats && stats.length > 0 ? stats : undefined,
                  provider: 'espn',
                  isBigMatch: isFav || slug === 'uefa.champions' || slug === 'caf.champions',
                };
              });
            })
          ),
          wantEgypt ? fetchEgyptianLeagueMatches(dateKey, favLower) : Promise.resolve([]),
        ]);

        espnRes.forEach((r) => {
          if (r.status === 'fulfilled') matches.push(...r.value);
        });
        matches.push(...egyptMatches);

        matches.sort((a, b) => {
          if (a.status === 'live' && b.status !== 'live') return -1;
          if (b.status === 'live' && a.status !== 'live') return 1;
          if (a.isBigMatch && !b.isBigMatch) return -1;
          if (!a.isBigMatch && b.isBigMatch) return 1;
          return a.kickoffIso.localeCompare(b.kickoffIso);
        });

        return {
          date: dateKey,
          matches,
          updatedAt: Date.now(),
          source: matches.length ? 'espn' : 'offline',
          errors: [],
        } satisfies FootballResponse;
      },
      surah: async (num) => {
        const clamped = Math.max(1, Math.min(114, Math.floor(num)));
        const cached = await readCachedSurahFromIdb(clamped);
        if (cached) return cached;

        try {
          const raw = await fetchJson<any>(
            `https://api.alquran.cloud/v1/surah/${clamped}/editions/quran-uthmani,en.sahih`,
            8000
          );
          const ar = raw.data?.[0];
          const en = raw.data?.[1];
          if (!ar || !Array.isArray(ar.ayahs)) {
            return OFFLINE_VERIFIED_SURAHS[clamped] ?? null;
          }
          const result: SurahReaderData = {
            surahNumber: clamped,
            nameAr: String(ar.name),
            nameEn: String(ar.englishName),
            ayahs: ar.ayahs.map((a: any, i: number) => ({
              numberInSurah: Number(a.numberInSurah),
              arabic: String(a.text),
              english: String(en?.ayahs?.[i]?.text ?? ''),
              juz: Number(a.juz ?? 0) || undefined,
              hizbQuarter: Number(a.hizbQuarter ?? 0) || undefined,
              page: Number(a.page ?? 0) || undefined,
            })),
            source: 'alquran-cloud',
          };
          await cacheSurahInIdb(result);
          return result;
        } catch {
          return OFFLINE_VERIFIED_SURAHS[clamped] ?? null;
        }
      },
    },
    app: {
      openQuickNote: async () => {
        // Handled smoothly in-app via navigation on web/mobile
      },
      closeQuickNote: async () => {},
      saveQuickNote: async () => true,
      setStartup: async () => true,
      testNotification: async () => true,
      getVersion: async () => '4.0.0-life-os',
      getRepoInfo: async () => ({
        path: 'https://github.com/oelsheikh792-png/daylight-planner',
        isGitRepo: true,
        userDataPath: isDemoModeActive()
          ? 'Isolated Demo Sandbox (not mixed with personal profiles)'
          : getActiveLocalProfileId()
          ? 'Browser LocalStorage + IndexedDB (this device only)'
          : 'Supabase Cloud (eu-central-1 · Postgres RLS)',
      }),
      createDesktopShortcut: async () => ({
        ok: true,
        message: 'On mobile use Share → Add to Home Screen / Install App. On Windows run npm run shortcut.',
      }),
      onQuickNotePayload: () => () => {},
    },
  };

  window.daylight = api;
}
