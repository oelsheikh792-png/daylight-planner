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
import { SEASON_THEMES } from '@shared/themes';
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
  compactMobile?: boolean;
}

interface SceneDefinition {
  id: ResolvedSeason;
  titleEn: string;
  titleAr: string;
  subEn: string;
  subAr: string;
  skyGradient: string;
  horizonGlow: string;
  hillFar: string;
  hillBack: string;
  hillMid: string;
  waterGradient: string;
  buildingFill: string;
  buildingShade: string;
  roofFill: string;
  foliageFill: string;
  litColor: string;
  litGlow: string;
  mode: 'harbour' | 'valley' | 'coast' | 'ridge' | 'ramadan' | 'eid-fitr' | 'eid-adha';
}

const SCENE_DEFS: Record<ResolvedSeason, SceneDefinition> = {
  winter: {
    id: 'winter',
    titleEn: 'Nordic Winter Harbour',
    titleAr: 'ميناء الشتاء الليلي',
    subEn: 'Layered fjord peaks & warm cabin windows brighten with every task',
    subAr: 'قمم الشتاء ونوافذ الميناء الدافئة تضيء مع كل مهمة تنجزها',
    skyGradient: 'linear-gradient(180deg, rgba(8,13,26,0.72) 0%, rgba(16,28,50,0.56) 54%, rgba(10,18,33,0.90) 100%)',
    horizonGlow: 'rgba(56, 189, 248, 0.20)',
    hillFar: '#192a46',
    hillBack: '#132038',
    hillMid: '#0d1728',
    waterGradient: '#081120',
    buildingFill: '#152236',
    buildingShade: '#101a2a',
    roofFill: '#2c415e',
    foliageFill: '#12292e',
    litColor: '#fde68a',
    litGlow: '#f59e0b',
    mode: 'harbour',
  },
  spring: {
    id: 'spring',
    titleEn: 'Emerald Blossom Valley',
    titleAr: 'وادي أزهار الربيع',
    subEn: 'Blossom orchards, valley mist, and lantern cottages bloom together',
    subAr: 'بساتين الربيع وضباب الوادي تشرق مع تقدمك اليومي',
    skyGradient: 'linear-gradient(180deg, rgba(9,22,22,0.64) 0%, rgba(18,44,39,0.50) 54%, rgba(8,22,20,0.88) 100%)',
    horizonGlow: 'rgba(52, 211, 153, 0.24)',
    hillFar: '#1a3d36',
    hillBack: '#132e29',
    hillMid: '#0d211e',
    waterGradient: '#081816',
    buildingFill: '#172e29',
    buildingShade: '#10221e',
    roofFill: '#2b5047',
    foliageFill: '#f472b6',
    litColor: '#fef08a',
    litGlow: '#34d399',
    mode: 'valley',
  },
  summer: {
    id: 'summer',
    titleEn: 'Mediterranean Golden Coast',
    titleAr: 'ساحل الصيف الذهبي',
    subEn: 'Warm coastal horizon, lighthouse beam, and bayside villas',
    subAr: 'أفق الساحل الدافئ ومنارة الخليج تضيء مع إنجازاتك',
    skyGradient: 'linear-gradient(180deg, rgba(10,24,40,0.58) 0%, rgba(22,52,72,0.46) 54%, rgba(9,22,35,0.88) 100%)',
    horizonGlow: 'rgba(45, 212, 191, 0.25)',
    hillFar: '#1d4058',
    hillBack: '#153044',
    hillMid: '#0e2233',
    waterGradient: '#091928',
    buildingFill: '#183044',
    buildingShade: '#112333',
    roofFill: '#2d536e',
    foliageFill: '#134e4a',
    litColor: '#fde68a',
    litGlow: '#38bdf8',
    mode: 'coast',
  },
  autumn: {
    id: 'autumn',
    titleEn: 'Amber Highland Ridge',
    titleAr: 'مرتفعات الخريف العنبرية',
    subEn: 'Copper forest ridges, hearth smoke, and golden cabin reflections',
    subAr: 'تلال الخريف الدافئة وانعكاسات الأكواخ على البحيرة',
    skyGradient: 'linear-gradient(180deg, rgba(24,14,20,0.66) 0%, rgba(48,26,20,0.52) 54%, rgba(18,12,15,0.90) 100%)',
    horizonGlow: 'rgba(245, 158, 11, 0.26)',
    hillFar: '#3d2524',
    hillBack: '#2c1b1c',
    hillMid: '#1f1314',
    waterGradient: '#140c0f',
    buildingFill: '#2b1b18',
    buildingShade: '#1e1210',
    roofFill: '#4d2f25',
    foliageFill: '#d97706',
    litColor: '#fed7aa',
    litGlow: '#f97316',
    mode: 'ridge',
  },
  ramadan: {
    id: 'ramadan',
    titleEn: 'Ramadan Lantern Courtyard',
    titleAr: 'فوانيس وليالي رمضان',
    subEn: 'Swaying fanoos lanterns, crescent sky, and illuminated sanctuary arches',
    subAr: 'فوانيس رمضان الهلالية وأروقة الساحة تضيء مع صلواتك ووردك',
    skyGradient: 'linear-gradient(180deg, rgba(8,11,26,0.72) 0%, rgba(20,27,56,0.56) 54%, rgba(9,13,28,0.92) 100%)',
    horizonGlow: 'rgba(245, 158, 11, 0.26)',
    hillFar: '#1f2850',
    hillBack: '#161d3c',
    hillMid: '#0f152c',
    waterGradient: '#090e20',
    buildingFill: '#171f3d',
    buildingShade: '#10162d',
    roofFill: '#2c396b',
    foliageFill: '#1e293b',
    litColor: '#fde68a',
    litGlow: '#f59e0b',
    mode: 'ramadan',
  },
  'eid-fitr': {
    id: 'eid-fitr',
    titleEn: 'Eid al-Fitr Dawn Courtyard',
    titleAr: 'إشراقة عيد الفطر',
    subEn: 'Festive dawn garlands, Shawwal crescent, and joyful courtyard lights',
    subAr: 'زينة فجر عيد الفطر وهلال شوال تكتمل بهجة مع يومك',
    skyGradient: 'linear-gradient(180deg, rgba(18,16,34,0.62) 0%, rgba(42,30,54,0.48) 54%, rgba(15,14,26,0.88) 100%)',
    horizonGlow: 'rgba(163, 230, 53, 0.24)',
    hillFar: '#322646',
    hillBack: '#251c36',
    hillMid: '#1a1428',
    waterGradient: '#110d1c',
    buildingFill: '#241c35',
    buildingShade: '#191326',
    roofFill: '#41325c',
    foliageFill: '#365314',
    litColor: '#fef08a',
    litGlow: '#a3e635',
    mode: 'eid-fitr',
  },
  'eid-adha': {
    id: 'eid-adha',
    titleEn: 'Eid al-Adha Sanctuary Dawn',
    titleAr: 'فجر عيد الأضحى المبارك',
    subEn: 'Golden Dhul-Hijjah sunrise over serene arches and festival lanterns',
    subAr: 'شروق ذي الحجة الذهبي وأنوار العيد تضيء أفق يومك',
    skyGradient: 'linear-gradient(180deg, rgba(22,16,28,0.62) 0%, rgba(52,34,34,0.48) 54%, rgba(18,14,20,0.88) 100%)',
    horizonGlow: 'rgba(251, 191, 36, 0.28)',
    hillFar: '#3d2a30',
    hillBack: '#2c1e24',
    hillMid: '#1e1519',
    waterGradient: '#140e12',
    buildingFill: '#2a1e23',
    buildingShade: '#1d1418',
    roofFill: '#4d373d',
    foliageFill: '#3f3f46',
    litColor: '#fde68a',
    litGlow: '#fbbf24',
    mode: 'eid-adha',
  },
  eid: {
    id: 'eid',
    titleEn: 'Eid Dawn Terrace',
    titleAr: 'شرفة فجر العيد',
    subEn: 'Festive garlands and glowing windows celebrate your completed day',
    subAr: 'أنوار العيد تكتمل بهجة مع كل هدف تحققه اليوم',
    skyGradient: 'linear-gradient(180deg, rgba(18,16,34,0.62) 0%, rgba(42,30,54,0.48) 54%, rgba(15,14,26,0.88) 100%)',
    horizonGlow: 'rgba(163, 230, 53, 0.24)',
    hillFar: '#322646',
    hillBack: '#251c36',
    hillMid: '#1a1428',
    waterGradient: '#110d1c',
    buildingFill: '#241c35',
    buildingShade: '#191326',
    roofFill: '#41325c',
    foliageFill: '#365314',
    litColor: '#fef08a',
    litGlow: '#a3e635',
    mode: 'eid-fitr',
  },
  christmas: {
    id: 'christmas',
    titleEn: 'Winter Solstice Village',
    titleAr: 'قرية الشتاء المضيئة',
    subEn: 'Snowy pine ridges and glowing alpine cabins',
    subAr: 'قمم الصنوبر الثلجية وأنوار الأكواخ الدافئة',
    skyGradient: 'linear-gradient(180deg, rgba(8,16,28,0.70) 0%, rgba(16,30,44,0.56) 54%, rgba(10,18,28,0.88) 100%)',
    horizonGlow: 'rgba(16, 185, 129, 0.22)',
    hillFar: '#193044',
    hillBack: '#142636',
    hillMid: '#0e1c28',
    waterGradient: '#0a141e',
    buildingFill: '#152534',
    buildingShade: '#0f1c28',
    roofFill: '#284154',
    foliageFill: '#064e3b',
    litColor: '#fde68a',
    litGlow: '#10b981',
    mode: 'harbour',
  },
};

