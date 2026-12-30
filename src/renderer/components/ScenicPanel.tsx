import React, { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Clock,
  Flag,
  Cloud,
  Sun,
  Moon,
  CloudRain,
  CloudSnow,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  Language,
  PrayerName,
  PrayerTimesData,
  ResolvedSeason,
  WallpaperPreset,
  WeatherData,
} from '@shared/types';
import { getT } from '@shared/i18n';
import { getWallpaperUrl } from '../utils/wallpapers';
import { formatTemp } from '../utils/weather';

interface ScenicPanelProps {
  season: ResolvedSeason;
  wallpaperPreset: WallpaperPreset;
  onChangePreset: (next: WallpaperPreset) => void;
  completedCount: number;
  totalCount: number;
  recentCompletedLabel: string | null;
  language: Language;
  isDark: boolean;
  city: string;
  tempUnit: 'C' | 'F';
  timeFormat: '12h' | '24h';
  weather: WeatherData | null;
  prayers: PrayerTimesData | null;
  showPrayers: boolean;
}

interface SceneDefinition {
  id: ResolvedSeason;
  titleEn: string;
  titleAr: string;
  subEn: string;
  subAr: string;
  skyGradient: string;
  hillBack: string;
  hillMid: string;
  waterGradient: string;
  buildingFill: string;
  roofFill: string;
  litColor: string;
  litGlow: string;
  mode: 'harbour' | 'valley' | 'coast' | 'ridge' | 'courtyard';
}

