import fs from 'node:fs';
import path from 'node:path';
import type {
  FootballMatch,
  FootballResponse,
  PrayerTimesData,
  SurahReaderData,
  WeatherData,
} from '../shared/types';
import { LEAGUE_CATALOG } from '../shared/themes';
import { OFFLINE_VERIFIED_SURAHS } from '../shared/azkar';
import { approximateHijri, calculateOfflinePrayers } from './prayerFallback';
import { atomicWriteJson } from './security';

const BIG_TEAMS = [
  'real madrid', 'barcelona', 'liverpool', 'manchester city', 'arsenal',
  'chelsea', 'manchester united', 'tottenham', 'bayern', 'dortmund',
  'psg', 'paris', 'juventus', 'ac milan', 'milan', 'inter', 'napoli',
  'roma', 'atletico', 'al ahly', 'zamalek', 'pyramids', 'al hilal',
  'al nassr', 'al ittihad', 'al ahli', 'mamelodi', 'esperance', 'wydad',
];

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'DaylightPlanner/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export class ExternalServices {
  constructor(private readonly cacheDir: string) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  private cacheFile(name: string): string {
    const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_');
    return path.join(this.cacheDir, `${safe}.json`);
  }

  private readCache<T>(name: string): T | null {
    const p = this.cacheFile(name);
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
    } catch {
      return null;
    }
  }

  private writeCache(name: string, data: unknown): void {
    try {
      atomicWriteJson(this.cacheFile(name), data);
    } catch {
      // Cache write failure shouldn't crash
    }
  }

  async getWeather(lat: number, lon: number, force = false): Promise<WeatherData | null> {
    const cacheKey = `weather_${lat.toFixed(2)}_${lon.toFixed(2)}`;
    const cached = this.readCache<WeatherData>(cacheKey);
    const maxAgeMs = 15 * 60 * 1000;
    if (!force && cached && Date.now() - cached.updatedAt < maxAgeMs) {
      return cached;
    }

    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m` +
        `&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code` +
        `&timezone=auto&forecast_days=7`;
      const raw = await fetchJsonWithTimeout<any>(url, 6500);
      const data: WeatherData = {
        tempC: Math.round(raw.current.temperature_2m),
        feelsLikeC: Math.round(raw.current.apparent_temperature),
        humidity: Math.round(raw.current.relative_humidity_2m),
        windKmh: Math.round(raw.current.wind_speed_10m),
        weatherCode: Number(raw.current.weather_code ?? 0),
        isDay: Number(raw.current.is_day ?? 1) === 1,
        highC: Math.round(raw.daily.temperature_2m_max[0] ?? raw.current.temperature_2m),
        lowC: Math.round(raw.daily.temperature_2m_min[0] ?? raw.current.temperature_2m),
        hourly: (raw.hourly.time as string[]).slice(0, 24).map((t, i) => ({
          time: t,
          tempC: Math.round(raw.hourly.temperature_2m[i]),
          weatherCode: Number(raw.hourly.weather_code[i] ?? 0),
        })),
        daily: (raw.daily.time as string[]).map((d, i) => ({
          date: d,
          highC: Math.round(raw.daily.temperature_2m_max[i]),
          lowC: Math.round(raw.daily.temperature_2m_min[i]),
          weatherCode: Number(raw.daily.weather_code[i] ?? 0),
        })),
        updatedAt: Date.now(),
        source: 'open-meteo',
      };
      this.writeCache(cacheKey, data);
      return data;
    } catch {
      return cached ? { ...cached, source: 'cached' } : null;
    }
  }

  async getPrayerTimes(
    dateKey: string,
    lat: number,
    lon: number,
    method: number,
    force = false
  ): Promise<PrayerTimesData> {
    const cacheKey = `prayers_${dateKey}_${lat.toFixed(2)}_${lon.toFixed(2)}_${method}`;
    const cached = this.readCache<PrayerTimesData>(cacheKey);
    if (!force && cached && cached.source === 'aladhan') {
      return cached;
    }

    const [y, m, d] = dateKey.split('-').map(Number);
    const localDate = new Date(y, m - 1, d);
    const ddmmyyyy = `${String(d).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y}`;

    try {
      const url = `https://api.aladhan.com/v1/timings/${ddmmyyyy}?latitude=${lat}&longitude=${lon}&method=${method}`;
      const raw = await fetchJsonWithTimeout<any>(url, 6500);
      const t = raw.data.timings;
      const h = raw.data.date.hijri;
      const clean = (s: string) => String(s || '00:00').split(' ')[0].slice(0, 5);
      const data: PrayerTimesData = {
        date: dateKey,
        timings: {
          Fajr: clean(t.Fajr),
          Sunrise: clean(t.Sunrise),
          Dhuhr: clean(t.Dhuhr),
          Asr: clean(t.Asr),
          Maghrib: clean(t.Maghrib),
          Isha: clean(t.Isha),
        },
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
      };
      this.writeCache(cacheKey, data);
      return data;
    } catch {
      if (cached) return cached;
      const fallback = calculateOfflinePrayers(localDate, lat, lon, method);
      fallback.hijri = approximateHijri(localDate);
      return fallback;
    }
  }

  async getFootballMatches(
    dateKey: string,
    enabledLeagues: string[],
    favoriteTeams: string[],
    force = false
  ): Promise<FootballResponse> {
    const slugs = enabledLeagues.length > 0 ? enabledLeagues : ['eng.1', 'uefa.champions', 'esp.1'];
    const cacheKey = `football_${dateKey}_${[...slugs].sort().join('-')}`;
    const cached = this.readCache<FootballResponse>(cacheKey);
    const maxAgeMs = 10 * 60 * 1000;
    if (!force && cached && Date.now() - cached.updatedAt < maxAgeMs) {
      return cached;
    }

    const espnDate = dateKey.replace(/-/g, '');
    const favLower = favoriteTeams.map((t) => t.toLowerCase());
    const matches: FootballMatch[] = [];
    const errors: string[] = [];

    const results = await Promise.allSettled(
      slugs.map(async (slug) => {
        const meta = LEAGUE_CATALOG.find((l) => l.slug === slug);
        const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/scoreboard?dates=${espnDate}`;
        const raw = await fetchJsonWithTimeout<any>(url, 6000);
        const events = Array.isArray(raw.events) ? raw.events : [];
        return events.map((ev: any): FootballMatch => {
          const comp = ev.competitions?.[0];
          const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
          const home = competitors.find((c: any) => c.homeAway === 'home') ?? competitors[0];
          const away = competitors.find((c: any) => c.homeAway === 'away') ?? competitors[1];
          const homeName = String(home?.team?.displayName ?? home?.team?.name ?? 'TBD');
          const awayName = String(away?.team?.displayName ?? away?.team?.name ?? 'TBD');
          const state = String(ev.status?.type?.state ?? 'pre');
          const completed = Boolean(ev.status?.type?.completed);
          const statusDesc = String(ev.status?.type?.shortDetail ?? ev.status?.type?.description ?? '');

          let status: FootballMatch['status'] = 'scheduled';
          if (state === 'in') status = 'live';
          else if (state === 'post' || completed) status = 'finished';
          else if (statusDesc.toLowerCase().includes('postponed')) status = 'postponed';

          const homeLower = homeName.toLowerCase();
          const awayLower = awayName.toLowerCase();
          const isFavorite = favLower.some(
            (f) => f && (homeLower.includes(f) || awayLower.includes(f))
          );
          const isBigTeamMatch =
            BIG_TEAMS.some((t) => homeLower.includes(t)) &&
            BIG_TEAMS.some((t) => awayLower.includes(t));
          const isBigLeague = slug === 'uefa.champions' || slug === 'caf.champions' || slug === 'fifa.world';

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

          const STAT_KEYS: [string, string][] = [
            ['possessionPct', 'Possession %'],
            ['totalShots', 'Shots'],
            ['shotsOnTarget', 'On Target'],
            ['wonCorners', 'Corners'],
            ['foulsCommitted', 'Fouls'],
          ];
          const homeStats = Array.isArray(home?.statistics) ? home.statistics : [];
          const awayStats = Array.isArray(away?.statistics) ? away.statistics : [];
          const stats = STAT_KEYS.map(([key, label]) => {
            const hVal = homeStats.find((s: any) => s?.name === key)?.displayValue;
            const aVal = awayStats.find((s: any) => s?.name === key)?.displayValue;
            return hVal != null && aVal != null ? { label, home: String(hVal), away: String(aVal) } : null;
          }).filter(Boolean) as FootballMatch['stats'];

          return {
            id: String(ev.id),
            leagueSlug: slug,
            leagueName: meta?.name ?? raw.leagues?.[0]?.name ?? slug,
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
            statusText: statusDesc,
            venue: comp?.venue?.fullName,
            broadcastChannels: broadcasts.length > 0 ? broadcasts : undefined,
            stats: stats && stats.length > 0 ? stats : undefined,
            provider: 'espn',
            isBigMatch: isFavorite || isBigTeamMatch || isBigLeague,
          };
        });
      })
    );

    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        matches.push(...res.value);
      } else {
        errors.push(`${slugs[idx]}: ${res.reason?.message ?? 'failed'}`);
      }
    });

    if (matches.length === 0 && errors.length === slugs.length) {
      if (cached) {
        return { ...cached, source: 'cached', errors };
      }
      return {
        date: dateKey,
        matches: [],
        updatedAt: Date.now(),
        source: 'offline',
        errors,
      };
    }

    matches.sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      if (a.isBigMatch && !b.isBigMatch) return -1;
      if (!a.isBigMatch && b.isBigMatch) return 1;
      return a.kickoffIso.localeCompare(b.kickoffIso);
    });

    const response: FootballResponse = {
      date: dateKey,
      matches,
      updatedAt: Date.now(),
      source: 'espn',
      errors,
    };
    this.writeCache(cacheKey, response);
    return response;
  }

  async getSurahText(surahNumber: number): Promise<SurahReaderData | null> {
    const num = Math.max(1, Math.min(114, Math.floor(surahNumber)));
    const cacheKey = `surah_${num}`;
    const cached = this.readCache<SurahReaderData>(cacheKey);
    if (cached) return { ...cached, source: 'cached' };

    try {
      const url = `https://api.alquran.cloud/v1/surah/${num}/editions/quran-uthmani,en.sahih`;
      const raw = await fetchJsonWithTimeout<any>(url, 8000);
      const ar = raw.data?.[0];
      const en = raw.data?.[1];
      if (!ar || !Array.isArray(ar.ayahs)) return null;
      const data: SurahReaderData = {
        surahNumber: num,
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
      this.writeCache(cacheKey, data);
      return data;
    } catch {
      return OFFLINE_VERIFIED_SURAHS[num] ?? null;
    }
  }
}
