import type { ExamReminderRule, VaultData, WorkoutSplitDay } from './types';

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

export function createDefaultExamReminders(): ExamReminderRule[] {
  return [
    { id: uid('rem'), preset: '7d', minutesBefore: 7 * 24 * 60, enabled: true },
    { id: uid('rem'), preset: '3d', minutesBefore: 3 * 24 * 60, enabled: true },
    { id: uid('rem'), preset: '1d', minutesBefore: 24 * 60, enabled: true },
    { id: uid('rem'), preset: '2h', minutesBefore: 120, enabled: true },
  ];
}

export function createCleanWeeklySplits(): WorkoutSplitDay[] {
  return [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
    id: uid('spl'),
    dayOfWeek: dow,
    name: 'Open Day',
    nameAr: 'يوم مفتوح',
    isRest: true,
    focus: '',
    exercises: [],
  }));
}

export function createSampleGymSplits(): WorkoutSplitDay[] {
  return [
    {
      id: uid('spl'),
      dayOfWeek: 6,
      name: 'Push Day',
      nameAr: 'دفع (صدر / كتف / تراي)',
      isRest: false,
      focus: 'Chest · Shoulders · Triceps',
      exercises: [
        { id: uid('ex'), name: 'Incline Dumbbell Press', targetSets: 4, targetReps: '8-10' },
        { id: uid('ex'), name: 'Overhead Press', targetSets: 3, targetReps: '8-10' },
        { id: uid('ex'), name: 'Lateral Raises', targetSets: 4, targetReps: '12-15' },
        { id: uid('ex'), name: 'Cable Tricep Pushdown', targetSets: 3, targetReps: '10-12' },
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
        { id: uid('ex'), name: 'Lat Pulldown', targetSets: 4, targetReps: '8-12' },
        { id: uid('ex'), name: 'Seated Cable Row', targetSets: 3, targetReps: '10-12' },
        { id: uid('ex'), name: 'Face Pulls', targetSets: 3, targetReps: '15' },
        { id: uid('ex'), name: 'Hammer Curls', targetSets: 3, targetReps: '10-12' },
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
        { id: uid('ex'), name: 'Squat / Leg Press', targetSets: 4, targetReps: '8-10' },
        { id: uid('ex'), name: 'Romanian Deadlift', targetSets: 3, targetReps: '10' },
        { id: uid('ex'), name: 'Calf Raises', targetSets: 4, targetReps: '15' },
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
        { id: uid('ex'), name: 'Bench Press', targetSets: 3, targetReps: '6-8' },
        { id: uid('ex'), name: 'Pull-Ups / Assisted', targetSets: 3, targetReps: '8-10' },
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
  ];
}

/**
 * Creates a 100% CLEAN new user profile with ZERO pre-populated tasks, habits,
 * supplements, workouts, or fabricated personal data (Phase 2 Bug #7).
 */
export function createDefaultVault(
  name = '',
  cityInfo?: {
    city: string;
    country: string;
    lat: number;
    lon: number;
    method: number;
  }
): VaultData {
  const city = cityInfo ?? { city: 'Cairo', country: 'Egypt', lat: 30.0444, lon: 31.2357, method: 5 };

  return {
    schemaVersion: 2,
    isDemo: false,
    profile: {
      name: name.trim(),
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
      themeMode: 'dark',
      wallpaperPreset: 'auto',
      language: 'en',
      animationLevel: 'subtle',
      showHijriDate: true,
      hijriOffsetDays: 0,
      conflictReminders: true,
      keepRunningInTray: true,
      launchAtStartup: false,
      autoLockMinutes: 30,
      accentColor: 'emerald',
      modules: {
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
      },
      customOccasions: [],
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
        quietHoursEnabled: true,
        quietStart: '23:00',
        quietEnd: '06:00',
        soundPreset: 'gentle',
        browserPushEnabled: false,
        categories: {
          exam: true,
          lecture: true,
          study: true,
          assignment: true,
          prayer: true,
          quran: true,
          azkar: true,
          gym: true,
          football: true,
          task: true,
        },
        dhikr: {
          enabled: false,
          intervalMinutes: 120,
          includeQuranVerses: true,
          includeAzkar: true,
        },
      },
      football: {
        enabledLeagues: [
          'eng.1',
          'esp.1',
          'uefa.champions',
          'uefa.europa',
          'egy.1',
          'caf.champions',
          'caf.confed',
        ],
        favoriteTeams: [
          'Al Ahly',
          'Zamalek',
          'Pyramids',
          'Liverpool',
          'Real Madrid',
          'Barcelona',
          'Manchester City',
          'Arsenal',
        ],
        bigMatchesOnlyOnHome: true,
        matchReminders: [],
      },
      waterGoalMl: 3000,
      waterCupMl: 250,
      waterUnit: 'ml',
      sleepGoalHours: 7.5,
    },
    tasks: [],
    habits: [],
    waterLogs: {},
    sleepLogs: {},
    prayerLogs: {},
    supplements: [],
    workoutSplits: createCleanWeeklySplits(),
    workoutSessions: [],
    courses: [],
    exams: [],
    assignments: [],
    studySessions: [],
    academicDocs: [],
    quran: {
      currentPage: 1,
      dailyPageGoal: 4,
      khatmahCount: 0,
      wirdLogs: {},
      hifzItems: [],
      bookmarks: [],
      lastReadSurah: 1,
      lastReadAyah: 1,
    },
    azkarLogs: {},
    tasbeehTotal: 0,
    notificationHistory: [],
    pomodoroLogs: {},
    notes: [],
    journal: {},
    timeBlocks: [],
    calendarEvents: [],
    customTrackers: [],
    updatedAt: Date.now(),
  };
}

/**
 * Isolated Demo Workspace (NEVER mixed with real user profiles).
 */
export function createDemoVault(
  cityInfo?: {
    city: string;
    country: string;
    lat: number;
    lon: number;
    method: number;
  }
): VaultData {
  const base = createDefaultVault('Demo Workspace', cityInfo);
  const today = todayKey();
  const nextWeek = offsetDateKey(6);
  const courseId = uid('crs');

  return {
    ...base,
    isDemo: true,
    tasks: [
      {
        id: uid('tsk'),
        title: 'Review Algorithms lecture slides (Chapters 4–5)',
        completed: true,
        isTopThree: true,
        date: today,
        dueTime: '10:30',
        category: 'study',
        priority: 'high',
        createdAt: Date.now() - 3600_000,
      },
      {
        id: uid('tsk'),
        title: 'Complete Operating Systems lab assignment',
        completed: false,
        isTopThree: true,
        date: today,
        dueTime: '16:00',
        category: 'study',
        priority: 'high',
        createdAt: Date.now() - 1800_000,
      },
      {
        id: uid('tsk'),
        title: 'Evening 45-minute training session',
        completed: false,
        isTopThree: false,
        date: today,
        category: 'gym',
        priority: 'medium',
        createdAt: Date.now(),
      },
    ],
    habits: [
      { id: uid('hab'), title: 'Daily movement (45 min)', titleAr: 'حركة أو تمرين 45 دقيقة', color: 'mint', targetDaysPerWeek: 5, history: { [today]: true } },
      { id: uid('hab'), title: 'Focused study block', titleAr: 'جلسة مذاكرة مركزة', color: 'sky', targetDaysPerWeek: 6, history: {} },
      { id: uid('hab'), title: 'Daily Quran Wird', titleAr: 'ورد القرآن اليومي', color: 'amber', targetDaysPerWeek: 7, history: { [today]: true } },
    ],
    waterLogs: { [today]: 1500 },
    sleepLogs: { [today]: { hours: 7.5, quality: 4, bedtime: '23:30', wakeTime: '07:00' } },
    workoutSplits: createSampleGymSplits(),
    courses: [
      {
        id: courseId,
        code: 'CS301',
        title: 'Algorithms & Data Structures',
        instructor: 'Dr. Hisham',
        room: 'Hall B2',
        credits: 3,
        color: '#7c3aed',
        attended: 10,
        totalClasses: 11,
        slots: [
          { id: uid('slt'), dayOfWeek: new Date().getDay(), start: '11:00', end: '12:30', type: 'lecture', room: 'Hall B2' },
        ],
        assignments: [],
      },
    ],
    exams: [
      {
        id: uid('exm'),
        courseId,
        title: 'Algorithms & Data Structures Final',
        type: 'final',
        date: nextWeek,
        startTime: '09:00',
        endTime: '12:00',
        room: 'Main Auditorium',
        seat: 'A-14',
        topics: [
          { id: uid('top'), text: 'Dynamic Programming', done: true },
          { id: uid('top'), text: 'Graph Shortest Paths', done: false },
        ],
        completed: false,
        studyMinutes: 90,
        confidence: 2,
        reminders: createDefaultExamReminders(),
      },
    ],
    calendarEvents: [
      {
        id: uid('evt'),
        date: today,
        allDay: true,
        title: 'University Registration Window',
        category: 'study',
        color: '#10b981',
      },
    ],
    notes: [
      {
        id: uid('note'),
        title: 'Demo Mode Workspace',
        content: 'You are viewing sample demo data isolated from your personal profiles. Switch back or create your own clean profile anytime from the profile menu.',
        color: 'mint',
        pinned: true,
        tags: ['demo'],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
  };
}