const SCENE_DEFS: Record<ResolvedSeason, SceneDefinition> = {
  winter: {
    id: 'winter',
    titleEn: 'Night Harbour',
    titleAr: 'ميناء الشتاء الليلي',
    subEn: 'Every completed task lights a warm harbour window',
    subAr: 'كل مهمة تنجزها تضيء نافذة دافئة في الميناء',
    skyGradient: 'linear-gradient(180deg, rgba(10,16,30,0.74) 0%, rgba(18,28,48,0.62) 56%, rgba(14,22,38,0.88) 100%)',
    hillBack: '#152036',
    hillMid: '#0f1829',
    waterGradient: '#0b1322',
    buildingFill: '#141e30',
    roofFill: '#24344d',
    litColor: '#fde68a',
    litGlow: '#f59e0b',
    mode: 'harbour',
  },
  spring: {
    id: 'spring',
    titleEn: 'Blossom Valley',
    titleAr: 'وادي الربيع',
    subEn: 'Lantern cottages & summit beacons bloom with your progress',
    subAr: 'أكواخ الوادي ومنارات القمة تضيء مع تقدمك اليومي',
    skyGradient: 'linear-gradient(180deg, rgba(11,24,24,0.68) 0%, rgba(18,39,36,0.58) 55%, rgba(10,24,22,0.88) 100%)',
    hillBack: '#14302b',
    hillMid: '#0f2420',
    waterGradient: '#0a1b19',
    buildingFill: '#162b27',
    roofFill: '#24423c',
    litColor: '#fef08a',
    litGlow: '#34d399',
    mode: 'valley',
  },
  summer: {
    id: 'summer',
    titleEn: 'Golden Coast',
    titleAr: 'ساحل الصيف',
    subEn: 'Cliffside villas and lighthouse beacons brighten across the bay',
    subAr: 'بيوت الساحل ومنارة الخليج تشرق مع إنجاز مهامك',
    skyGradient: 'linear-gradient(180deg, rgba(12,24,38,0.64) 0%, rgba(21,45,62,0.54) 56%, rgba(11,24,36,0.88) 100%)',
    hillBack: '#163247',
    hillMid: '#102536',
    waterGradient: '#0b1c2c',
    buildingFill: '#172d3f',
    roofFill: '#27475e',
    litColor: '#fde68a',
    litGlow: '#38bdf8',
    mode: 'coast',
  },
  autumn: {
    id: 'autumn',
    titleEn: 'Amber Ridge',
    titleAr: 'تلال الخريف',
    subEn: 'Timber cabins glow warmly along the evening mountain trail',
    subAr: 'أكواخ الخريف تتوهج بالدفء على طول مسار الجبل',
    skyGradient: 'linear-gradient(180deg, rgba(24,16,22,0.70) 0%, rgba(42,24,22,0.58) 56%, rgba(20,14,16,0.90) 100%)',
    hillBack: '#2d1e20',
    hillMid: '#211516',
    waterGradient: '#160f12',
    buildingFill: '#281a18',
    roofFill: '#422922',
    litColor: '#fed7aa',
    litGlow: '#f97316',
    mode: 'ridge',
  },
  ramadan: {
    id: 'ramadan',
    titleEn: 'Crescent Courtyard',
    titleAr: 'ليالي رمضان',
    subEn: 'Fanoos lanterns and courtyard arches illuminate through the night',
    subAr: 'فوانيس رمضان ونوافذ الساحة تضيء مع صلواتك ومهامك',
    skyGradient: 'linear-gradient(180deg, rgba(9,13,28,0.74) 0%, rgba(18,24,48,0.60) 56%, rgba(10,14,28,0.90) 100%)',
    hillBack: '#171f3d',
    hillMid: '#11172e',
    waterGradient: '#0b1022',
    buildingFill: '#151c36',
    roofFill: '#263159',
    litColor: '#fde68a',
    litGlow: '#f59e0b',
    mode: 'courtyard',
  },
  eid: {
    id: 'eid',
    titleEn: 'Eid Dawn Terrace',
    titleAr: 'شرفة فجر العيد',
    subEn: 'Festive garlands and glowing windows celebrate your completed day',
    subAr: 'أنوار العيد تكتمل بهجة مع كل هدف تحققه اليوم',
    skyGradient: 'linear-gradient(180deg, rgba(22,16,32,0.68) 0%, rgba(40,26,46,0.54) 56%, rgba(18,15,26,0.88) 100%)',
    hillBack: '#2a1f38',
    hillMid: '#1d1629',
    waterGradient: '#14101e',
    buildingFill: '#231b30',
    roofFill: '#3b2d4f',
    litColor: '#fef08a',
    litGlow: '#a3e635',
    mode: 'courtyard',
  },
  christmas: {
    id: 'christmas',
    titleEn: 'Alpine Twilight',
    titleAr: 'قرية الثلج المضيئة',
    subEn: 'Snowy cabin lights warm the quiet winter valley',
    subAr: 'أنوار الأكواخ الشتوية تضيء الوادي الهادئ',
    skyGradient: 'linear-gradient(180deg, rgba(10,18,30,0.72) 0%, rgba(16,30,44,0.58) 56%, rgba(10,18,28,0.88) 100%)',
    hillBack: '#142636',
    hillMid: '#0e1c28',
    waterGradient: '#0a141e',
    buildingFill: '#152534',
    roofFill: '#284154',
    litColor: '#fde68a',
    litGlow: '#10b981',
    mode: 'harbour',
  },
};

const PRESET_CYCLE: { id: WallpaperPreset; labelEn: string; labelAr: string }[] = [
  { id: 'auto', labelEn: 'Auto', labelAr: 'تلقائي' },
  { id: 'winter', labelEn: 'Winter', labelAr: 'الشتاء' },
  { id: 'spring', labelEn: 'Spring', labelAr: 'الربيع' },
  { id: 'summer', labelEn: 'Summer', labelAr: 'الصيف' },
  { id: 'autumn', labelEn: 'Autumn', labelAr: 'الخريف' },
  { id: 'ramadan', labelEn: 'Ramadan', labelAr: 'رمضان' },
  { id: 'eid', labelEn: 'Eid', labelAr: 'العيد' },
];

