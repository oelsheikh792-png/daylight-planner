import type { PrayerName, VaultData } from './types';
import { DEFAULT_MODULES } from './themes';

export interface ScoreComponentDetail {
  id: 'tasks' | 'habits' | 'prayers' | 'water' | 'sleep' | 'quran' | 'gym' | 'supplements';
  labelEn: string;
  labelAr: string;
  percent: number; // 0..100
  detailEn: string;
  detailAr: string;
}

export interface DailyScoreBreakdown {
  totalPercent: number; // 0..100
  hasRecordedActivity: boolean;
  components: ScoreComponentDetail[];
}

const FARD_PRAYERS: PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

/**
 * Single authoritative Daily Score calculation used across TodayView and AnalyticsView.
 * - Strictly computed from actual recorded user data on `dateKey`.
 * - Never fabricates progress or double-counts items.
 * - Only includes categories that the user has actively configured or logged for that day
 *   (e.g., an empty new profile with 0 tasks, 0 habits, and 0 logs starts cleanly at 0%).
 */
export function computeDailyScore(vault: VaultData, dateKey: string): DailyScoreBreakdown {
  const modules = { ...DEFAULT_MODULES, ...(vault.settings.modules ?? {}) };
  const dateObj = new Date(`${dateKey}T00:00:00`);
  const dow = Number.isNaN(dateObj.getTime()) ? new Date().getDay() : dateObj.getDay();

  const components: ScoreComponentDetail[] = [];

  // 1. Tasks scheduled for dateKey
  const dayTasks = vault.tasks.filter((t) => t.date === dateKey);
  if (dayTasks.length > 0) {
    const done = dayTasks.filter((t) => t.completed).length;
    const pct = Math.round((done / dayTasks.length) * 100);
    components.push({
      id: 'tasks',
      labelEn: 'Tasks',
      labelAr: 'المهام',
      percent: pct,
      detailEn: `${done} of ${dayTasks.length} tasks completed`,
      detailAr: `${done} من ${dayTasks.length} مهام مكتملة`,
    });
  }

  // 2. Habits (only if user created at least 1 habit)
  if (vault.habits.length > 0) {
    const done = vault.habits.filter((h) => Boolean(h.history[dateKey])).length;
    const pct = Math.round((done / vault.habits.length) * 100);
    components.push({
      id: 'habits',
      labelEn: 'Habits',
      labelAr: 'العادات',
      percent: pct,
      detailEn: `${done} of ${vault.habits.length} habits checked`,
      detailAr: `${done} من ${vault.habits.length} عادات مكتملة`,
    });
  }

  // 3. Prayers (when prayers module enabled AND at least 1 prayer logged or it's today with active module)
  const prayerLog = vault.prayerLogs[dateKey] ?? {};
  const prayersDone = FARD_PRAYERS.filter((p) => Boolean(prayerLog[p])).length;
  if (modules.prayers && prayersDone > 0) {
    const pct = Math.round((prayersDone / 5) * 100);
    components.push({
      id: 'prayers',
      labelEn: 'Prayers',
      labelAr: 'الصلوات',
      percent: pct,
      detailEn: `${prayersDone} of 5 daily prayers logged`,
      detailAr: `${prayersDone} من 5 صلوات مسجلة`,
    });
  }

  // 4. Water intake (when hydration module enabled AND water logged > 0, or tasks/habits exist)
  const waterMl = Math.max(0, vault.waterLogs[dateKey] ?? 0);
  const waterGoal = Math.max(250, vault.settings.waterGoalMl || 3000);
  if (modules.hydrationSleep && waterMl > 0) {
    const pct = Math.min(100, Math.round((waterMl / waterGoal) * 100));
    components.push({
      id: 'water',
      labelEn: 'Hydration',
      labelAr: 'الماء',
      percent: pct,
      detailEn: `${waterMl} / ${waterGoal} ml`,
      detailAr: `${waterMl} / ${waterGoal} مل`,
    });
  }

  // 5. Sleep (when logged for dateKey)
  const sleep = vault.sleepLogs[dateKey];
  const sleepGoal = Math.max(4, vault.settings.sleepGoalHours || 7.5);
  if (modules.hydrationSleep && sleep && sleep.hours > 0) {
    const pct = Math.min(100, Math.round((sleep.hours / sleepGoal) * 100));
    components.push({
      id: 'sleep',
      labelEn: 'Sleep',
      labelAr: 'النوم',
      percent: pct,
      detailEn: `${sleep.hours}h / ${sleepGoal}h goal`,
      detailAr: `${sleep.hours}س / ${sleepGoal}س`,
    });
  }

  // 6. Quran Wird (when pages logged > 0)
  const quranPages = Math.max(0, vault.quran.wirdLogs[dateKey] ?? 0);
  const quranGoal = Math.max(1, vault.quran.dailyPageGoal || 4);
  if (modules.quran && quranPages > 0) {
    const pct = Math.min(100, Math.round((quranPages / quranGoal) * 100));
    components.push({
      id: 'quran',
      labelEn: 'Quran Wird',
      labelAr: 'ورد القرآن',
      percent: pct,
      detailEn: `${quranPages} / ${quranGoal} pages`,
      detailAr: `${quranPages} / ${quranGoal} صفحات`,
    });
  }

  // 7. Supplements (only if active supplements exist for this weekday)
  const daySups = vault.supplements.filter((s) => s.active && s.days.includes(dow));
  if (modules.supplements && daySups.length > 0) {
    const taken = daySups.filter((s) => Boolean(s.logs[dateKey])).length;
    const pct = Math.round((taken / daySups.length) * 100);
    components.push({
      id: 'supplements',
      labelEn: 'Supplements',
      labelAr: 'المكملات',
      percent: pct,
      detailEn: `${taken} of ${daySups.length} taken`,
      detailAr: `${taken} من ${daySups.length} تم تناولها`,
    });
  }

  // 8. Gym Workout (only when non-rest split has exercises OR a workout session was completed on dateKey)
  const split = vault.workoutSplits.find((s) => s.dayOfWeek === dow);
  const workoutDone = vault.workoutSessions.some((s) => s.date === dateKey && s.completed);
  if (modules.gym && (workoutDone || (split && !split.isRest && split.exercises.length > 0))) {
    components.push({
      id: 'gym',
      labelEn: 'Workout',
      labelAr: 'التمرين',
      percent: workoutDone ? 100 : 0,
      detailEn: workoutDone ? 'Session completed' : `${split?.name ?? 'Workout'} pending`,
      detailAr: workoutDone ? 'تم إكمال التمرين' : 'في انتظار التمرين',
    });
  }

  const hasRecordedActivity =
    dayTasks.some((t) => t.completed) ||
    vault.habits.some((h) => Boolean(h.history[dateKey])) ||
    prayersDone > 0 ||
    waterMl > 0 ||
    Boolean(sleep && sleep.hours > 0) ||
    quranPages > 0 ||
    daySups.some((s) => Boolean(s.logs[dateKey])) ||
    workoutDone;

  if (components.length === 0) {
    return { totalPercent: 0, hasRecordedActivity: false, components: [] };
  }

  const totalPercent = Math.round(
    components.reduce((sum, c) => sum + c.percent, 0) / components.length
  );

  return {
    totalPercent,
    hasRecordedActivity,
    components,
  };
}
