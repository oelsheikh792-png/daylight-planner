export type Language = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';
export type WallpaperPreset =
  | 'auto'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'ramadan'
  | 'eid-fitr'
  | 'eid-adha'
  | 'eid'
  | 'christmas';
export type ResolvedSeason =
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'ramadan'
  | 'eid-fitr'
  | 'eid-adha'
  | 'eid'
  | 'christmas';
export type AnimationLevel = 'full' | 'subtle' | 'off';
export type WaterUnit = 'ml' | 'L' | 'cups' | 'oz';

export type NavTab =
  | 'today'
  | 'analytics'
  | 'week'
  | 'exams'
  | 'courses'
  | 'health'
  | 'quran'
  | 'football'
  | 'notes'
  | 'settings';

export type PrayerName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerTimesData {
  date: string; // YYYY-MM-DD
  timings: Record<PrayerName | 'Sunrise', string>; // HH:MM (24h)
  hijri: {
    day: number;
    monthNumber: number;
    monthEn: string;
    monthAr: string;
    year: number;
    formattedEn: string;
    formattedAr: string;
  };
  source: 'aladhan' | 'offline-calc';
  updatedAt: number;
}

export interface WeatherData {
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  weatherCode: number;
  isDay: boolean;
  highC: number;
  lowC: number;
  hourly: { time: string; tempC: number; weatherCode: number }[];
  daily: { date: string; highC: number; lowC: number; weatherCode: number }[];
  updatedAt: number;
  source: 'open-meteo' | 'cached';
}

export interface FootballMatchStat {
  label: string;
  home: string;
  away: string;
}

export interface FootballMatch {
  id: string;
  leagueSlug: string;
  leagueName: string;
  leagueNameAr?: string;
  homeTeam: string;
  awayTeam: string;
  homeShort: string;
  awayShort: string;
  homeScore: string | null;
  awayScore: string | null;
  homeLogo?: string;
  awayLogo?: string;
  kickoffIso: string;
  status: 'scheduled' | 'live' | 'finished' | 'postponed';
  statusText: string;
  venue?: string;
  referee?: string;
  broadcastChannels?: string[];
  commentator?: string;
  stats?: FootballMatchStat[];
  provider?: 'espn' | 'thesportsdb';
  isBigMatch: boolean;
}

export interface FootballResponse {
  date: string; // YYYY-MM-DD
  matches: FootballMatch[];
  updatedAt: number;
  source: 'espn' | 'cached' | 'offline';
  errors: string[];
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  isTopThree: boolean;
  date: string; // YYYY-MM-DD or '' for inbox ("the list")
  dueTime?: string; // Optional HH:MM (24h)
  category: 'general' | 'study' | 'gym' | 'health' | 'quran' | 'personal';
  priority: 'low' | 'medium' | 'high';
  createdAt: number;
}

export interface HabitItem {
  id: string;
  title: string;
  titleAr?: string;
  color: 'coral' | 'amber' | 'mint' | 'sky' | 'lavender' | 'slate';
  targetDaysPerWeek: number;
  history: Record<string, boolean>; // YYYY-MM-DD -> done
  createdAt?: number;
}

export interface SleepEntry {
  hours: number;
  quality: 1 | 2 | 3 | 4 | 5;
  bedtime?: string; // HH:MM (24h)
  wakeTime?: string; // HH:MM (24h)
  note?: string;
}

export type SupplementKind = 'vitamin' | 'supplement' | 'medication';
export type SupplementSlot =
  | 'morning'
  | 'preworkout'
  | 'postworkout'
  | 'afternoon'
  | 'evening'
  | 'bedtime';

export interface SupplementItem {
  id: string;
  name: string;
  kind: SupplementKind;
  dose: string;
  slot: SupplementSlot;
  time: string; // HH:MM
  days: number[]; // 0=Sun..6=Sat
  stock: number | null;
  lowStockThreshold: number;
  notes?: string;
  reminderEnabled: boolean;
  active: boolean;
  logs: Record<string, boolean>; // YYYY-MM-DD -> taken
}

export interface WorkoutExerciseTemplate {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string;
  lastWeightKg?: number;
}

export interface WorkoutSplitDay {
  id: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  name: string;
  nameAr?: string;
  isRest: boolean;
  focus: string;
  exercises: WorkoutExerciseTemplate[];
}

export interface WorkoutSetLog {
  reps: number;
  weightKg: number;
  done: boolean;
}

