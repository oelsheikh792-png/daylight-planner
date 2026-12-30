import type { ResolvedSeason, WallpaperPreset } from './types';

export interface SeasonThemeMeta {
  id: ResolvedSeason;
  labelEn: string;
  labelAr: string;
  badgeEn: string;
  badgeAr: string;
  particles: 'petals' | 'motes' | 'leaves' | 'snow' | 'stars' | 'sparkles' | 'fairy-snow';
  tintLight: string;
  tintDark: string;
  accentHex: string;
  accentSoft: string;
}

export const SEASON_THEMES: Record<ResolvedSeason, SeasonThemeMeta> = {
  spring: {
    id: 'spring',
    labelEn: 'Spring',
    labelAr: 'الربيع',
    badgeEn: 'Spring Bloom',
    badgeAr: 'أجواء الربيع',
    particles: 'petals',
    tintLight: 'rgba(244, 249, 246, 0.72)',
    tintDark: 'rgba(9, 14, 13, 0.84)',
    accentHex: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.14)',
  },
  summer: {
    id: 'summer',
    labelEn: 'Summer',
    labelAr: 'الصيف',
    badgeEn: 'Summer Horizon',
    badgeAr: 'أجواء الصيف',
    particles: 'motes',
    tintLight: 'rgba(242, 248, 250, 0.70)',
    tintDark: 'rgba(8, 13, 18, 0.84)',
    accentHex: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.14)',
  },
  autumn: {
    id: 'autumn',
    labelEn: 'Autumn',
    labelAr: 'الخريف',
    badgeEn: 'Autumn Dusk',
    badgeAr: 'أجواء الخريف',
    particles: 'leaves',
    tintLight: 'rgba(248, 244, 238, 0.72)',
    tintDark: 'rgba(15, 12, 10, 0.86)',
    accentHex: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.14)',
  },
  winter: {
    id: 'winter',
    labelEn: 'Winter',
    labelAr: 'الشتاء',
    badgeEn: 'Winter Quiet',
    badgeAr: 'سكون الشتاء',
    particles: 'snow',
    tintLight: 'rgba(242, 245, 249, 0.72)',
    tintDark: 'rgba(9, 12, 15, 0.86)',
    accentHex: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.14)',
  },
  ramadan: {
    id: 'ramadan',
    labelEn: 'Ramadan',
    labelAr: 'رمضان',
    badgeEn: 'Ramadan Kareem',
    badgeAr: 'رمضان كريم',
    particles: 'stars',
    tintLight: 'rgba(238, 242, 248, 0.72)',
    tintDark: 'rgba(8, 12, 22, 0.82)',
    accentHex: '#d4a13c',
    accentSoft: 'rgba(212, 161, 60, 0.16)',
  },
  eid: {
    id: 'eid',
    labelEn: 'Eid',
    labelAr: 'العيد',
    badgeEn: 'Eid Mubarak',
    badgeAr: 'عيد مبارك',
    particles: 'sparkles',
    tintLight: 'rgba(250, 245, 236, 0.70)',
    tintDark: 'rgba(14, 12, 14, 0.82)',
    accentHex: '#a3e635',
    accentSoft: 'rgba(163, 230, 53, 0.16)',
  },
  christmas: {
    id: 'christmas',
    labelEn: 'Winter Holidays',
    labelAr: 'موسم الأعياد',
    badgeEn: 'Season’s Greetings',
    badgeAr: 'موسم الأعياد',
    particles: 'fairy-snow',
    tintLight: 'rgba(242, 245, 249, 0.70)',
    tintDark: 'rgba(9, 13, 18, 0.84)',
    accentHex: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.14)',
  },
};

export const ACCENT_PALETTES = {
  emerald: { light: '#047857', dark: '#10b981', soft: 'rgba(16, 185, 129, 0.14)', sidebarTint: '#0e1413', labelEn: 'Deep Emerald', labelAr: 'زمردي داكن' },
  wine: { light: '#7b1e3a', dark: '#d96b88', soft: 'rgba(123, 30, 58, 0.15)', sidebarTint: '#1f1016', labelEn: 'Burgundy Wine', labelAr: 'عنابي فاخر' },
  ocean: { light: '#0369a1', dark: '#38bdf8', soft: 'rgba(56, 189, 248, 0.14)', sidebarTint: '#0d151d', labelEn: 'Deep Ocean', labelAr: 'أزرق محيطي' },
  ember: { light: '#c2410c', dark: '#fb923c', soft: 'rgba(251, 146, 60, 0.14)', sidebarTint: '#1a120d', labelEn: 'Warm Ember', labelAr: 'جمر دافئ' },
  sage: { light: '#047857', dark: '#34d399', soft: 'rgba(52, 211, 153, 0.14)', sidebarTint: '#0f1614', labelEn: 'Forest Sage', labelAr: 'أخضر غابات' },
  amber: { light: '#b45309', dark: '#fbbf24', soft: 'rgba(251, 191, 36, 0.14)', sidebarTint: '#17140d', labelEn: 'Warm Amber', labelAr: 'عنبر ذهبي' },
  iris: { light: '#5b21b6', dark: '#a78bfa', soft: 'rgba(167, 139, 250, 0.14)', sidebarTint: '#13101d', labelEn: 'Studio Violet', labelAr: 'بنفسجي هادئ' },
} as const;

