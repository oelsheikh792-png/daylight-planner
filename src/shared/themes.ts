import type { ResolvedSeason, WallpaperPreset } from './types';

export interface SeasonThemeMeta {
  id: ResolvedSeason;
  labelEn: string;
  labelAr: string;
  badgeEn: string;
  badgeAr: string;
  greetingEn: string;
  greetingAr: string;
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
    badgeAr: 'إشراقة الربيع',
    greetingEn: 'Fresh spring momentum for today’s goals.',
    greetingAr: 'بداية ربيعية هادئة ومنظمة لأهداف يومك.',
    particles: 'petals',
    tintLight: 'rgba(244, 249, 246, 0.72)',
    tintDark: 'rgba(9, 15, 14, 0.84)',
    accentHex: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.14)',
  },
  summer: {
    id: 'summer',
    labelEn: 'Summer',
    labelAr: 'الصيف',
    badgeEn: 'Summer Horizon',
    badgeAr: 'أفق الصيف',
    greetingEn: 'Clear horizon — focus on what matters most today.',
    greetingAr: 'أفق صافٍ — ركّز على أهم أولوياتك اليوم.',
    particles: 'motes',
    tintLight: 'rgba(242, 248, 250, 0.70)',
    tintDark: 'rgba(8, 14, 20, 0.84)',
    accentHex: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.14)',
  },
  autumn: {
    id: 'autumn',
    labelEn: 'Autumn',
    labelAr: 'الخريف',
    badgeEn: 'Autumn Dusk',
    badgeAr: 'غروب الخريف',
    greetingEn: 'Steady autumn rhythm — one focused block at a time.',
    greetingAr: 'إيقاع خريفي متزن — أنجز مهامك خطوة بخطوة.',
    particles: 'leaves',
    tintLight: 'rgba(248, 244, 238, 0.72)',
    tintDark: 'rgba(15, 12, 11, 0.86)',
    accentHex: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.14)',
  },
  winter: {
    id: 'winter',
    labelEn: 'Winter',
    labelAr: 'الشتاء',
    badgeEn: 'Winter Quiet',
    badgeAr: 'سكون الشتاء',
    greetingEn: 'Calm winter focus — every task warms your harbour.',
    greetingAr: 'هدوء الشتاء — كل مهمة تنجزها تضيء يومك.',
    particles: 'snow',
    tintLight: 'rgba(242, 245, 249, 0.72)',
    tintDark: 'rgba(9, 13, 19, 0.86)',
    accentHex: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.14)',
  },
  ramadan: {
    id: 'ramadan',
    labelEn: 'Ramadan',
    labelAr: 'رمضان',
    badgeEn: 'Ramadan Kareem',
    badgeAr: 'رمضان كريم',
    greetingEn: 'Ramadan Mubarak — blessed hours for worship, study, and steady habits.',
    greetingAr: 'رمضان مبارك — أوقات مباركة للعبادة والقرآن والمذاكرة.',
    particles: 'stars',
    tintLight: 'rgba(238, 242, 248, 0.72)',
    tintDark: 'rgba(8, 12, 24, 0.83)',
    accentHex: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
  },
  'eid-fitr': {
    id: 'eid-fitr',
    labelEn: 'Eid al-Fitr',
    labelAr: 'عيد الفطر',
    badgeEn: 'Eid al-Fitr Mubarak',
    badgeAr: 'عيد فطر مبارك',
    greetingEn: 'Eid al-Fitr Mubarak — may your days be filled with joy and acceptance.',
    greetingAr: 'عيد فطر مبارك — تقبل الله طاعاتكم وأتم عليكم الفرحة.',
    particles: 'sparkles',
    tintLight: 'rgba(250, 245, 236, 0.70)',
    tintDark: 'rgba(13, 15, 22, 0.82)',
    accentHex: '#a3e635',
    accentSoft: 'rgba(163, 230, 53, 0.16)',
  },
  'eid-adha': {
    id: 'eid-adha',
    labelEn: 'Eid al-Adha',
    labelAr: 'عيد الأضحى',
    badgeEn: 'Eid al-Adha Mubarak',
    badgeAr: 'عيد أضحى مبارك',
    greetingEn: 'Eid al-Adha Mubarak — wishing you peace, gratitude, and blessed gatherings.',
    greetingAr: 'عيد أضحى مبارك — أعاده الله عليكم بالخير والبركة.',
    particles: 'sparkles',
    tintLight: 'rgba(249, 245, 235, 0.70)',
    tintDark: 'rgba(14, 13, 18, 0.82)',
    accentHex: '#fbbf24',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
  },
  eid: {
    id: 'eid',
    labelEn: 'Eid',
    labelAr: 'العيد',
    badgeEn: 'Eid Mubarak',
    badgeAr: 'عيد مبارك',
    greetingEn: 'Eid Mubarak — celebrate today with joy and gratitude.',
    greetingAr: 'عيد مبارك — كل عام وأنتم بخير.',
    particles: 'sparkles',
    tintLight: 'rgba(250, 245, 236, 0.70)',
    tintDark: 'rgba(14, 12, 16, 0.82)',
    accentHex: '#a3e635',
    accentSoft: 'rgba(163, 230, 53, 0.16)',
  },
  christmas: {
    id: 'christmas',
    labelEn: 'Winter Lights',
    labelAr: 'ليالي الشتاء المضيئة',
    badgeEn: 'Winter Solstice',
    badgeAr: 'أضواء الشتاء',
    greetingEn: 'Cozy year-end days — wrap up your goals with clarity.',
    greetingAr: 'أيام نهاية العام — اختم أهدافك بهدوء وتركيز.',
    particles: 'fairy-snow',
    tintLight: 'rgba(242, 245, 249, 0.70)',
    tintDark: 'rgba(9, 13, 19, 0.84)',
    accentHex: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.14)',
  },
};

