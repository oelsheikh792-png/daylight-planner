// Local-first multi-profile browser & mobile PWA adapter with optional Supabase Cloud Sync.
// In the Windows Electron desktop app, window.daylight is provided by preload.ts with local AES-256-GCM encryption.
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
import { createDefaultVault, todayKey, uid } from '../shared/defaults';
import { CITY_PRESETS, DEFAULT_MODULES, LEAGUE_CATALOG } from '../shared/themes';
import { supabase } from './supabaseClient';

const CACHE_PREFIX = 'daylight_cloud_cache_';

// Legacy single-guest keys (preserved & auto-migrated into multi-profile store)
const LEGACY_GUEST_ACTIVE_KEY = 'daylight_guest_active_v1';
const LEGACY_GUEST_VAULT_KEY = 'daylight_guest_vault_v1';
const LEGACY_GUEST_SNAPS_KEY = 'daylight_guest_snaps_v1';
const LEGACY_DEMO_VAULT_V3 = 'daylight_web_demo_vault_v3';

// Multi-profile local storage keys
const PROFILES_INDEX_KEY = 'daylight_profiles_index_v1';
const ACTIVE_PROFILE_KEY = 'daylight_active_profile_v1';
const PROFILE_VAULT_PREFIX = 'daylight_profile_vault_';
const PROFILE_SNAPS_PREFIX = 'daylight_profile_snaps_';

const PROFILE_COLORS = [
  '#10b981',
  '#22d3ee',
  '#a78bfa',
  '#f59e0b',
  '#38bdf8',
  '#fb7185',
];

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
    profile: {
      ...base.profile,
      ...(raw.profile ?? {}),
      name: typeof raw.profile?.name === 'string' ? raw.profile.name : fallbackName,
    },
    settings: {
      ...base.settings,
      ...(raw.settings ?? {}),
      conflictReminders: raw.settings?.conflictReminders ?? true,
      modules: { ...DEFAULT_MODULES, ...(raw.settings?.modules ?? {}) },
      notifications: { ...base.settings.notifications, ...(raw.settings?.notifications ?? {}) },
      football: { ...base.settings.football, ...(raw.settings?.football ?? {}) },
    },
    quran: {
      ...base.quran,
      ...(raw.quran ?? {}),
      wirdLogs: raw.quran?.wirdLogs ?? {},
      hifzItems: Array.isArray(raw.quran?.hifzItems) ? raw.quran.hifzItems : base.quran.hifzItems,
    },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : base.tasks,
    habits: Array.isArray(raw.habits) ? raw.habits : base.habits,
    supplements: Array.isArray(raw.supplements) ? raw.supplements : base.supplements,
    workoutSplits: Array.isArray(raw.workoutSplits) ? raw.workoutSplits : base.workoutSplits,
    workoutSessions: Array.isArray(raw.workoutSessions) ? raw.workoutSessions : [],
    courses: Array.isArray(raw.courses) ? raw.courses : [],
    exams: Array.isArray(raw.exams) ? raw.exams : [],
    notes: Array.isArray(raw.notes) ? raw.notes : base.notes,
    timeBlocks: Array.isArray(raw.timeBlocks) ? raw.timeBlocks : [],
    calendarEvents: Array.isArray(raw.calendarEvents) ? raw.calendarEvents : [],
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
    /* ignore quota errors */
  }
}

/**
 * Seamlessly migrates any previously saved single-profile guest/demo vault into the
 * multi-profile registry so existing users lose zero data when upgrading.
 */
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
    /* ignore malformed legacy storage */
  }

  writeProfilesIndex([]);
  return [];
}

export function listLocalProfiles(): LocalProfileMeta[] {
  return [...ensureMigratedProfilesIndex()].sort((a, b) => b.lastActiveAt - a.lastActiveAt);
}

export function getActiveLocalProfileId(): string | null {
  const list = ensureMigratedProfilesIndex();
  try {
    const id = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (id && list.some((p) => p.id === id)) return id;
  } catch {
    /* ignore */
  }
  return null;
}

function setActiveLocalProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_PROFILE_KEY);
    }
  } catch {
    /* ignore */
  }
}

