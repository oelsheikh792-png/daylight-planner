// Cloud-backed browser & mobile PWA adapter powered by Supabase Auth + RLS Postgres + Realtime.
// In the Windows Electron desktop app, window.daylight is provided by preload.ts with local AES-256-GCM encryption.
import type { DaylightAPI } from '../main/preload';
import type {
  AuthStatus,
  EnabledModules,
  FootballMatch,
  FootballResponse,
  PrayerTimesData,
  SnapshotMeta,
  SurahReaderData,
  VaultData,
  WeatherData,
} from '../shared/types';
import { createDefaultVault, todayKey } from '../shared/defaults';
import { CITY_PRESETS, DEFAULT_MODULES, LEAGUE_CATALOG } from '../shared/themes';
import { supabase } from './supabaseClient';

const CACHE_PREFIX = 'daylight_cloud_cache_';
const GUEST_ACTIVE_KEY = 'daylight_guest_active_v1';
const GUEST_VAULT_KEY = 'daylight_guest_vault_v1';
const GUEST_SNAPS_KEY = 'daylight_guest_snaps_v1';

let isGuestActive = false;
try { isGuestActive = localStorage.getItem(GUEST_ACTIVE_KEY) === '1'; } catch { /* ignore */ }

function readGuestVault(): VaultData {
  try {
    const raw = localStorage.getItem(GUEST_VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VaultData;
      parsed.settings.modules = { ...DEFAULT_MODULES, ...(parsed.settings.modules ?? {}) };
      return parsed;
    }
  } catch { /* ignore */ }
  const seeded = createDefaultVault('Omar El Sheikh', CITY_PRESETS[0]);
  try { localStorage.setItem(GUEST_VAULT_KEY, JSON.stringify(seeded)); } catch { /* ignore */ }
  return seeded;
}