export const DEFAULT_MODULES = {
  analytics: true,
  week: true,
  exams: true,
  courses: true,
  gym: true,
  hydrationSleep: true,
  supplements: true,
  prayers: true,
  quran: true,
  football: true,
  notes: true,
};

export const MODULE_CATALOG = [
  { key: 'analytics', labelEn: 'Analytics & Insights', labelAr: 'التحليلات والإحصاءات', descEn: 'Real charts, heatmaps & trends', descAr: 'رسوم بيانية حقيقية واتجاهات' },
  { key: 'week', labelEn: 'Week & Calendar', labelAr: 'الأسبوع والتقويم', descEn: 'Time-blocking grid & monthly calendar', descAr: 'جدول زمني وتقويم شهري' },
  { key: 'exams', labelEn: 'Finals & Exams', labelAr: 'الفاينال والامتحانات', descEn: 'Countdowns, focus timer & topics', descAr: 'عدادات ومؤقت تركيز وموضوعات' },
  { key: 'courses', labelEn: 'University Courses', labelAr: 'المواد الدراسية', descEn: 'Weekly classes, rooms & attendance', descAr: 'محاضرات وحضور المواد' },
  { key: 'gym', labelEn: 'Gym & Workouts', labelAr: 'الجيم والتمرين', descEn: 'Weekly split, sets/reps & rest timer', descAr: 'جدول تمرين ومؤقت راحة' },
  { key: 'hydrationSleep', labelEn: 'Water & Sleep', labelAr: 'الماء والنوم', descEn: 'Liquid-fill water glass & sleep chart', descAr: 'متابعة الماء وساعات النوم' },
  { key: 'supplements', labelEn: 'Vitamins & Meds', labelAr: 'الفيتامينات والأدوية', descEn: 'Dosages, stock alerts & reminders', descAr: 'جرعات وتنبيهات ومخزون' },
  { key: 'prayers', labelEn: 'Prayer Times', labelAr: 'مواقيت الصلاة', descEn: 'Live times & next-prayer countdown', descAr: 'المواقيت وعداد الصلاة القادمة' },
  { key: 'quran', labelEn: 'Quran & Hifz', labelAr: 'القرآن والحفظ', descEn: 'Daily Wird & spaced-review Hifz', descAr: 'الورد اليومي والمراجعة' },
  { key: 'football', labelEn: 'Football Matchday', labelAr: 'مباريات اليوم', descEn: 'Live fixtures & favorite clubs', descAr: 'أهم المباريات والأندية المفضلة' },
  { key: 'notes', labelEn: 'Notes & Journal', labelAr: 'الملاحظات واليوميات', descEn: 'Sticky notes & One Line a Day', descAr: 'ملاحظات لاصقة وسطر يومي' },
] as const;

export function resolveSeason(
  preset: WallpaperPreset,
  date: Date,
  hijri?: { monthNumber: number; day: number },
  customOccasions?: { id: string; name: string; greetingEn: string; greetingAr: string; dateMMDD: string; theme: ResolvedSeason }[]
): { season: ResolvedSeason; customGreetingEn?: string; customGreetingAr?: string } {
  const mmdd = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (preset !== 'auto') return { season: preset };

  // User-configured special occasions
  const matched = customOccasions?.find((c) => c.dateMMDD === mmdd);
  if (matched) {
    return {
      season: matched.theme,
      customGreetingEn: matched.greetingEn || matched.name,
      customGreetingAr: matched.greetingAr || matched.name,
    };
  }

  // Verified Hijri occasions take priority when auto-detecting:
  if (hijri) {
    if (hijri.monthNumber === 9) return { season: 'ramadan' };
    if (hijri.monthNumber === 10 && hijri.day >= 1 && hijri.day <= 4) return { season: 'eid' };
    if (hijri.monthNumber === 12 && hijri.day >= 9 && hijri.day <= 13) return { season: 'eid' };
  }

  const m = date.getMonth() + 1;
  const d = date.getDate();

  // Winter holiday window: Dec 18 – Jan 3
  if ((m === 12 && d >= 18) || (m === 1 && d <= 3)) {
    return { season: 'christmas' };
  }

  if (m >= 3 && m <= 5) return { season: 'spring' };
  if (m >= 6 && m <= 8) return { season: 'summer' };
  if (m >= 9 && m <= 11) return { season: 'autumn' };
  return { season: 'winter' };
}