function readProfileVault(profileId: string): VaultData {
  const list = ensureMigratedProfilesIndex();
  const meta = list.find((p) => p.id === profileId);
  try {
    const raw = localStorage.getItem(`${PROFILE_VAULT_PREFIX}${profileId}`);
    if (raw) {
      return normalizeVaultData(JSON.parse(raw), meta?.name ?? '');
    }
  } catch {
    /* ignore */
  }
  const fresh = createDefaultVault(meta?.name ?? '', CITY_PRESETS[1]);
  try {
    localStorage.setItem(`${PROFILE_VAULT_PREFIX}${profileId}`, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

function writeProfileVault(profileId: string, v: VaultData): VaultData {
  const next: VaultData = { ...v, updatedAt: Date.now() };
  try {
    localStorage.setItem(`${PROFILE_VAULT_PREFIX}${profileId}`, JSON.stringify(next));
    // Keep legacy key mirrored for backward compatibility if needed
    localStorage.setItem(LEGACY_GUEST_VAULT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  const list = ensureMigratedProfilesIndex();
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

function readProfileSnaps(profileId: string): LocalSnap[] {
  try {
    const raw = localStorage.getItem(`${PROFILE_SNAPS_PREFIX}${profileId}`);
    if (raw) return JSON.parse(raw) as LocalSnap[];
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
  try {
    localStorage.setItem(`${PROFILE_SNAPS_PREFIX}${profileId}`, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return meta;
}

export async function createAndEnterLocalProfile(
  displayName: string,
  cityIdx = 1,
  importedVault?: VaultData
): Promise<VaultData> {
  const list = ensureMigratedProfilesIndex();
  const id = uid('prf');
  const now = Date.now();
  const city = CITY_PRESETS[cityIdx] ?? CITY_PRESETS[1] ?? CITY_PRESETS[0];
  const cleanName = displayName.trim();
  const vault = importedVault
    ? normalizeVaultData(
        {
          ...importedVault,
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
  };

  writeProfilesIndex([meta, ...list]);
  try {
    localStorage.setItem(`${PROFILE_VAULT_PREFIX}${id}`, JSON.stringify(vault));
  } catch {
    /* ignore */
  }
  saveProfileSnap(id, importedVault ? 'Imported Backup' : 'Initial Profile Setup', importedVault ? 'pre-import' : 'setup', vault);
  setActiveLocalProfileId(id);
  return vault;
}

export async function selectLocalProfile(profileId: string): Promise<VaultData> {
  const list = ensureMigratedProfilesIndex();
  const found = list.find((p) => p.id === profileId);
  if (!found) {
    throw new Error('Profile not found on this device.');
  }
  setActiveLocalProfileId(profileId);
  const v = readProfileVault(profileId);
  writeProfilesIndex(
    list.map((p) => (p.id === profileId ? { ...p, lastActiveAt: Date.now() } : p))
  );
  return v;
}

export function deleteLocalProfile(profileId: string): LocalProfileMeta[] {
  const list = ensureMigratedProfilesIndex().filter((p) => p.id !== profileId);
  writeProfilesIndex(list);
  try {
    localStorage.removeItem(`${PROFILE_VAULT_PREFIX}${profileId}`);
    localStorage.removeItem(`${PROFILE_SNAPS_PREFIX}${profileId}`);
  } catch {
    /* ignore */
  }
  if (getActiveLocalProfileId() === profileId) {
    setActiveLocalProfileId(list[0]?.id ?? null);
  }
  return list;
}

export async function enterGuestMode(): Promise<VaultData> {
  const existing = listLocalProfiles();
  if (existing.length > 0) {
    return selectLocalProfile(existing[0].id);
  }
  return createAndEnterLocalProfile('');
}

export function exportVaultJsonFile(vault: VaultData): string {
  const slug = (vault.profile.name.trim() || 'local-profile')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'profile';
  const filename = `daylight-backup-${slug}-${todayKey()}.json`;
  const payload = {
    format: 'daylight-planner-backup-v1',
    exportedAt: new Date().toISOString(),
    vault,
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
  return normalizeVaultData(candidate, candidate.profile?.name ?? '');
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

async function fetchJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(6500) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

export async function signInCloud(email: string, password: string): Promise<VaultData> {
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
  const city = CITY_PRESETS[payload.cityIdx] ?? CITY_PRESETS[1] ?? CITY_PRESETS[0];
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
  setActiveLocalProfileId(null);
  const initial = createDefaultVault(payload.name.trim(), city);
  initial.settings.modules = { ...DEFAULT_MODULES, ...payload.modules };
  await saveVaultRow(data.user.id, initial);
  await createCloudSnapshot(data.user.id, 'Initial Workspace Setup', 'setup', initial).catch(() => {});
  return { needsEmailConfirm: false, vault: initial };
}

async function saveVaultRow(userId: string, v: VaultData): Promise<VaultData> {
  const next: VaultData = { ...v, updatedAt: Date.now() };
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
  const cityIdx = Number(meta?.city_idx ?? 1);
  const city = CITY_PRESETS[cityIdx] ?? CITY_PRESETS[1] ?? CITY_PRESETS[0];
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
        const localProfileId = getActiveLocalProfileId();
        if (localProfileId) {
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
        if (getActiveLocalProfileId()) {
          throw new Error('Local profiles do not use a password. Connect Cloud Sync to use an account password.');
        }
        const { error } = await supabase.auth.updateUser({ password: next });
        if (error) throw error;
        return true;
      },
      setPin: async () => makeAuthStatus(true),
    },
    vault: {
      get: async () => {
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
          try { localStorage.setItem(`${PROFILE_SNAPS_PREFIX}${localProfileId}`, JSON.stringify(next)); } catch { /* ignore */ }
          return next.map((s) => s.meta);
        }
        const uidVal = await requireUserId();
        await supabase.from('planner_snapshots').delete().eq('user_id', uidVal).eq('id', id);
        return api.snapshots.list();
      },
      exportEncrypted: async () => {
        alert('Use "Export JSON Backup" on web & mobile, or open the Windows desktop app for AES-256-GCM .daylight-backup files.');
        return { canceled: true };
      },
      importEncrypted: async () => {
        alert('Encrypted .daylight-backup import runs in the Windows desktop app. On web & mobile, use "Import JSON Backup".');
        return { canceled: true };
      },
      exportJson: async () => {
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
        const slugs = enabledLeagues.slice(0, 6);
        const favLower = favoriteTeams.map((t) => t.toLowerCase());
        const matches: FootballMatch[] = [];
        const res = await Promise.allSettled(
          slugs.map(async (slug) => {
            const meta = LEAGUE_CATALOG.find((l) => l.slug === slug);
            const raw = await fetchJson<any>(`https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/scoreboard?dates=${espnDate}`);
            return (raw.events ?? []).map((ev: any): FootballMatch => {
              const comp = ev.competitions?.[0];
              const competitors = comp?.competitors ?? [];
              const home = competitors.find((c: any) => c.homeAway === 'home') ?? competitors[0];
              const away = competitors.find((c: any) => c.homeAway === 'away') ?? competitors[1];
              const homeName = String(home?.team?.displayName ?? 'TBD');
              const awayName = String(away?.team?.displayName ?? 'TBD');
              const state = String(ev.status?.type?.state ?? 'pre');
              const status: FootballMatch['status'] = state === 'in' ? 'live' : state === 'post' ? 'finished' : 'scheduled';
              const isFav = favLower.some((f) => f && (homeName.toLowerCase().includes(f) || awayName.toLowerCase().includes(f)));
              return {
                id: String(ev.id),
                leagueSlug: slug,
                leagueName: meta?.name ?? slug,
                leagueNameAr: meta?.nameAr,
                homeTeam: homeName,
                awayTeam: awayName,
                homeShort: String(home?.team?.abbreviation ?? homeName.slice(0, 3)),
                awayShort: String(away?.team?.abbreviation ?? awayName.slice(0, 3)),
                homeScore: status === 'scheduled' ? null : String(home?.score ?? '0'),
                awayScore: status === 'scheduled' ? null : String(away?.score ?? '0'),
                homeLogo: home?.team?.logo,
                awayLogo: away?.team?.logo,
                kickoffIso: String(ev.date ?? ''),
                status,
                statusText: String(ev.status?.type?.shortDetail ?? ''),
                isBigMatch: isFav || slug === 'uefa.champions' || slug === 'caf.champions',
              };
            });
          })
        );
        res.forEach((r) => { if (r.status === 'fulfilled') matches.push(...r.value); });
        return { date: dateKey, matches, updatedAt: Date.now(), source: matches.length ? 'espn' : 'offline', errors: [] } satisfies FootballResponse;
      },
      surah: async (num) => {
        try {
          const raw = await fetchJson<any>(`https://api.alquran.cloud/v1/surah/${num}/editions/quran-uthmani,en.sahih`);
          const ar = raw.data?.[0];
          const en = raw.data?.[1];
          if (!ar) return null;
          return {
            surahNumber: num,
            nameAr: String(ar.name),
            nameEn: String(ar.englishName),
            ayahs: ar.ayahs.map((a: any, i: number) => ({
              numberInSurah: Number(a.numberInSurah),
              arabic: String(a.text),
              english: String(en?.ayahs?.[i]?.text ?? ''),
            })),
            source: 'alquran-cloud',
          } satisfies SurahReaderData;
        } catch {
          return null;
        }
      },
    },
    app: {
      openQuickNote: async () => {
        alert('On mobile & web, open the Notes tab to add sticky notes. The floating Ctrl+Alt+N window runs in the Windows desktop app.');
      },
      closeQuickNote: async () => {},
      saveQuickNote: async () => true,
      setStartup: async () => true,
      testNotification: async () => {
        alert('Desktop notifications run in the standalone Windows app.');
        return true;
      },
      getVersion: async () => '3.0.0-daylight',
      getRepoInfo: async () => ({
        path: 'https://github.com/oelsheikh792-png/daylight-planner',
        isGitRepo: true,
        userDataPath: getActiveLocalProfileId()
          ? 'Browser LocalStorage (this device only)'
          : 'Supabase Cloud (eu-central-1 · RLS protected)',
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