// 12 window / lantern anchor coordinates across the village (viewBox 0 0 800 440)
const WINDOW_SPOTS: { x: number; y: number; w: number; h: number; reflectionX: number }[] = [
  { x: 108, y: 274, w: 14, h: 18, reflectionX: 115 },
  { x: 132, y: 274, w: 14, h: 18, reflectionX: 139 },
  { x: 196, y: 256, w: 15, h: 20, reflectionX: 203 },
  { x: 222, y: 256, w: 15, h: 20, reflectionX: 229 },
  { x: 209, y: 286, w: 16, h: 18, reflectionX: 217 },
  { x: 312, y: 268, w: 14, h: 19, reflectionX: 319 },
  { x: 338, y: 268, w: 14, h: 19, reflectionX: 345 },
  { x: 432, y: 248, w: 15, h: 21, reflectionX: 439 },
  { x: 458, y: 248, w: 15, h: 21, reflectionX: 465 },
  { x: 445, y: 280, w: 16, h: 18, reflectionX: 453 },
  { x: 562, y: 264, w: 15, h: 19, reflectionX: 569 },
  { x: 658, y: 228, w: 16, h: 22, reflectionX: 666 },
];

// Summit ridge checkpoints along the winding Lumotick mountain trail
const TRAIL_WAYPOINTS: { x: number; y: number }[] = [
  { x: 540, y: 196 },
  { x: 598, y: 178 },
  { x: 556, y: 156 },
  { x: 626, y: 136 },
  { x: 592, y: 114 },
  { x: 664, y: 92 },
];

const FARD_ORDER: PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

function formatClock(hhmm: string, fmt: '12h' | '24h'): string {
  if (fmt === '24h') return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function MiniWeatherIcon({ code, isDay }: { code: number; isDay: boolean }) {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return <CloudRain className="w-3.5 h-3.5 text-sky-300" />;
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return <CloudSnow className="w-3.5 h-3.5 text-indigo-200" />;
  }
  if (code >= 3) return <Cloud className="w-3.5 h-3.5 text-slate-300" />;
  return isDay ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-amber-200" />;
}