export const ACCENT_PALETTES = {
  emerald: { light: '#047857', dark: '#10b981', soft: 'rgba(16, 185, 129, 0.14)', sidebarTint: '#0b1017', labelEn: 'Deep Emerald', labelAr: 'زمردي داكن' },
  wine: { light: '#7b1e3a', dark: '#d96b88', soft: 'rgba(123, 30, 58, 0.15)', sidebarTint: '#170f15', labelEn: 'Burgundy Wine', labelAr: 'عنابي داكن' },
  ocean: { light: '#0369a1', dark: '#38bdf8', soft: 'rgba(56, 189, 248, 0.14)', sidebarTint: '#0b121b', labelEn: 'Deep Ocean', labelAr: 'أزرق محيطي' },
  ember: { light: '#c2410c', dark: '#fb923c', soft: 'rgba(251, 146, 60, 0.14)', sidebarTint: '#16100d', labelEn: 'Warm Ember', labelAr: 'جمر دافئ' },
  sage: { light: '#047857', dark: '#34d399', soft: 'rgba(52, 211, 153, 0.14)', sidebarTint: '#0c1312', labelEn: 'Forest Sage', labelAr: 'أخضر غابات' },
  amber: { light: '#b45309', dark: '#fbbf24', soft: 'rgba(251, 191, 36, 0.14)', sidebarTint: '#14110b', labelEn: 'Warm Amber', labelAr: 'عنبر ذهبي' },
  iris: { light: '#5b21b6', dark: '#a78bfa', soft: 'rgba(167, 139, 250, 0.14)', sidebarTint: '#110e1b', labelEn: 'Subtle Violet', labelAr: 'بنفسجي هادئ' },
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
  { key: 'analytics', labelEn: 'Life Analytics', labelAr: 'تحليلات الحياة', descEn: 'Real charts, heatmaps & score breakdown', descAr: 'رسوم بيانية حقيقية وتحليل النقاط' },
  { key: 'week', labelEn: 'Week & Calendar', labelAr: 'الأسبوع والتقويم', descEn: 'All-day events, time-blocking & conflicts', descAr: 'أحداث طوال اليوم وجدول زمني' },
  { key: 'exams', labelEn: 'Exams & Study Center', labelAr: 'مركز الامتحانات والمذاكرة', descEn: 'Countdowns, reminders, OCR & Pomodoro', descAr: 'عدادات، تنبيهات، مسح ضوئي وبومودورو' },
  { key: 'courses', labelEn: 'University Center', labelAr: 'المركز الجامعي', descEn: 'Lectures, assignments & document library', descAr: 'محاضرات، تكليفات ومكتبة ملفات' },
  { key: 'gym', labelEn: 'Gym & Workouts', labelAr: 'الجيم والتمرين', descEn: 'Custom split, progressive sets & timer', descAr: 'جدول تمرين ومؤقت راحة' },
  { key: 'hydrationSleep', labelEn: 'Water & Sleep', labelAr: 'الماء والنوم', descEn: 'Multi-unit hydration & bedtime/wake logs', descAr: 'متابعة الماء وأوقات النوم والاستيقاظ' },
  { key: 'supplements', labelEn: 'Vitamins & Meds', labelAr: 'الفيتامينات والأدوية', descEn: 'Dosages, stock alerts & reminders', descAr: 'جرعات وتنبيهات ومخزون' },
  { key: 'prayers', labelEn: 'Prayer Times', labelAr: 'مواقيت الصلاة', descEn: 'Live times & next-prayer countdown', descAr: 'المواقيت وعداد الصلاة القادمة' },
  { key: 'quran', labelEn: 'Quran, Hifz & Azkar', labelAr: 'القرآن والحفظ والأذكار', descEn: '114 Surahs, Juz/Hizb, Azkar & reminders', descAr: 'المصحف، الأجزاء، الأذكار والتذكير' },
  { key: 'football', labelEn: 'Football Center', labelAr: 'مركز كرة القدم', descEn: 'Egypt time, EPL/UCL/Egyptian League & stats', descAr: 'توقيت مصر، الدوريات الكبرى والإحصاءات' },
  { key: 'notes', labelEn: 'Smart Notes & Journal', labelAr: 'الملاحظات واليوميات', descEn: 'Tagged sticky notes & daily reflection', descAr: 'ملاحظات ذكية وسطر يومي' },
] as const;