function writeGuestVault(v: VaultData): VaultData {
  const next = { ...v, updatedAt: Date.now() };
  try { localStorage.setItem(GUEST_VAULT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

interface GuestSnap { meta: SnapshotMeta; data: VaultData; }
function readGuestSnaps(): GuestSnap[] {
  try {
    const raw = localStorage.getItem(GUEST_SNAPS_KEY);
    if (raw) return JSON.parse(raw) as GuestSnap[];
  } catch { /* ignore */ }
  return [];
}
function saveGuestSnap(label: string, reason: SnapshotMeta['reason'], data: VaultData): SnapshotMeta {
  const serialized = JSON.stringify(data);
  const meta: SnapshotMeta = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label: label || 'Guest backup',
    reason,
    createdAt: Date.now(),
    sizeBytes: serialized.length,
    checksum: `guest-${serialized.length.toString(16)}`,
    counts: computeCounts(data),
  };
  const next = [{ meta, data }, ...readGuestSnaps()].slice(0, 20);
  try { localStorage.setItem(GUEST_SNAPS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return meta;
}

export async function enterGuestMode(): Promise<VaultData> {
  isGuestActive = true;
  try { localStorage.setItem(GUEST_ACTIVE_KEY, '1'); } catch { /* ignore */ }
  const v = readGuestVault();
  if (readGuestSnaps().length === 0) {
    saveGuestSnap('Initial Guest Snapshot', 'setup', v);
  }
  return v;
}

function cacheVault(userId: string, v: VaultData) {
  try { localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(v)); } catch { /* ignore */ }
}

function readCachedVault(userId: string): VaultData | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (raw) return JSON.parse(raw) as VaultData;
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
  isGuestActive = false;
  try { localStorage.removeItem(GUEST_ACTIVE_KEY); } catch { /* ignore */ }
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
        display_name: payload.name,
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
  isGuestActive = false;
  try { localStorage.removeItem(GUEST_ACTIVE_KEY); } catch { /* ignore */ }
  const initial = createDefaultVault(payload.name, city);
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
    const loaded = data.data as VaultData;
    loaded.settings.modules = { ...DEFAULT_MODULES, ...(loaded.settings.modules ?? {}) };
    cacheVault(userId, loaded);
    return loaded;
  }
  // First login after email confirmation: build user's personalized starting vault from signup metadata
  const cityIdx = Number(meta?.city_idx ?? 0);
  const city = CITY_PRESETS[cityIdx] ?? CITY_PRESETS[0];
  const initial = createDefaultVault(String(meta?.display_name ?? 'Friend'), city);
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
  return typeof window !== 'undefined' && !window.daylight;
}

export function installWebDemoAdapterIfNeeded(): void {
  if (typeof window === 'undefined' || window.daylight) return;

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
          // Ignore echoes of our own writes
          if (remote.updatedAt && remote.updatedAt <= latestLocalUpdatedAt) return;
          latestLocalUpdatedAt = remote.updatedAt ?? Date.now();
          cacheVault(userId, remote);
          updateListeners.forEach((cb) => cb(remote));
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
        if (isGuestActive) {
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
      setup: async () => { throw new Error('Use Sign Up form.'); },
      unlockPassword: async () => { throw new Error('Use Sign In form.'); },
      unlockPin: async () => { throw new Error('Use Email & Password.'); },
      lock: async () => {
        if (isGuestActive) {
          isGuestActive = false;
          try { localStorage.removeItem(GUEST_ACTIVE_KEY); } catch { /* ignore */ }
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
        if (isGuestActive) throw new Error('Sign in with an account to change password.');
        const { error } = await supabase.auth.updateUser({ password: next });
        if (error) throw error;
        return true;
      },
      setPin: async () => makeAuthStatus(true),
    },
    vault: {
      get: async () => {
        if (isGuestActive) return readGuestVault();
        const { data } = await supabase.auth.getSession();
        if (!data.session?.user) throw new Error('Not signed in.');
        const uid = data.session.user.id;
        subscribeRealtime(uid);
        const v = await ensureAndLoadVault(uid, data.session.user.user_metadata);
        latestLocalUpdatedAt = v.updatedAt ?? 0;
        return v;
      },
      save: async (v) => {
        if (isGuestActive) return writeGuestVault(v);
        const uid = await requireUserId();
        latestLocalUpdatedAt = Date.now();
        const saved = await saveVaultRow(uid, { ...v, updatedAt: latestLocalUpdatedAt });
        return saved;
      },
      onUpdated: (cb) => { updateListeners.add(cb); return () => updateListeners.delete(cb); },
      onLocked: (cb) => { lockListeners.add(cb); return () => lockListeners.delete(cb); },
    },
    snapshots: {
      list: async () => {
        if (isGuestActive) return readGuestSnaps().map((s) => s.meta);
        const uid = await requireUserId();
        const { data, error } = await supabase
          .from('planner_snapshots')
          .select('id, label, reason, checksum, counts, size_bytes, created_at')
          .eq('user_id', uid)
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
        if (isGuestActive) return saveGuestSnap(label, 'manual', readGuestVault());
        const uid = await requireUserId();
        const current = await ensureAndLoadVault(uid);
        return createCloudSnapshot(uid, label, 'manual', current);
      },
      restore: async (id) => {
        if (isGuestActive) {
          const snaps = readGuestSnaps();
          const found = snaps.find((s) => s.meta.id === id);
          if (!found) throw new Error('Snapshot not found.');
          saveGuestSnap('Auto safety backup before restore', 'pre-restore', readGuestVault());
          const saved = writeGuestVault(found.data);
          updateListeners.forEach((cb) => cb(saved));
          return { vault: saved, snapshots: readGuestSnaps().map((s) => s.meta) };
        }
        const uid = await requireUserId();
        const current = await ensureAndLoadVault(uid);
        await createCloudSnapshot(uid, 'Auto safety backup before restore', 'pre-restore', current);
        const { data, error } = await supabase
          .from('planner_snapshots')
          .select('data')
          .eq('user_id', uid)
          .eq('id', id)
          .single();
        if (error || !data?.data) throw new Error('Snapshot not found.');
        latestLocalUpdatedAt = Date.now();
        const restored = await saveVaultRow(uid, { ...(data.data as VaultData), updatedAt: latestLocalUpdatedAt });
        updateListeners.forEach((cb) => cb(restored));
        const list = await api.snapshots.list();
        return { vault: restored, snapshots: list };
      },
      remove: async (id) => {
        if (isGuestActive) {
          const next = readGuestSnaps().filter((s) => s.meta.id !== id);
          try { localStorage.setItem(GUEST_SNAPS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
          return next.map((s) => s.meta);
        }
        const uid = await requireUserId();
        await supabase.from('planner_snapshots').delete().eq('user_id', uid).eq('id', id);
        return api.snapshots.list();
      },
      exportEncrypted: async () => {
        alert('Use "Export Readable JSON" on the web/mobile app, or open the Windows desktop app for .daylight-backup encryption.');
        return { canceled: true };
      },
      importEncrypted: async () => {
        alert('Encrypted .daylight-backup import runs in the Windows desktop app.');
        return { canceled: true };
      },
      exportJson: async () => {
        const v = isGuestActive ? readGuestVault() : await ensureAndLoadVault(await requireUserId());
        const blob = new Blob([JSON.stringify(v, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `planner-backup-${todayKey()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        return { canceled: false, filePath: a.download };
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
        alert('On mobile & web, open the Notes tab to add sticky notes (synced live to your account!). The floating Ctrl+Alt+N window runs in the Windows desktop app.');
      },
      closeQuickNote: async () => {},
      saveQuickNote: async () => true,
      setStartup: async () => true,
      testNotification: async () => {
        alert('Desktop notifications run in the standalone Windows app.');
        return true;
      },
      getVersion: async () => '2.0.0-cloud-sync',
      getRepoInfo: async () => ({
        path: 'https://github.com/oelsheikh792-png/daylight-planner',
        isGitRepo: true,
        userDataPath: 'Supabase Cloud (eu-central-1 · RLS protected)',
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