const PRESET_CYCLE: { id: WallpaperPreset; labelEn: string; labelAr: string }[] = [
  { id: 'auto', labelEn: 'Auto', labelAr: 'تلقائي' },
  { id: 'spring', labelEn: 'Spring', labelAr: 'الربيع' },
  { id: 'summer', labelEn: 'Summer', labelAr: 'الصيف' },
  { id: 'autumn', labelEn: 'Autumn', labelAr: 'الخريف' },
  { id: 'winter', labelEn: 'Winter', labelAr: 'الشتاء' },
  { id: 'ramadan', labelEn: 'Ramadan', labelAr: 'رمضان' },
  { id: 'eid-fitr', labelEn: 'Eid al-Fitr', labelAr: 'عيد الفطر' },
  { id: 'eid-adha', labelEn: 'Eid al-Adha', labelAr: 'عيد الأضحى' },
];

const WINDOW_SPOTS: { x: number; y: number; w: number; h: number; reflectionX: number }[] = [
  { x: 106, y: 272, w: 14, h: 19, reflectionX: 113 },
  { x: 130, y: 272, w: 14, h: 19, reflectionX: 137 },
  { x: 196, y: 254, w: 15, h: 20, reflectionX: 203 },
  { x: 222, y: 254, w: 15, h: 20, reflectionX: 229 },
  { x: 209, y: 285, w: 16, h: 19, reflectionX: 217 },
  { x: 312, y: 266, w: 14, h: 20, reflectionX: 319 },
  { x: 338, y: 266, w: 14, h: 20, reflectionX: 345 },
  { x: 432, y: 246, w: 15, h: 21, reflectionX: 439 },
  { x: 458, y: 246, w: 15, h: 21, reflectionX: 465 },
  { x: 445, y: 279, w: 16, h: 19, reflectionX: 453 },
  { x: 560, y: 264, w: 15, h: 19, reflectionX: 567 },
  { x: 658, y: 226, w: 16, h: 22, reflectionX: 666 },
];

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
    return <CloudRain className="w-3.5 h-3.5 text-sky-300" strokeWidth={1.9} />;
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return <CloudSnow className="w-3.5 h-3.5 text-indigo-200" strokeWidth={1.9} />;
  }
  if (code >= 3) return <Cloud className="w-3.5 h-3.5 text-slate-300" strokeWidth={1.9} />;
  return isDay ? (
    <Sun className="w-3.5 h-3.5 text-amber-300" strokeWidth={1.9} />
  ) : (
    <Moon className="w-3.5 h-3.5 text-amber-200" strokeWidth={1.9} />
  );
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
  compactMobile = false,
}) => {
  const isAr = language === 'ar';
  const t = getT(language);
  const scene = SCENE_DEFS[season] ?? SCENE_DEFS.winter;
  const seasonTheme = SEASON_THEMES[season] ?? SEASON_THEMES.winter;
  const bgImage = getWallpaperUrl(season, isDark);

  const ratio = totalCount > 0 ? Math.min(1, Math.max(0, completedCount / totalCount)) : 0;
  const pct = Math.round(ratio * 100);

  const litWindowCount = useMemo(() => {
    if (completedCount <= 0) return 0;
    return Math.min(WINDOW_SPOTS.length, Math.max(1, Math.round(ratio * WINDOW_SPOTS.length)));
  }, [completedCount, ratio]);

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

  const calloutSpot = WINDOW_SPOTS[Math.max(0, Math.min(WINDOW_SPOTS.length - 1, litWindowCount - 1))];
  const isIslamicOccasion =
    scene.mode === 'ramadan' || scene.mode === 'eid-fitr' || scene.mode === 'eid-adha';

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border select-none flex flex-col justify-between shadow-2xl ${
        compactMobile
          ? 'min-h-[215px]'
          : 'min-h-[300px] sm:min-h-[380px] lg:min-h-[520px]'
      } ${isDark ? 'border-white/10' : 'border-slate-900/15'}`}
      style={{ backgroundColor: '#090e1a' }}
    >
      {/* Painted Seasonal Backdrop Layer with crossfade */}
      <AnimatePresence mode="wait">
        <motion.div
          key={season}
          initial={{ opacity: 0.25, scale: 1.04 }}
          animate={{ opacity: 0.58, scale: 1.01 }}
          exit={{ opacity: 0.2 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${bgImage})` }}
          aria-hidden="true"
        />
      </AnimatePresence>

      {/* Layered Atmospheric Sky & Horizon Radial Illumination */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{ background: scene.skyGradient }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-700"
        style={{
          background: `radial-gradient(ellipse 68% 42% at 52% 68%, ${scene.horizonGlow}, transparent 72%)`,
        }}
        aria-hidden="true"
      />

      {/* Multi-Layered Parallax Architectural & Natural Scenic SVG */}
      <svg
        viewBox="0 0 800 440"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="windowWarmGlowV2" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={scene.litColor} stopOpacity="0.96" />
            <stop offset="42%" stopColor={scene.litGlow} stopOpacity="0.46" />
            <stop offset="100%" stopColor={scene.litGlow} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="horizonSunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={scene.litColor} stopOpacity="0.42" />
            <stop offset="100%" stopColor={scene.litGlow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="waterSurfaceV2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={scene.waterGradient} stopOpacity="0.86" />
            <stop offset="100%" stopColor="#040710" stopOpacity="0.98" />
          </linearGradient>
        </defs>

        {/* Constellation Stars & Twinkling Sky */}
        {[
          [78, 56, 1.5],
          [148, 38, 1.9],
          [232, 74, 1.3],
          [318, 48, 1.7],
          [398, 66, 1.4],
          [486, 38, 2.0],
          [582, 54, 1.5],
          [726, 52, 1.7],
        ].map(([sx, sy, sr], idx) => (
          <circle
            key={idx}
            cx={sx}
            cy={sy}
            r={sr}
            fill="#f8fafc"
            opacity={idx < litWindowCount + 2 ? 0.88 : 0.28}
          />
        ))}

        {/* Soft Drifting Atmospheric Mist Cloud */}
        <g opacity="0.16" fill="#e2e8f0">
          <ellipse cx="220" cy="115" rx="76" ry="14" />
          <ellipse cx="255" cy="110" rx="48" ry="11" />
          <ellipse cx="520" cy="88" rx="64" ry="11" />
        </g>

        {/* Celestial Motif: Crescent Moon for Ramadan / Eid al-Fitr, Golden Dawn Halo for Eid al-Adha / Summer */}
        {(scene.mode === 'ramadan' || scene.mode === 'eid-fitr') && (
          <g transform="translate(132, 68)">
            <circle cx="0" cy="0" r="38" fill="url(#horizonSunGlow)" />
            <circle cx="0" cy="0" r="20" fill="#fde68a" opacity="0.95" />
            <circle cx="8" cy="-5" r="17" fill="#101830" />
          </g>
        )}
        {(scene.mode === 'eid-adha' || scene.mode === 'coast') && (
          <g transform="translate(380, 210)">
            <circle cx="0" cy="0" r="115" fill="url(#horizonSunGlow)" />
          </g>
        )}

        {/* Hanging Swaying Fanoos / Festive Garlands for Ramadan & Eid */}
        {isIslamicOccasion && (
          <g>
            <path
              d="M0 16 Q200 66 400 22 Q600 68 800 18"
              fill="none"
              stroke="rgba(253, 230, 138, 0.28)"
              strokeWidth="1.3"
            />
            {[196, 398, 602].map((lx, i) => {
              const lanternLit = litWindowCount > i * 3;
              const ly = i === 1 ? 24 : 44;
              return (
                <g key={lx} transform={`translate(${lx}, ${ly})`}>
                  <line x1="0" y1="0" x2="0" y2="18" stroke="rgba(253,230,138,0.45)" strokeWidth="1.2" />
                  {lanternLit && <circle cx="0" cy="27" r="18" fill="url(#windowWarmGlowV2)" />}
                  <polygon
                    points="-6,18 6,18 8,28 0,36 -8,28"
                    fill={lanternLit ? scene.litColor : '#1e293b'}
                    stroke={scene.litGlow}
                    strokeWidth="1"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Depth Plane 1: Far Distant Mountain Range */}
        <path
          d="M0 232 L110 176 L225 212 L355 154 L485 204 L664 88 L800 176 L800 324 L0 324 Z"
          fill={scene.hillFar}
          opacity="0.72"
        />

        {/* Depth Plane 2: Mid-Back Ridge + Winding Summit Progress Trail */}
        <path
          d="M0 256 Q160 198 320 230 T665 92 L800 192 L800 325 L0 325 Z"
          fill={scene.hillBack}
          opacity="0.92"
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
          strokeWidth="3"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
        />
        {/* Summit Flag */}
        <g transform="translate(664, 72)">
          <line x1="0" y1="0" x2="0" y2="21" stroke="#e2e8f0" strokeWidth="1.8" />
          <path d="M0 1 L15 6 L0 11 Z" fill={pct >= 100 ? '#10b981' : scene.litGlow} />
        </g>
        {/* Glowing Traveller Beacon */}
        <g transform={`translate(${travellerPoint.x}, ${travellerPoint.y})`}>
          <circle cx="0" cy="0" r="14" fill="url(#windowWarmGlowV2)" />
          <circle cx="0" cy="0" r="4.2" fill="#ffffff" stroke={scene.litGlow} strokeWidth="2" />
        </g>

        {/* Depth Plane 3: Foreground Shore & Seasonal Trees */}
        <path
          d="M0 302 Q210 268 430 294 T800 282 L800 335 L0 335 Z"
          fill={scene.hillMid}
        />

        {/* Seasonal Trees (Evergreens in Winter, Blossom/Oak canopies in Spring/Autumn) */}
        {[66, 168, 276, 396, 526, 716].map((tx, idx) =>
          scene.mode === 'harbour' ? (
            <g key={tx} transform={`translate(${tx}, ${282 + (idx % 2) * 8})`}>
              <polygon points="0,-28 -13,6 13,6" fill={scene.foliageFill} />
              <polygon points="0,-18 -16,16 16,16" fill={scene.foliageFill} />
            </g>
          ) : (
            <g key={tx} transform={`translate(${tx}, ${292 + (idx % 2) * 6})`}>
              <rect x="-2" y="4" width="4" height="16" fill="#1e293b" />
              <circle cx="0" cy="-2" r="13" fill={scene.foliageFill} opacity="0.72" />
              <circle cx="-7" cy="2" r="9" fill={scene.foliageFill} opacity="0.6" />
              <circle cx="7" cy="2" r="9" fill={scene.foliageFill} opacity="0.6" />
            </g>
          )
        )}

        {/* Detailed Village / Sanctuary Architecture with 3D Side Shading & Chimneys */}
        {/* Building 1 */}
        <g>
          <rect x="94" y="258" width="66" height="64" rx="2" fill={scene.buildingFill} />
          <rect x="142" y="258" width="18" height="64" fill={scene.buildingShade} />
          <rect x="144" y="236" width="7" height="16" fill={scene.roofFill} />
          <polygon points="88,260 127,230 166,260" fill={scene.roofFill} />
        </g>

        {/* Building 2 */}
        <g>
          <rect x="182" y="238" width="72" height="84" rx="2" fill={scene.buildingFill} />
          <rect x="234" y="238" width="20" height="84" fill={scene.buildingShade} />
          <polygon points="176,240 218,206 260,240" fill={scene.roofFill} />
        </g>

        {/* Building 3 */}
        <g>
          <rect x="298" y="252" width="68" height="70" rx="2" fill={scene.buildingFill} />
          {isIslamicOccasion ? (
            <path d="M298 252 Q332 214 366 252 Z" fill={scene.roofFill} />
          ) : (
            <polygon points="292,254 332,224 372,254" fill={scene.roofFill} />
          )}
        </g>

        {/* Building 4 (Grand Hall / Dome & Minaret) */}
        <g>
          <rect x="418" y="230" width="72" height="92" rx="2" fill={scene.buildingFill} />
          <rect x="470" y="230" width="20" height="92" fill={scene.buildingShade} />
          {isIslamicOccasion ? (
            <>
              <path d="M418 230 Q454 186 490 230 Z" fill={scene.roofFill} />
              <line x1="454" y1="176" x2="454" y2="188" stroke={scene.litColor} strokeWidth="1.6" />
              <rect x="498" y="182" width="14" height="140" fill={scene.buildingFill} />
              <polygon points="495,182 505,160 515,182" fill={scene.roofFill} />
            </>
          ) : (
            <polygon points="412,232 454,196 496,232" fill={scene.roofFill} />
          )}
        </g>

        {/* Building 5 */}
        <g>
          <rect x="544" y="250" width="56" height="72" rx="2" fill={scene.buildingFill} />
          <polygon points="538,252 572,224 606,252" fill={scene.roofFill} />
        </g>

        {/* Building 6 (Coastal Lighthouse / Watchtower) */}
        <g>
          <rect x="646" y="212" width="40" height="110" rx="2" fill={scene.buildingFill} />
          <rect x="672" y="212" width="14" height="110" fill={scene.buildingShade} />
          <polygon points="640,214 666,184 692,214" fill={scene.roofFill} />
          {litWindowCount >= 4 && (
            <polygon
              points="666,236 798,192 798,266"
              fill={scene.litColor}
              opacity="0.13"
            />
          )}
        </g>

        {/* Harbour Pier & Waterfront Promenade */}
        <rect x="54" y="318" width="690" height="6" rx="2" fill="#1e293b" />
        <rect x="0" y="324" width="800" height="116" fill="url(#waterSurfaceV2)" />

        {/* 12 Multi-Pane Illuminable Windows + Shimmering Water Reflections */}
        {WINDOW_SPOTS.map((spot, idx) => {
          const isLit = idx < litWindowCount;
          const cx = spot.x + spot.w / 2;
          const cy = spot.y + spot.h / 2;
          return (
            <g key={idx}>
              {isLit && <circle cx={cx} cy={cy} r={25} fill="url(#windowWarmGlowV2)" />}
              <rect
                x={spot.x}
                y={spot.y}
                width={spot.w}
                height={spot.h}
                rx={isIslamicOccasion ? 7 : 2.5}
                fill={isLit ? scene.litColor : 'rgba(255, 255, 255, 0.08)'}
                stroke={isLit ? scene.litGlow : 'rgba(255, 255, 255, 0.07)'}
                strokeWidth={isLit ? 1.2 : 0.8}
              />
              {/* Window mullion crossbars for architectural realism */}
              {!isIslamicOccasion && (
                <>
                  <line
                    x1={cx}
                    y1={spot.y}
                    x2={cx}
                    y2={spot.y + spot.h}
                    stroke={scene.buildingFill}
                    strokeWidth="1"
                    opacity="0.55"
                  />
                  <line
                    x1={spot.x}
                    y1={cy}
                    x2={spot.x + spot.w}
                    y2={cy}
                    stroke={scene.buildingFill}
                    strokeWidth="1"
                    opacity="0.55"
                  />
                </>
              )}
              {isLit && (
                <g opacity="0.56">
                  <rect
                    x={spot.reflectionX - 6}
                    y={333 + (idx % 3) * 5}
                    width={12}
                    height={3.2}
                    rx={1.6}
                    fill={scene.litColor}
                  />
                  <rect
                    x={spot.reflectionX - 4}
                    y={344 + (idx % 3) * 7}
                    width={8}
                    height={2.6}
                    rx={1.3}
                    fill={scene.litGlow}
                  />
                  <rect
                    x={spot.reflectionX - 2.5}
                    y={356 + (idx % 3) * 8}
                    width={5}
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

      {/* Top HUD: Next Prayer + Weather + Lit Counter */}
      <div className="relative z-10 p-3.5 sm:p-5 flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {nextPrayerInfo && (
            <div className="px-3 py-1.5 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/12 text-white text-xs font-medium inline-flex items-center gap-2 shadow-sm">
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={1.9} />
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

          <div className="px-3 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/12 text-white/90 text-xs font-medium inline-flex items-center gap-1.5 shadow-sm">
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

        <div className="px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-amber-300/25 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm tabular">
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
            <Flag className="w-3 h-3" strokeWidth={1.9} />
            {pct}%
          </span>
        </div>
      </div>

      {/* Transient Floating Task-Completion Callout */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 pointer-events-none">
        <AnimatePresence mode="wait">
          {recentCompletedLabel && (
            <motion.div
              key={recentCompletedLabel}
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{
                marginInlineStart: `${Math.round(((calloutSpot.x - 400) / 800) * 32)}%`,
              }}
              className="px-3.5 py-2 rounded-full bg-white text-slate-950 text-xs font-semibold shadow-[0_10px_30px_rgba(245,158,11,0.38)] inline-flex items-center gap-2 max-w-[280px]"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" strokeWidth={1.9} />
              <span className="truncate">{recentCompletedLabel}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom HUD: Contextual Greeting & Seasonal / Ramadan / Eid al-Fitr / Eid al-Adha Switcher */}
      <div className="relative z-10 p-3.5 sm:p-5 bg-gradient-to-t from-slate-950/92 via-slate-950/60 to-transparent space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => cycleScene(-1)}
              aria-label={isAr ? 'المشهد السابق' : 'Previous scene'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/12 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.9} />
            </button>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-white truncate">
                {isAr ? scene.titleAr : scene.titleEn}
              </div>
              <div className="text-[11px] text-white/70 truncate">
                {isAr ? seasonTheme.greetingAr : seasonTheme.greetingEn}
              </div>
            </div>
            <button
              type="button"
              onClick={() => cycleScene(1)}
              aria-label={isAr ? 'المشهد التالي' : 'Next scene'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/12 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {!compactMobile && (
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
                      : 'bg-white/8 hover:bg-white/15 text-white/85 border-white/10'
                  }`}
                >
                  {isAr ? opt.labelAr : opt.labelEn}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