export const LEAGUE_CATALOG = [
  { slug: 'eng.1', name: 'Premier League', nameAr: 'الدوري الإنجليزي', region: 'EU', big: true },
  { slug: 'uefa.champions', name: 'Champions League', nameAr: 'دوري أبطال أوروبا', region: 'EU', big: true },
  { slug: 'esp.1', name: 'La Liga', nameAr: 'الدوري الإسباني', region: 'EU', big: true },
  { slug: 'ita.1', name: 'Serie A', nameAr: 'الدوري الإيطالي', region: 'EU', big: true },
  { slug: 'ger.1', name: 'Bundesliga', nameAr: 'الدوري الألماني', region: 'EU', big: true },
  { slug: 'fra.1', name: 'Ligue 1', nameAr: 'الدوري الفرنسي', region: 'EU', big: false },
  { slug: 'uefa.europa', name: 'Europa League', nameAr: 'الدوري الأوروبي', region: 'EU', big: false },
  { slug: 'caf.champions', name: 'CAF Champions League', nameAr: 'دوري أبطال إفريقيا', region: 'ARAB', big: true },
  { slug: 'caf.confed', name: 'CAF Confederation Cup', nameAr: 'الكونفيدرالية الإفريقية', region: 'ARAB', big: true },
  { slug: 'caf.nations', name: 'Africa Cup of Nations', nameAr: 'كأس أمم إفريقيا', region: 'ARAB', big: true },
  { slug: 'ksa.1', name: 'Saudi Pro League', nameAr: 'دوري روشن السعودي', region: 'ARAB', big: false },
  { slug: 'afc.champions', name: 'AFC Champions League', nameAr: 'دوري أبطال آسيا', region: 'ARAB', big: false },
  { slug: 'fifa.world', name: 'International / FIFA', nameAr: 'البطولات الدولية', region: 'INTL', big: true },
] as const;

export const CITY_PRESETS = [
  { city: 'Zagazig', country: 'Sharqia, Egypt', lat: 30.5877, lon: 31.5020, method: 5 },
  { city: 'Cairo', country: 'Egypt', lat: 30.0444, lon: 31.2357, method: 5 },
  { city: 'Alexandria', country: 'Egypt', lat: 31.2001, lon: 29.9187, method: 5 },
  { city: 'Giza', country: 'Egypt', lat: 30.0131, lon: 31.2089, method: 5 },
  { city: 'Mansoura', country: 'Egypt', lat: 31.0409, lon: 31.3785, method: 5 },
  { city: 'Tanta', country: 'Egypt', lat: 30.7865, lon: 31.0004, method: 5 },
  { city: 'Ismailia', country: 'Egypt', lat: 30.5965, lon: 32.2715, method: 5 },
  { city: 'Riyadh', country: 'Saudi Arabia', lat: 24.7136, lon: 46.6753, method: 4 },
  { city: 'Jeddah', country: 'Saudi Arabia', lat: 21.4858, lon: 39.1925, method: 4 },
  { city: 'Dubai', country: 'UAE', lat: 25.2048, lon: 55.2708, method: 16 },
  { city: 'Doha', country: 'Qatar', lat: 25.2854, lon: 51.531, method: 10 },
  { city: 'Amman', country: 'Jordan', lat: 31.9539, lon: 35.9106, method: 23 },
  { city: 'London', country: 'UK', lat: 51.5072, lon: -0.1276, method: 3 },
  { city: 'New York', country: 'USA', lat: 40.7128, lon: -74.006, method: 2 },
  { city: 'Toronto', country: 'Canada', lat: 43.6532, lon: -79.3832, method: 2 },
  { city: 'Berlin', country: 'Germany', lat: 52.52, lon: 13.405, method: 3 },
  { city: 'Istanbul', country: 'Turkey', lat: 41.0082, lon: 28.9784, method: 13 },
];

export const PRAYER_METHODS = [
  { id: 5, labelEn: 'Egyptian General Authority of Survey', labelAr: 'الهيئة المصرية العامة للمساحة' },
  { id: 4, labelEn: 'Umm Al-Qura University, Makkah', labelAr: 'جامعة أم القرى - مكة' },
  { id: 3, labelEn: 'Muslim World League (MWL)', labelAr: 'رابطة العالم الإسلامي' },
  { id: 2, labelEn: 'Islamic Society of North America (ISNA)', labelAr: 'أمريكا الشمالية (ISNA)' },
  { id: 16, labelEn: 'Dubai / UAE', labelAr: 'دبي / الإمارات' },
  { id: 10, labelEn: 'Qatar', labelAr: 'قطر' },
  { id: 13, labelEn: 'Diyanet, Turkey', labelAr: 'تركيا (Diyanet)' },
];
