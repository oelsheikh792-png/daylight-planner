// Browser-only demo adapter used ONLY when Daylight runs outside Electron (e.g. GitHub Pages).
// In the Electron desktop app, window.daylight is provided securely by preload.ts with AES-256-GCM encryption.
import type { DaylightAPI } from '../main/preload';
import type {
  AuthStatus,
  FootballMatch,
  FootballResponse,
  PrayerTimesData,
  SnapshotMeta,
  SurahReaderData,
  VaultData,
  WeatherData,
} from '../shared/types';
import { createDefaultVault, offsetDateKey, todayKey, uid } from '../shared/defaults';
import { LEAGUE_CATALOG } from '../shared/themes';

const STORAGE_VAULT = 'daylight_web_demo_vault_v2';
const STORAGE_SNAPS = 'daylight_web_demo_snaps_v2';

function createSeededDemoVault(): VaultData {
  const v = createDefaultVault('Qamar El Sheikh', {
    city: 'Zagazig',
    country: 'Sharqia, Egypt',
    lat: 30.5877,
    lon: 31.5020,
    method: 5,
  });
  const today = todayKey();
  v.tasks = [
    { id: uid('t'), title: 'Finish Algorithms problem set', completed: true, isTopThree: true, date: today, category: 'study', priority: 'high', createdAt: Date.now() },
    { id: uid('t'), title: 'Hit Push Day at the gym', completed: false, isTopThree: true, date: today, category: 'gym', priority: 'high', createdAt: Date.now() + 1 },
    { id: uid('t'), title: 'Review Surah Al-Mulk (1–5)', completed: false, isTopThree: true, date: today, category: 'quran', priority: 'medium', createdAt: Date.now() + 2 },
  ];
  v.waterLogs = {
    [offsetDateKey(-2)]: 2500,
    [offsetDateKey(-1)]: 2750,
    [today]: 1500,
  };
  v.sleepLogs = {
    [offsetDateKey(-4)]: { hours: 7, quality: 4 },
    [offsetDateKey(-3)]: { hours: 6.5, quality: 3 },
    [offsetDateKey(-2)]: { hours: 8, quality: 5 },
    [offsetDateKey(-1)]: { hours: 7.5, quality: 4 },
    [today]: { hours: 7.5, quality: 4 },
  };
  v.habits = v.habits.map((h, idx) => ({
    ...h,
    history: {
      [offsetDateKey(-4)]: true,
      [offsetDateKey(-3)]: idx !== 2,
      [offsetDateKey(-2)]: true,
      [offsetDateKey(-1)]: true,
      [today]: idx === 0,
    },
  }));
  v.courses = [
    {
      id: uid('c'),
      code: 'CS201',
      title: 'Data Structures & Algorithms',
      instructor: 'Dr. Hassan',
      room: 'Hall B2',
      credits: 3,
      color: '#2563eb',
      attended: 11,
      totalClasses: 12,
      slots: [{ id: uid('s'), dayOfWeek: new Date().getDay(), start: '10:00', end: '11:30', type: 'lecture', room: 'Hall B2' }],
      assignments: [],
    },
    {
      id: uid('c'),
      code: 'MATH204',
      title: 'Linear Algebra',
      instructor: 'Dr. Sara',
      room: 'Room 305',
      credits: 3,
      color: '#7c3aed',
      attended: 9,
      totalClasses: 10,
      slots: [{ id: uid('s'), dayOfWeek: (new Date().getDay() + 1) % 7, start: '12:00', end: '13:30', type: 'lecture', room: 'Room 305' }],
      assignments: [],
    },
  ];
  v.exams = [
    {
      id: uid('e'),
      courseId: v.courses[0].id,
      title: 'Sample Final #1 (replace with yours)',
      type: 'final',
      date: offsetDateKey(5),
      startTime: '09:30',
      endTime: '12:00',
      room: 'Hall A',
      seat: 'Row 4 · #12',
      topics: [
        { id: uid('tp'), text: 'Chapter 1–3 Summary', done: true },
        { id: uid('tp'), text: 'Past exam solutions', done: false },
        { id: uid('tp'), text: 'Key formulas & proofs', done: false },
      ],
      completed: false,
      studyMinutes: 90,
      confidence: 2,
    },
    {
      id: uid('e2'),
      courseId: v.courses[1].id,
      title: 'Sample Final #2 (send schedule to load)',
      type: 'final',
      date: offsetDateKey(9),
      startTime: '12:00',
      endTime: '14:30',
      room: 'Hall B',
      topics: [
        { id: uid('tp2'), text: 'Practice sheet 1', done: false },
        { id: uid('tp2'), text: 'Practice sheet 2', done: false },
      ],
      completed: false,
      studyMinutes: 30,
      confidence: 1,
    },
  ];
  v.prayerLogs = { [today]: { Fajr: true, Dhuhr: true } };
  v.quran.currentPage = 142;
  v.quran.wirdLogs = { [today]: 2 };
  v.notes = [
    {
      id: uid('n'),
      title: 'Web Demo Mode',
      content: 'This is a live browser preview of Daylight Planner! Try switching Light/Dark, Arabic (AR) RTL, Seasonal Wallpapers in Settings, Water glass, Habits, Quran Hifz, and Restore Points.',
      color: 'butter',
      pinned: true,
      tags: ['demo'],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ];
  v.journal = { [today]: 'Built my personal planner and shared the live preview with friends.' };
  return v;
}

function readVault(): VaultData {
  try {
    const raw = localStorage.getItem(STORAGE_VAULT);
    if (raw) return JSON.parse(raw) as VaultData;
  } catch { /* ignore */ }
  const seeded = createSeededDemoVault();
  try { localStorage.setItem(STORAGE_VAULT, JSON.stringify(seeded)); } catch { /* ignore */ }
  return seeded;
}

function writeVault(v: VaultData): VaultData {
  const next = { ...v, updatedAt: Date.now() };
  try { localStorage.setItem(STORAGE_VAULT, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

interface StoredSnap { meta: SnapshotMeta; data: VaultData; }

function readSnaps(): StoredSnap[] {
  try {
    const raw = localStorage.getItem(STORAGE_SNAPS);
    if (raw) return JSON.parse(raw) as StoredSnap[];
  } catch { /* ignore */ }
  return [];
}

function writeSnaps(list: StoredSnap[]) {
  try { localStorage.setItem(STORAGE_SNAPS, JSON.stringify(list.slice(0, 15))); } catch { /* ignore */ }
}

function makeSnap(label: string, reason: SnapshotMeta['reason'], data: VaultData): SnapshotMeta {
  const serialized = JSON.stringify(data);
  const meta: SnapshotMeta = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    reason,
    createdAt: Date.now(),
    sizeBytes: serialized.length,
    checksum: 'demo-' + serialized.length.toString(16),
    counts: {
      tasks: data.tasks.length,
      habits: data.habits.length,
      courses: data.courses.length,
      exams: data.exams.length,
      notes: data.notes.length,
      supplements: data.supplements.length,
      workouts: data.workoutSessions.length,
      hifzItems: data.quran.hifzItems.length,
    },
  };
  const snaps = readSnaps();
  snaps.unshift({ meta, data });
  writeSnaps(snaps);
  return meta;
}

async function fetchJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(6500) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

export function installWebDemoAdapterIfNeeded(): void {
  if (typeof window === 'undefined' || window.daylight) return;

  const updateListeners = new Set<(v: VaultData) => void>();
  const lockListeners = new Set<(s: AuthStatus) => void>();
  let unlocked = true;

  const authStatus = (): AuthStatus => ({
    initialized: true,
    unlocked,
    hasPin: true,
    lockedUntil: null,
    failedAttempts: 0,
    autoLockMinutes: 0,
  });

  if (readSnaps().length === 0) {
    makeSnap('Initial Demo Snapshot', 'setup', readVault());
  }

  const api: DaylightAPI = {
    auth: {
      status: async () => authStatus(),
      setup: async () => ({ status: authStatus(), vault: readVault() }),
      unlockPassword: async () => { unlocked = true; return { status: authStatus(), vault: readVault() }; },
      unlockPin: async () => { unlocked = true; return { status: authStatus(), vault: readVault() }; },
      lock: async () => { unlocked = false; const s = authStatus(); lockListeners.forEach((cb) => cb(s)); return s; },
      changePassword: async () => true,
      setPin: async () => authStatus(),
    },
    vault: {
      get: async () => readVault(),
      save: async (data) => writeVault(data),
      onUpdated: (cb) => { updateListeners.add(cb); return () => updateListeners.delete(cb); },
      onLocked: (cb) => { lockListeners.add(cb); return () => lockListeners.delete(cb); },
    },
    snapshots: {
      list: async () => readSnaps().map((s) => s.meta),
      create: async (label) => makeSnap(label || 'Demo Restore Point', 'manual', readVault()),
      restore: async (id) => {
        const snaps = readSnaps();
        const found = snaps.find((s) => s.meta.id === id);
        if (!found) throw new Error('Snapshot not found.');
        makeSnap('Auto safety backup before restore', 'pre-restore', readVault());
        const saved = writeVault(found.data);
        updateListeners.forEach((cb) => cb(saved));
        return { vault: saved, snapshots: readSnaps().map((s) => s.meta) };
      },
      remove: async (id) => {
        const next = readSnaps().filter((s) => s.meta.id !== id);
        writeSnaps(next);
        return next.map((s) => s.meta);
      },
      exportEncrypted: async () => {
        alert('Encrypted .daylight-backup export requires the Windows desktop app.');
        return { canceled: true };
      },
      importEncrypted: async () => {
        alert('Encrypted .daylight-backup import requires the Windows desktop app.');
        return { canceled: true };
      },
      exportJson: async () => {
        const blob = new Blob([JSON.stringify(readVault(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `daylight-demo-${todayKey()}.json`;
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
          const data: WeatherData = {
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
          };
          return data;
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
            timings: { Fajr: '05:18', Sunrise: '06:50', Dhuhr: '12:00', Asr: '14:47', Maghrib: '17:05', Isha: '18:28' },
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
        alert('The floating Ctrl+Alt+N pop-up window runs in the Windows desktop app. You can add & edit sticky notes in the Notes tab here!');
      },
      closeQuickNote: async () => {},
      saveQuickNote: async () => true,
      setStartup: async () => true,
      testNotification: async () => {
        alert('Desktop notifications work in the standalone Windows Daylight app.');
        return true;
      },
      getVersion: async () => '1.0.0-web-preview',
      getRepoInfo: async () => ({
        path: 'https://github.com/oelsheikh792-png/daylight-planner',
        isGitRepo: true,
        userDataPath: 'Browser localStorage (Web Demo Mode)',
      }),
      createDesktopShortcut: async () => ({
        ok: true,
        message: 'Desktop shortcuts are created from the local Windows app (npm run shortcut).',
      }),
      onQuickNotePayload: () => () => {},
    },
  };

  window.daylight = api;
}