export interface WorkoutExerciseLog {
  exerciseId: string;
  name: string;
  sets: WorkoutSetLog[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  splitName: string;
  durationMin: number;
  exercises: WorkoutExerciseLog[];
  notes?: string;
  completed: boolean;
}

export interface CourseSlot {
  id: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  start: string; // HH:MM
  end: string; // HH:MM
  type: 'lecture' | 'lab' | 'tutorial' | 'section' | 'online';
  room?: string;
}

export interface CourseAssignment {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
}

export interface CourseItem {
  id: string;
  code: string;
  title: string;
  instructor: string;
  room: string;
  credits: number;
  color: string;
  attended: number;
  totalClasses: number;
  targetGrade?: string;
  currentScore?: string;
  slots: CourseSlot[];
  assignments: CourseAssignment[];
}

export type ExamType =
  | 'quiz'
  | 'midterm'
  | 'final'
  | 'practical'
  | 'oral'
  | 'project'
  | 'assignment';

export type ExamReminderPreset = '7d' | '3d' | '1d' | '2h' | 'custom';

export interface ExamReminderRule {
  id: string;
  preset: ExamReminderPreset;
  minutesBefore: number;
  enabled: boolean;
}

export interface ExamTopic {
  id: string;
  text: string;
  done: boolean;
}

export interface ExamItem {
  id: string;
  courseId: string;
  title: string;
  type: ExamType;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  room: string;
  seat?: string;
  instructor?: string;
  topics: ExamTopic[];
  completed: boolean;
  notes?: string;
  studyMinutes?: number;
  confidence?: 1 | 2 | 3;
  reminders?: ExamReminderRule[];
}

export interface AcademicAssignment {
  id: string;
  courseId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // Optional HH:MM
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in-progress' | 'done';
  location?: string;
  instructor?: string;
  notes?: string;
  docId?: string;
  createdAt: number;
}

export interface StudySessionPlan {
  id: string;
  subject: string;
  courseId?: string;
  examId?: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // Optional HH:MM
  durationMin: number;
  completed: boolean;
  notes?: string;
}

export type AcademicDocCategory =
  | 'exam-schedule'
  | 'lecture-schedule'
  | 'section-schedule'
  | 'announcement'
  | 'assignment'
  | 'notes';

export interface AcademicDocMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  category: AcademicDocCategory;
  courseId?: string;
  extractedText?: string;
  uploadedAt: number;
}

export type HifzStage = 'sabaq' | 'sabqi' | 'manzil';

export interface HifzItem {
  id: string;
  surahNumber: number; // 1..114
  fromAyah: number;
  toAyah: number;
  stage: HifzStage;
  repetitions: number;
  targetRepetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueDate: string; // YYYY-MM-DD
  lastReviewed?: string;
  confidence: 1 | 2 | 3; // 1=needs work, 2=good, 3=solid
  notes?: string;
}

export interface QuranBookmark {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  note?: string;
  createdAt: number;
}

export interface QuranState {
  currentPage: number; // 1..604
  dailyPageGoal: number;
  khatmahCount: number;
  wirdLogs: Record<string, number>; // YYYY-MM-DD -> pages read
  hifzItems: HifzItem[];
  bookmarks?: QuranBookmark[];
  lastReadSurah?: number;
  lastReadAyah?: number;
  lastReviewDate?: string;
}

export type NoteColor = 'butter' | 'blush' | 'mint' | 'sky' | 'lavender' | 'sand';

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  isQuickCapture?: boolean;
}

export interface TimeBlock {
  id: string;
  date: string; // YYYY-MM-DD
  startHour: number; // e.g., 9 or 9.5
  durationHours: number; // e.g., 1.5
  title: string;
  kind: 'focus' | 'study' | 'gym' | 'personal' | 'health' | 'exam' | 'match';
  color: string;
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  allDay?: boolean;
  startTime?: string;
  endTime?: string;
  title: string;
  category: 'personal' | 'study' | 'health' | 'occasion' | 'match' | 'other';
  color: string;
  notes?: string;
}

export interface UserProfile {
  name: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  prayerMethod: number; // AlAdhan method (5=Egypt, 4=UmmAlQura, 3=MWL, 2=ISNA)
  tempUnit: 'C' | 'F';
  timeFormat: '12h' | '24h';
  weekStartsOn: 0 | 1 | 6; // 0=Sun, 1=Mon, 6=Sat
}

export type NotificationCategory =
  | 'exam'
  | 'lecture'
  | 'study'
  | 'assignment'
  | 'prayer'
  | 'quran'
  | 'azkar'
  | 'gym'
  | 'football'
  | 'task';

export type NotificationSoundPreset = 'gentle' | 'bell' | 'chime' | 'mute';

export interface DhikrReminderPrefs {
  enabled: boolean;
  intervalMinutes: number; // 60, 120, 180, 240, or custom
  includeQuranVerses: boolean;
  includeAzkar: boolean;
}

export interface AppNotificationItem {
  id: string;
  dedupeKey: string;
  category: NotificationCategory;
  priority: 'high' | 'normal' | 'low';
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  dismissed: boolean;
  snoozedUntil?: number;
  actionTab?: NavTab;
}

