import type { VaultData } from './types';

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateKey(days: number, base = new Date()): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return todayKey(d);
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultVault(name = 'Omar El Sheikh', cityInfo?: {
  city: string;
  country: string;
  lat: number;
  lon: number;
  method: number;
}): VaultData {
  const today = todayKey();
  const city = cityInfo ?? { city: 'Zagazig', country: 'Sharqia, Egypt', lat: 30.5877, lon: 31.5020, method: 5 };

  return {
    schemaVersion: 1,
    profile: {
      name: name.trim() || 'Omar El Sheikh',
      city: city.city,
      country: city.country,
      latitude: city.lat,
      longitude: city.lon,
      prayerMethod: city.method,
      tempUnit: 'C',
      timeFormat: '12h',
      weekStartsOn: 6,
    },
    settings: {
      themeMode: 'light',
      wallpaperPreset: 'auto',
      language: 'en',
      animationLevel: 'full',
      showHijriDate: true,
      keepRunningInTray: true,
      launchAtStartup: false,
      autoLockMinutes: 30,
      accentColor: 'wine',
      modules: {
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
      },
      notifications: {
        prayers: true,
        supplements: true,
        water: true,
        waterIntervalMin: 120,
        classes: true,
        exams: true,
        matches: true,
        gym: true,
        leadMinutes: 15,
      },
      football: {
        enabledLeagues: [
          'eng.1',
          'uefa.champions',
          'esp.1',
          'ita.1',
          'ger.1',
          'caf.champions',
          'caf.confed',
          'ksa.1',
        ],
        favoriteTeams: ['Liverpool', 'Real Madrid', 'Al Ahly', 'Arsenal', 'Barcelona'],
        bigMatchesOnlyOnHome: true,
      },
      waterGoalMl: 3000,
      waterCupMl: 250,
      sleepGoalHours: 7.5,
    },
    tasks: [
      {
        id: uid('tsk'),
        title: 'Customize your courses & exam dates in Courses',
        completed: false,
        isTopThree: true,
        date: today,
        category: 'study',
        priority: 'high',
        createdAt: Date.now(),
      },
      {
        id: uid('tsk'),
        title: 'Review today’s supplements & gym split in Health',
        completed: false,
        isTopThree: true,
        date: today,
        category: 'health',
        priority: 'medium',
        createdAt: Date.now() + 1,
      },
      {
        id: uid('tsk'),
        title: 'Set your current Quran page & Hifz target',
        completed: false,
        isTopThree: true,
        date: today,
        category: 'quran',
        priority: 'medium',
        createdAt: Date.now() + 2,
      },
    ],
    habits: [
      { id: uid('hab'), title: 'Train / move 45 min', titleAr: 'تمرين أو حركة 45 دقيقة', color: 'coral', targetDaysPerWeek: 5, history: {} },
      { id: uid('hab'), title: 'Hit daily water goal', titleAr: 'الوصول لهدف الماء اليومي', color: 'sky', targetDaysPerWeek: 7, history: {} },
      { id: uid('hab'), title: 'Study focused block', titleAr: 'جلسة مذاكرة بتركيز', color: 'amber', targetDaysPerWeek: 6, history: {} },
      { id: uid('hab'), title: 'Quran reading & review', titleAr: 'ورد ومراجعة القرآن', color: 'mint', targetDaysPerWeek: 7, history: {} },
    ],
    waterLogs: { [today]: 500 },
    sleepLogs: {
      [offsetDateKey(-3)]: { hours: 7, quality: 3 },
      [offsetDateKey(-2)]: { hours: 6.5, quality: 3 },
      [offsetDateKey(-1)]: { hours: 7.5, quality: 4 },
    },
    prayerLogs: {},
    supplements: [
      {
        id: uid('sup'),
        name: 'Vitamin D3 + K2',
        kind: 'vitamin',
        dose: '2000 IU',
        slot: 'morning',
        time: '09:00',
        days: [0, 1, 2, 3, 4, 5, 6],
        stock: 45,
        lowStockThreshold: 7,
        notes: 'With breakfast',
        reminderEnabled: true,
        active: true,
        logs: {},
      },
      {
        id: uid('sup'),
        name: 'Creatine Monohydrate',
        kind: 'supplement',
        dose: '5 g',
        slot: 'postworkout',
        time: '18:30',
        days: [0, 1, 2, 3, 4, 5, 6],
        stock: 30,
        lowStockThreshold: 5,
        notes: 'Mix with water',
        reminderEnabled: false,
        active: true,
        logs: {},
      },
      {
        id: uid('sup'),
        name: 'Magnesium Glycinate',
        kind: 'vitamin',
        dose: '400 mg',
        slot: 'bedtime',
        time: '22:30',
        days: [0, 1, 2, 3, 4, 5, 6],
        stock: 28,
        lowStockThreshold: 7,
        notes: 'Before sleep',
        reminderEnabled: true,
        active: true,
        logs: {},
      },
    ],
    workoutSplits: [
      {
        id: uid('spl'),
        dayOfWeek: 6,
        name: 'Push Day',
        nameAr: 'دفع (صدر / كتف / تراي)',
        isRest: false,
        focus: 'Chest · Shoulders · Triceps',
        exercises: [
          { id: uid('ex'), name: 'Incline Dumbbell Press', targetSets: 4, targetReps: '8-10', lastWeightKg: 24 },
          { id: uid('ex'), name: 'Overhead Press', targetSets: 3, targetReps: '8-10', lastWeightKg: 35 },
          { id: uid('ex'), name: 'Lateral Raises', targetSets: 4, targetReps: '12-15', lastWeightKg: 10 },
          { id: uid('ex'), name: 'Cable Tricep Pushdown', targetSets: 3, targetReps: '10-12', lastWeightKg: 25 },
        ],
      },
      {
        id: uid('spl'),
        dayOfWeek: 0,
        name: 'Pull Day',
        nameAr: 'سحب (ظهر / باي)',
        isRest: false,
        focus: 'Back · Rear Delts · Biceps',
        exercises: [
          { id: uid('ex'), name: 'Lat Pulldown', targetSets: 4, targetReps: '8-12', lastWeightKg: 55 },
          { id: uid('ex'), name: 'Seated Cable Row', targetSets: 3, targetReps: '10-12', lastWeightKg: 50 },
          { id: uid('ex'), name: 'Face Pulls', targetSets: 3, targetReps: '15', lastWeightKg: 20 },
          { id: uid('ex'), name: 'Hammer Curls', targetSets: 3, targetReps: '10-12', lastWeightKg: 12 },
        ],
      },
      {
        id: uid('spl'),
        dayOfWeek: 1,
        name: 'Rest & Mobility',
        nameAr: 'راحة واستشفاء',
        isRest: true,
        focus: 'Stretching · Light walk',
        exercises: [],
      },
      {
        id: uid('spl'),
        dayOfWeek: 2,
        name: 'Leg Day',
        nameAr: 'أرجل',
        isRest: false,
        focus: 'Quads · Hamstrings · Calves',
        exercises: [
          { id: uid('ex'), name: 'Back Squat / Leg Press', targetSets: 4, targetReps: '8-10', lastWeightKg: 70 },
          { id: uid('ex'), name: 'Romanian Deadlift', targetSets: 3, targetReps: '10', lastWeightKg: 50 },
          { id: uid('ex'), name: 'Leg Extension', targetSets: 3, targetReps: '12-15', lastWeightKg: 40 },
          { id: uid('ex'), name: 'Calf Raises', targetSets: 4, targetReps: '15', lastWeightKg: 45 },
        ],
      },
      {
        id: uid('spl'),
        dayOfWeek: 3,
        name: 'Upper Body',
        nameAr: 'علوي',
        isRest: false,
        focus: 'Chest · Back · Arms',
        exercises: [
          { id: uid('ex'), name: 'Bench Press', targetSets: 3, targetReps: '6-8', lastWeightKg: 60 },
          { id: uid('ex'), name: 'Pull-Ups / Assisted', targetSets: 3, targetReps: '8-10', lastWeightKg: 0 },
          { id: uid('ex'), name: 'Dumbbell Shoulder Press', targetSets: 3, targetReps: '10', lastWeightKg: 20 },
        ],
      },
      {
        id: uid('spl'),
        dayOfWeek: 4,
        name: 'Cardio & Core',
        nameAr: 'كارديو وكور',
        isRest: false,
        focus: 'Conditioning · Abs',
        exercises: [
          { id: uid('ex'), name: 'Incline Walk / Run', targetSets: 1, targetReps: '25 min' },
          { id: uid('ex'), name: 'Hanging Knee Raises', targetSets: 3, targetReps: '12-15' },
          { id: uid('ex'), name: 'Plank', targetSets: 3, targetReps: '60 sec' },
        ],
      },
      {
        id: uid('spl'),
        dayOfWeek: 5,
        name: 'Rest Day',
        nameAr: 'يوم راحة',
        isRest: true,
        focus: 'Recovery',
        exercises: [],
      },
    ],
    workoutSessions: [],
    courses: [],
    exams: [],
    quran: {
      currentPage: 1,
      dailyPageGoal: 4,
      khatmahCount: 0,
      wirdLogs: {},
      hifzItems: [
        {
          id: uid('hfz'),
          surahNumber: 67,
          fromAyah: 1,
          toAyah: 5,
          stage: 'sabaq',
          repetitions: 0,
          targetRepetitions: 10,
          intervalDays: 1,
          easeFactor: 2.5,
          dueDate: today,
          confidence: 2,
          notes: 'Edit or replace with your active Surah & Ayah range.',
        },
      ],
    },
    notes: [
      {
        id: uid('note'),
        title: 'Welcome to Daylight',
        content: 'Press Ctrl+Alt+N anywhere on Windows to pop open a floating quick note. You can pin any note or switch between Light/Dark and English/Arabic from the top bar.',
        color: 'butter',
        pinned: true,
        tags: ['tip'],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    journal: {},
    timeBlocks: [],
    calendarEvents: [],
    customTrackers: [],
    updatedAt: Date.now(),
  };
}