export const ScenicPanel: React.FC<ScenicPanelProps> = ({
  season,
  wallpaperPreset,
  onChangePreset,
  completedCount,
  totalCount,
  recentCompletedLabel,
  language,
  isDark,
  city,
  tempUnit,
  timeFormat,
  weather,
  prayers,
  showPrayers,
}) => {
  const isAr = language === 'ar';
  const t = getT(language);
  const scene = SCENE_DEFS[season] ?? SCENE_DEFS.winter;
  const bgImage = getWallpaperUrl(season, true);

  const ratio = totalCount > 0 ? Math.min(1, Math.max(0, completedCount / totalCount)) : 0;
  const pct = Math.round(ratio * 100);

  // Ensure completing even 1 task immediately illuminates at least 1 window
  const litWindowCount = useMemo(() => {
    if (completedCount <= 0) return 0;
    if (totalCount <= WINDOW_SPOTS.length) {
      return Math.min(WINDOW_SPOTS.length, Math.max(1, Math.round(ratio * WINDOW_SPOTS.length)));
    }
    return Math.min(WINDOW_SPOTS.length, Math.max(1, Math.round(ratio * WINDOW_SPOTS.length)));
  }, [completedCount, totalCount, ratio]);

  // Traveller beacon position along the winding summit path
  const travellerPoint = useMemo(() => {
    if (ratio <= 0) return TRAIL_WAYPOINTS[0];
    if (ratio >= 1) return TRAIL_WAYPOINTS[TRAIL_WAYPOINTS.length - 1];
    const scaled = ratio * (TRAIL_WAYPOINTS.length - 1);
    const idx = Math.floor(scaled);
    const frac = scaled - idx;
    const p0 = TRAIL_WAYPOINTS[idx];
    const p1 = TRAIL_WAYPOINTS[Math.min(TRAIL_WAYPOINTS.length - 1, idx + 1)];
    return {
      x: p0.x + (p1.x - p0.x) * frac,
      y: p0.y + (p1.y - p0.y) * frac,
    };
  }, [ratio]);

  // Next prayer live calculation
  const nextPrayerInfo = useMemo(() => {
    if (!showPrayers || !prayers) return null;
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const p of FARD_ORDER) {
      const [h, m] = prayers.timings[p].split(':').map(Number);
      const pMin = h * 60 + m;
      if (pMin >= nowMin) {
        const diff = pMin - nowMin;
        return {
          name: p,
          time: prayers.timings[p],
          countdown: diff >= 60 ? `${Math.floor(diff / 60)}h ${diff % 60}m` : `${diff}m`,
        };
      }
    }
    const [fh, fm] = prayers.timings.Fajr.split(':').map(Number);
    const diff = 24 * 60 - nowMin + (fh * 60 + fm);
    return {
      name: 'Fajr' as PrayerName,
      time: prayers.timings.Fajr,
      countdown: `${Math.floor(diff / 60)}h ${diff % 60}m`,
    };
  }, [prayers, showPrayers]);

  const cycleScene = (dir: -1 | 1) => {
    const curIdx = PRESET_CYCLE.findIndex((p) => p.id === wallpaperPreset);
    const base = curIdx === -1 ? 0 : curIdx;
    const nextIdx = (base + dir + PRESET_CYCLE.length) % PRESET_CYCLE.length;
    onChangePreset(PRESET_CYCLE[nextIdx].id);
  };

  // Coordinates for the floating task-completion callout pill over the newest lit window
  const calloutSpot = WINDOW_SPOTS[Math.max(0, Math.min(WINDOW_SPOTS.length - 1, litWindowCount - 1))];

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border select-none flex flex-col justify-between min-h-[320px] sm:min-h-[380px] lg:min-h-[540px] shadow-2xl ${
        isDark ? 'border-white/10' : 'border-slate-900/15'
      }`}
      style={{ backgroundColor: '#0b111e' }}
    >
      {/* Painted Seasonal Backdrop Layer */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-700 scale-[1.02]"
        style={{ backgroundImage: `url(${bgImage})`, opacity: 0.52 }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{ background: scene.skyGradient }}
        aria-hidden="true"
      />

      {/* Interactive Architectural Village, Summit Path & Water Reflections SVG */}
      <svg
        viewBox="0 0 800 440"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="windowWarmGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={scene.litColor} stopOpacity="0.95" />
            <stop offset="45%" stopColor={scene.litGlow} stopOpacity="0.45" />
            <stop offset="100%" stopColor={scene.litGlow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="waterSurface" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={scene.waterGradient} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#050811" stopOpacity="0.97" />
          </linearGradient>
        </defs>

        {/* Subtle Starfield & Crescent Moon for Ramadan / Eid / Night scenes */}
        {[
          [92, 66, 1.4],
          [176, 48, 1.8],
          [264, 82, 1.3],
          [354, 52, 1.6],
          [448, 68, 1.4],
          [522, 44, 1.9],
          [718, 60, 1.5],
        ].map(([sx, sy, sr], idx) => (
          <circle
            key={idx}
            cx={sx}
            cy={sy}
            r={sr}
            fill="#f8fafc"
            opacity={idx < litWindowCount ? 0.9 : 0.32}
          />
        ))}

        {(season === 'ramadan' || season === 'eid') && (
          <g transform="translate(135, 68)">
            <circle cx="0" cy="0" r="20" fill="#fde68a" opacity="0.92" />
            <circle cx="8" cy="-5" r="17" fill="#10172d" />
          </g>
        )}

        {/* Distant Summit Ridge + Lumotick Winding Progress Trail */}
        <path
          d="M0 245 Q150 185 310 222 T665 88 L800 185 L800 325 L0 325 Z"
          fill={scene.hillBack}
          opacity="0.9"
        />
        <path
          d="M540 196 Q612 186 598 178 Q542 164 556 156 Q642 144 626 136 Q576 122 592 114 Q640 102 664 92"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2.2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <path
          d="M540 196 Q612 186 598 178 Q542 164 556 156 Q642 144 626 136 Q576 122 592 114 Q640 102 664 92"
          fill="none"
          stroke={scene.litColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
        />
        {/* Summit Goal Flag */}
        <g transform="translate(664, 72)">
          <line x1="0" y1="0" x2="0" y2="21" stroke="#e2e8f0" strokeWidth="1.8" />
          <path
            d="M0 1 L15 6 L0 11 Z"
            fill={pct >= 100 ? '#10b981' : scene.litGlow}
          />
        </g>
        {/* Glowing Traveller Beacon on the Trail */}
        <g transform={`translate(${travellerPoint.x}, ${travellerPoint.y})`}>
          <circle cx="0" cy="0" r="13" fill="url(#windowWarmGlow)" />
          <circle cx="0" cy="0" r="4.2" fill="#ffffff" stroke={scene.litGlow} strokeWidth="2" />
        </g>

        {/* Midground Rolling Shore */}
        <path
          d="M0 300 Q210 266 430 294 T800 282 L800 335 L0 335 Z"
          fill={scene.hillMid}
        />

        {/* Village / Courtyard Architectural Silhouettes */}
        {/* House 1 (Left Gable) */}
        <g>
          <rect x="94" y="260" width="66" height="62" rx="2" fill={scene.buildingFill} />
          <polygon points="88,262 127,232 166,262" fill={scene.roofFill} />
        </g>

        {/* House 2 (Two-story Harbour Townhouse) */}
        <g>
          <rect x="182" y="240" width="72" height="82" rx="2" fill={scene.buildingFill} />
          <polygon points="176,242 218,208 260,242" fill={scene.roofFill} />
        </g>

        {/* House 3 (Center Cottage / Courtyard Arch) */}
        <g>
          <rect x="298" y="254" width="68" height="68" rx="2" fill={scene.buildingFill} />
          {scene.mode === 'courtyard' ? (
            <path d="M298 254 Q332 220 366 254 Z" fill={scene.roofFill} />
          ) : (
            <polygon points="292,256 332,226 372,256" fill={scene.roofFill} />
          )}
        </g>

        {/* House 4 (Tall Harbour / Minaret Hall) */}
        <g>
          <rect x="418" y="232" width="72" height="90" rx="2" fill={scene.buildingFill} />
          {scene.mode === 'courtyard' ? (
            <>
              <path d="M418 232 Q454 192 490 232 Z" fill={scene.roofFill} />
              <rect x="496" y="186" width="14" height="136" fill={scene.buildingFill} />
              <polygon points="494,186 503,166 512,186" fill={scene.roofFill} />
            </>
          ) : (
            <polygon points="412,234 454,198 496,234" fill={scene.roofFill} />
          )}
        </g>

        {/* House 5 (Right Boathouse) */}
        <g>
          <rect x="544" y="250" width="56" height="72" rx="2" fill={scene.buildingFill} />
          <polygon points="538,252 572,224 606,252" fill={scene.roofFill} />
        </g>

        {/* House 6 (Coastal Watchtower / Lighthouse) */}
        <g>
          <rect x="646" y="214" width="40" height="108" rx="2" fill={scene.buildingFill} />
          <polygon points="640,216 666,188 692,216" fill={scene.roofFill} />
          {litWindowCount >= 6 && (
            <polygon
              points="666,236 790,196 790,264"
              fill={scene.litColor}
              opacity="0.11"
            />
          )}
        </g>

        {/* Wooden Harbour Pier Line */}
        <rect x="64" y="318" width="668" height="6" rx="2" fill="#1e293b" />

        {/* Calm Reflective Harbour / Courtyard Pool */}
        <rect x="0" y="324" width="800" height="116" fill="url(#waterSurface)" />

        {/* 12 Illuminable Windows + Shimmering Water Reflections */}
        {WINDOW_SPOTS.map((spot, idx) => {
          const isLit = idx < litWindowCount;
          return (
            <g key={idx}>
              {isLit && (
                <circle
                  cx={spot.x + spot.w / 2}
                  cy={spot.y + spot.h / 2}
                  r={24}
                  fill="url(#windowWarmGlow)"
                />
              )}
              <rect
                x={spot.x}
                y={spot.y}
                width={spot.w}
                height={spot.h}
                rx={scene.mode === 'courtyard' ? 7 : 2.5}
                fill={isLit ? scene.litColor : 'rgba(255, 255, 255, 0.08)'}
                stroke={isLit ? scene.litGlow : 'rgba(255, 255, 255, 0.06)'}
                strokeWidth={isLit ? 1.2 : 0.8}
              />
              {/* Warm vertical water reflection beneath each lit window */}
              {isLit && (
                <g opacity="0.52">
                  <rect
                    x={spot.reflectionX - 5}
                    y={334 + (idx % 3) * 6}
                    width={10}
                    height={3.5}
                    rx={1.7}
                    fill={scene.litColor}
                  />
                  <rect
                    x={spot.reflectionX - 3.5}
                    y={346 + (idx % 3) * 8}
                    width={7}
                    height={2.8}
                    rx={1.4}
                    fill={scene.litGlow}
                  />
                  <rect
                    x={spot.reflectionX - 2}
                    y={358 + (idx % 3) * 9}
                    width={4}
                    height={2}
                    rx={1}
                    fill={scene.litGlow}
                  />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Top HUD: Next Prayer + Weather on Start, Lit Progress Badge on End */}
      <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {nextPrayerInfo && (
            <div className="px-3 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/12 text-white text-xs font-medium inline-flex items-center gap-2 shadow-sm">
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                <span className="text-white/65">{t.today.nextPrayer}:</span>{' '}
                <b className="font-semibold">{t.prayers[nextPrayerInfo.name]}</b>{' '}
                <span className="tabular text-white/85">{formatClock(nextPrayerInfo.time, timeFormat)}</span>
              </span>
              <span className="tabular text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                -{nextPrayerInfo.countdown}
              </span>
            </div>
          )}

          <div className="px-3 py-1.5 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/12 text-white/90 text-xs font-medium inline-flex items-center gap-1.5 shadow-sm">
            {weather ? (
              <>
                <MiniWeatherIcon code={weather.weatherCode} isDay={weather.isDay} />
                <span className="tabular font-semibold">{formatTemp(weather.tempC, tempUnit)}</span>
                <span className="text-white/55">·</span>
                <span className="truncate max-w-[110px]">{city}</span>
              </>
            ) : (
              <span>{city}</span>
            )}
          </div>
        </div>

        {/* Top-End Lit Counter Pill */}
        <div className="px-3 py-1.5 rounded-full bg-slate-950/70 backdrop-blur-md border border-amber-300/25 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm tabular">
          <span
            className="w-2 h-2 rounded-full"
            style={{
              background: completedCount > 0 ? '#fde68a' : 'rgba(255,255,255,0.28)',
              boxShadow: completedCount > 0 ? '0 0 8px #f59e0b' : 'none',
            }}
          />
          <span>
            {isAr
              ? `${completedCount} من ${totalCount} مضيئة`
              : `${completedCount} of ${totalCount} lit`}
          </span>
          <span className="text-amber-300 font-bold inline-flex items-center gap-0.5">
            <Flag className="w-3 h-3" />
            {pct}%
          </span>
        </div>
      </div>

      {/* Transient Floating Task-Completion Pill Callout (Lumotick signature) */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-6 pointer-events-none">
        <AnimatePresence mode="wait">
          {recentCompletedLabel && (
            <motion.div
              key={recentCompletedLabel}
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{
                marginInlineStart: `${Math.round(((calloutSpot.x - 400) / 800) * 35)}%`,
              }}
              className="px-3.5 py-2 rounded-full bg-white text-slate-950 text-xs font-semibold shadow-[0_10px_30px_rgba(245,158,11,0.38)] inline-flex items-center gap-2 max-w-[290px]"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">{recentCompletedLabel}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom HUD: Scene Switcher & Quick Seasonal / Ramadan / Eid Selector */}
      <div className="relative z-10 p-4 sm:p-5 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => cycleScene(-1)}
              aria-label={isAr ? 'المشهد السابق' : 'Previous scene'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/12 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {isAr ? scene.titleAr : scene.titleEn}
              </div>
              <div className="text-[11px] text-white/65 truncate">
                {isAr ? scene.subAr : scene.subEn}
              </div>
            </div>
            <button
              type="button"
              onClick={() => cycleScene(1)}
              aria-label={isAr ? 'المشهد التالي' : 'Next scene'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/12 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* One-Tap Seasonal & Ramadan/Eid Theme Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {PRESET_CYCLE.map((opt) => {
            const active = wallpaperPreset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePreset(opt.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 border transition cursor-pointer ${
                  active
                    ? 'bg-amber-300 text-slate-950 border-amber-200 shadow-sm'
                    : 'bg-white/8 hover:bg-white/15 text-white/80 border-white/10'
                }`}
              >
                {isAr ? opt.labelAr : opt.labelEn}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