export interface NotificationPrefs {
  prayers: boolean;
  supplements: boolean;
  water: boolean;
  waterIntervalMin: number;
  classes: boolean;
  exams: boolean;
  matches: boolean;
  gym: boolean;
  leadMinutes: number;
  // Unified Smart Notification Center prefs
  quietHoursEnabled?: boolean;
  quietStart?: string; // HH:MM
  quietEnd?: string; // HH:MM
  soundPreset?: NotificationSoundPreset;
  browserPushEnabled?: boolean;
  categories?: Partial<Record<NotificationCategory, boolean>>;
  dhikr?: DhikrReminderPrefs;
}

export interface FootballPrefs {
  enabledLeagues: string[];
  favoriteTeams: string[];
  bigMatchesOnlyOnHome: boolean;
  matchReminders?: string[]; // Match IDs subscribed for kickoff reminder
}

export interface CustomOccasion {
  id: string;
  name: string;
  greetingEn: string;
  greetingAr: string;
  dateMMDD: string; // MM-DD (e.g. "07-14")
  theme: ResolvedSeason;
}

export interface EnabledModules {
  analytics?: boolean;
  week: boolean;
  exams: boolean;
  courses: boolean;
  gym: boolean;
  hydrationSleep: boolean;
  supplements: boolean;
  prayers: boolean;
  quran: boolean;
  football: boolean;
  notes: boolean;
}

export interface LocalProfileMeta {
  id: string;
  name: string;
  avatarColor: string;
  city: string;
  createdAt: number;
  lastActiveAt: number;
  isDemo?: boolean;
  encrypted?: boolean;
}

export interface AppSettings {
  themeMode: ThemeMode;
  wallpaperPreset: WallpaperPreset;
  language: Language;
  animationLevel: AnimationLevel;
  showHijriDate: boolean;
  hijriOffsetDays?: number; // -2..+2 configurable adjustment
  conflictReminders?: boolean;
  keepRunningInTray: boolean;
  launchAtStartup: boolean;
  autoLockMinutes: number; // 0 = never
  accentColor: 'emerald' | 'wine' | 'ocean' | 'ember' | 'sage' | 'amber' | 'iris';
  modules?: EnabledModules;
  customOccasions?: CustomOccasion[];
  notifications: NotificationPrefs;
  football: FootballPrefs;
  waterGoalMl: number;
  waterCupMl: number;
  waterUnit?: WaterUnit;
  sleepGoalHours: number;
}

export interface VaultData {
  schemaVersion: number;
  isDemo?: boolean;
  profile: UserProfile;
  settings: AppSettings;
  tasks: TaskItem[];
  habits: HabitItem[];
  waterLogs: Record<string, number>;
  sleepLogs: Record<string, SleepEntry>;
  prayerLogs: Record<string, Partial<Record<PrayerName, boolean>>>;
  supplements: SupplementItem[];
  workoutSplits: WorkoutSplitDay[];
  workoutSessions: WorkoutSession[];
  courses: CourseItem[];
  exams: ExamItem[];
  assignments?: AcademicAssignment[];
  studySessions?: StudySessionPlan[];
  academicDocs?: AcademicDocMeta[];
  quran: QuranState;
  azkarLogs?: Record<string, Record<string, number>>; // YYYY-MM-DD -> { [zikrId]: count }
  tasbeehTotal?: number;
  notificationHistory?: AppNotificationItem[];
  pomodoroLogs?: Record<string, number>; // YYYY-MM-DD -> focus minutes completed
  notes: NoteItem[];
  journal: Record<string, string>;
  timeBlocks: TimeBlock[];
  calendarEvents: CalendarEvent[];
  customTrackers: {
    id: string;
    label: string;
    unit: string;
    dailyTarget: number;
    logs: Record<string, number>;
  }[];
  updatedAt: number;
}

export interface AuthStatus {
  initialized: boolean;
  unlocked: boolean;
  hasPin: boolean;
  lockedUntil: number | null;
  failedAttempts: number;
  autoLockMinutes: number;
}

export interface SnapshotMeta {
  id: string;
  label: string;
  reason: 'manual' | 'auto-daily' | 'pre-restore' | 'pre-import' | 'setup';
  createdAt: number;
  sizeBytes: number;
  checksum: string;
  counts: {
    tasks: number;
    habits: number;
    courses: number;
    exams: number;
    notes: number;
    supplements: number;
    workouts: number;
    hifzItems: number;
  };
}

export interface SurahMeta {
  number: number;
  nameAr: string;
  nameEn: string;
  translationEn: string;
  ayahs: number;
  revelationType: 'Meccan' | 'Medinan';
  startPage: number;
  juz: number;
}

export interface SurahReaderData {
  surahNumber: number;
  nameAr: string;
  nameEn: string;
  ayahs: { numberInSurah: number; arabic: string; english: string; juz?: number; hizbQuarter?: number; page?: number }[];
  source: 'alquran-cloud' | 'cached' | 'offline-verified';
}