export function adjustHijriDay(
  hijri?: { monthNumber: number; day: number },
  offsetDays = 0
): { monthNumber: number; day: number } | undefined {
  if (!hijri) return undefined;
  if (!offsetDays) return hijri;
  let day = hijri.day + offsetDays;
  let monthNumber = hijri.monthNumber;
  if (day > 30) {
    day -= 30;
    monthNumber = (monthNumber % 12) + 1;
  } else if (day < 1) {
    day += 30;
    monthNumber = ((monthNumber + 10) % 12) + 1;
  }
  return { monthNumber, day };
}

export function resolveSeason(
  preset: WallpaperPreset,
  date: Date,
  hijri?: { monthNumber: number; day: number },
  customOccasions?: { id: string; name: string; greetingEn: string; greetingAr: string; dateMMDD: string; theme: ResolvedSeason }[],
  hijriOffsetDays = 0
): { season: ResolvedSeason; customGreetingEn?: string; customGreetingAr?: string } {
  const mmdd = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (preset !== 'auto') return { season: preset };

  const matched = customOccasions?.find((c) => c.dateMMDD === mmdd);
  if (matched) {
    return {
      season: matched.theme,
      customGreetingEn: matched.greetingEn || matched.name,
      customGreetingAr: matched.greetingAr || matched.name,
    };
  }

  const adjHijri = adjustHijriDay(hijri, hijriOffsetDays);
  if (adjHijri) {
    if (adjHijri.monthNumber === 9) return { season: 'ramadan' };
    if (adjHijri.monthNumber === 10 && adjHijri.day >= 1 && adjHijri.day <= 4) {
      return { season: 'eid-fitr' };
    }
    if (adjHijri.monthNumber === 12 && adjHijri.day >= 9 && adjHijri.day <= 13) {
      return { season: 'eid-adha' };
    }
  }

  const m = date.getMonth() + 1;
  const d = date.getDate();

  if ((m === 12 && d >= 18) || (m === 1 && d <= 3)) {
    return { season: 'winter' };
  }

  if (m >= 3 && m <= 5) return { season: 'spring' };
  if (m >= 6 && m <= 8) return { season: 'summer' };
  if (m >= 9 && m <= 11) return { season: 'autumn' };
  return { season: 'winter' };
}

export const LEAGUE_CATALOG = [
  { slug: 'eng.1', name: 'English Premier League', nameAr: 'الدوري الإنجليزي الممتاز', region: 'EU', big: true },
  { slug: 'esp.1', name: 'La Liga', nameAr: 'الدوري الإسباني', region: 'EU', big: true },
  { slug: 'uefa.champions', name: 'UEFA Champions League', nameAr: 'دوري أبطال أوروبا', region: 'EU', big: true },
  { slug: 'uefa.europa', name: 'UEFA Europa League', nameAr: 'الدوري الأوروبي', region: 'EU', big: true },
  { slug: 'egy.1', name: 'Egyptian Premier League', nameAr: 'الدوري المصري الممتاز', region: 'ARAB', big: true },
  { slug: 'caf.champions', name: 'CAF Champions League', nameAr: 'دوري أبطال إفريقيا', region: 'ARAB', big: true },
  { slug: 'caf.confed', name: 'CAF Confederation Cup', nameAr: 'الكونفيدرالية الإفريقية', region: 'ARAB', big: true },
  { slug: 'ita.1', name: 'Serie A', nameAr: 'الدوري الإيطالي', region: 'EU', big: true },
  { slug: 'ger.1', name: 'Bundesliga', nameAr: 'الدوري الألماني', region: 'EU', big: true },
  { slug: 'fra.1', name: 'Ligue 1', nameAr: 'الدوري الفرنسي', region: 'EU', big: false },
  { slug: 'caf.nations', name: 'Africa Cup of Nations', nameAr: 'كأس أمم إفريقيا', region: 'ARAB', big: true },
  { slug: 'ksa.1', name: 'Saudi Pro League', nameAr: 'دوري روشن السعودي', region: 'ARAB', big: false },
  { slug: 'fifa.world', name: 'International / FIFA', nameAr: 'البطولات الدولية', region: 'INTL', big: true },
] as const;

export const PRIORITY_CLUBS = [
  'Al Ahly',
  'Zamalek',
  'Pyramids',
  'Liverpool',
  'Real Madrid',
  'Barcelona',
  'Manchester City',
  'Arsenal',
] as const;

export const CITY_PRESETS = [
  { city: 'Cairo', country: 'Egypt', lat: 30.0444, lon: 31.2357, method: 5 },
  { city: 'Zagazig', country: 'Sharqia, Egypt', lat: 30.5877, lon: 31.5020, method: 5 },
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
