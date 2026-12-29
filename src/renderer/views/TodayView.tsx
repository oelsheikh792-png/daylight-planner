import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  CloudRain,
  CloudSnow,
  Flame,
  GraduationCap,
  Moon,
  Pill,
  Plus,
  Send,
  Sun,
  Trophy,
  BookOpen,
  Dumbbell,
  PenLine,
  Wind,
  Droplet,
  ArrowRight,
  StickyNote,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  Cell,
} from 'recharts';
import type {
  FootballResponse,
  NavTab,
  PrayerName,
  PrayerTimesData,
  VaultData,
  WeatherData,
} from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, MONTH_NAMES_AR, MONTH_NAMES_EN, getT } from '@shared/i18n';
import { offsetDateKey, todayKey, uid } from '@shared/defaults';
import { getSurah } from '@shared/surahs';
import { ProgressRing } from '../components/ProgressRing';
import { WaterWidget } from '../components/WaterWidget';
import { PrayerStrip } from '../components/PrayerStrip';
import { formatTemp, weatherLabel } from '../utils/weather';

interface TodayViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
  weather: WeatherData | null;
  prayers: PrayerTimesData | null;
  football: FootballResponse | null;
  onRefreshLive: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenQuickNote: () => void;
}

function getGreetingKey(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

function computeStreak(history: Record<string, boolean>, today: string): number {
  let count = 0;
  for (let i = 0; i < 365; i++) {
    const key = offsetDateKey(-i);
    if (history[key]) count++;
    else if (i === 0 && !history[today]) continue; // allow today to still be unchecked
    else break;
  }
  return count;
}

function WeatherGlyph({ code, isDay }: { code: number; isDay: boolean }) {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return <CloudRain className="w-8 h-8 text-sky-500" />;
  }
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
    return <CloudSnow className="w-8 h-8 text-indigo-300" />;
  }
  if (code >= 3) return <Cloud className="w-8 h-8 text-slate-400" />;
  return isDay ? <Sun className="w-8 h-8 text-amber-500" /> : <Moon className="w-8 h-8 text-indigo-300" />;
}

export const TodayView: React.FC<TodayViewProps> = ({
  vault,
  onUpdate,
  weather,
  prayers,
  football,
  onRefreshLive,
  onNavigate,
  onOpenQuickNote,
}) => {
  const lang = vault.settings.language;
  const t = getT(lang);
  const isAr = lang === 'ar';
  const now = new Date();
  const today = todayKey(now);
  const dow = now.getDay();

  const [brainDump, setBrainDump] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const waterMl = vault.waterLogs[today] ?? 0;
  const sleepEntry = vault.sleepLogs[today];
  const prayerLogToday = vault.prayerLogs[today] ?? {};

  const todaysTasks = vault.tasks.filter((tk) => tk.date === today);
  const topThree = todaysTasks.filter((tk) => tk.isTopThree);
  const otherTasks = todaysTasks.filter((tk) => !tk.isTopThree);

  const todaysSupplements = vault.supplements.filter(
    (s) => s.active && s.days.includes(dow)
  );
  const todaySplit = vault.workoutSplits.find((s) => s.dayOfWeek === dow);
  const todayWorkoutDone = vault.workoutSessions.some(
    (s) => s.date === today && s.completed
  );

  const todaysClasses = useMemo(() => {
    const list: { courseCode: string; title: string; start: string; end: string; room: string; color: string }[] = [];
    for (const c of vault.courses) {
      for (const s of c.slots) {
        if (s.dayOfWeek === dow) {
          list.push({
            courseCode: c.code,
            title: c.title,
            start: s.start,
            end: s.end,
            room: s.room || c.room,
            color: c.color,
          });
        }
      }
    }
    return list.sort((a, b) => a.start.localeCompare(b.start));
  }, [vault.courses, dow]);

  const nextExam = useMemo(() => {
    return [...vault.exams]
      .filter((e) => !e.completed && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  }, [vault.exams, today]);

  const daysToNextExam = nextExam
    ? Math.max(0, Math.ceil((new Date(`${nextExam.date}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000))
    : null;

  const quranPagesToday = vault.quran.wirdLogs[today] ?? 0;
  const activeSabaq = vault.quran.hifzItems.find((h) => h.stage === 'sabaq');
  const hifzDueCount = vault.quran.hifzItems.filter((h) => h.dueDate <= today).length;

  // Dynamic daily completion score (like Reels 1 & 3 ring!)
  const dailyScore = useMemo(() => {
    const parts: number[] = [];
    // Habits
    if (vault.habits.length > 0) {
      const done = vault.habits.filter((h) => h.history[today]).length;
      parts.push(done / vault.habits.length);
    }
    // Tasks
    if (todaysTasks.length > 0) {
      parts.push(todaysTasks.filter((tk) => tk.completed).length / todaysTasks.length);
    }
    // Water
    parts.push(Math.min(1, waterMl / Math.max(1, vault.settings.waterGoalMl)));
    // Prayers
    const pDone = (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as PrayerName[]).filter(
      (p) => prayerLogToday[p]
    ).length;
    parts.push(pDone / 5);
    // Supplements
    if (todaysSupplements.length > 0) {
      parts.push(todaysSupplements.filter((s) => s.logs[today]).length / todaysSupplements.length);
    }
    // Quran Wird
    parts.push(Math.min(1, quranPagesToday / Math.max(1, vault.quran.dailyPageGoal)));
    // Gym (only counted on non-rest days)
    if (todaySplit && !todaySplit.isRest) {
      parts.push(todayWorkoutDone ? 1 : 0);
    }
    if (parts.length === 0) return 0;
    return (parts.reduce((a, b) => a + b, 0) / parts.length) * 100;
  }, [vault.habits, todaysTasks, waterMl, vault.settings.waterGoalMl, prayerLogToday, todaysSupplements, quranPagesToday, vault.quran.dailyPageGoal, todaySplit, todayWorkoutDone, today]);

  // 7-day sleep chart data
  const sleepChart = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const key = offsetDateKey(i - 6);
      const d = new Date(`${key}T00:00:00`);
      const lbl = isAr ? DAY_NAMES_AR[d.getDay()].slice(0, 3) : DAY_NAMES_EN[d.getDay()].slice(0, 2);
      return { key, lbl, hours: vault.sleepLogs[key]?.hours ?? 0, isToday: i === 6 };
    });
  }, [vault.sleepLogs, isAr]);

  const homeMatches = useMemo(() => {
    const all = football?.matches ?? [];
    const filtered = vault.settings.football.bigMatchesOnlyOnHome
      ? all.filter((m) => m.isBigMatch)
      : all;
    return (filtered.length > 0 ? filtered : all).slice(0, 4);
  }, [football, vault.settings.football.bigMatchesOnlyOnHome]);

  const handleRouteBrainDump = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = brainDump.trim();
    if (!txt) return;
    const lower = txt.toLowerCase();
    onUpdate((prev) => {
      if (lower.includes('note') || lower.includes('ملاحظة') || lower.includes('idea')) {
        return {
          ...prev,
          notes: [
            {
              id: uid('note'),
              title: txt.slice(0, 36),
              content: txt,
              color: 'butter',
              pinned: false,
              tags: ['quick'],
              createdAt: Date.now(),
              updatedAt: Date.now(),
              isQuickCapture: true,
            },
            ...prev.notes,
          ],
        };
      }
      const category =
        lower.includes('gym') || lower.includes('workout') || lower.includes('تمرين') ? 'gym' :
        lower.includes('exam') || lower.includes('study') || lower.includes('lecture') || lower.includes('مذاكرة') ? 'study' :
        lower.includes('quran') || lower.includes('hifz') || lower.includes('قرآن') || lower.includes('حفظ') ? 'quran' :
        lower.includes('vitamin') || lower.includes('med') || lower.includes('دواء') ? 'health' :
        'general';
      return {
        ...prev,
        tasks: [
          ...prev.tasks,
          {
            id: uid('tsk'),
            title: txt,
            completed: false,
            isTopThree: prev.tasks.filter((tk) => tk.date === today && tk.isTopThree).length < 3,
            date: today,
            category,
            priority: 'medium',
            createdAt: Date.now(),
          },
        ],
      };
    });
    setBrainDump('');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = newTaskTitle.trim();
    if (!txt) return;
    onUpdate((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: uid('tsk'),
          title: txt,
          completed: false,
          isTopThree: false,
          date: today,
          category: 'general',
          priority: 'medium',
          createdAt: Date.now(),
        },
      ],
    }));
    setNewTaskTitle('');
  };

  const dayName = isAr ? DAY_NAMES_AR[dow] : DAY_NAMES_EN[dow];
  const monthName = isAr ? MONTH_NAMES_AR[now.getMonth()] : MONTH_NAMES_EN[now.getMonth()];
  const greetWord = t.greeting[getGreetingKey(now.getHours())];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      {/* Hero Banner: Editorial Greeting + Date + Weather + Daily Score Ring */}
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)] tabular">
              {dayName}, {monthName} {now.getDate()}, {now.getFullYear()}
            </span>
            {vault.settings.showHijriDate && prayers?.hijri && (
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                {isAr ? prayers.hijri.formattedAr : prayers.hijri.formattedEn}
              </span>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
            {greetWord}, {vault.profile.name}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5" style={{ color: 'var(--ink-secondary)' }}>
            <button
              onClick={onRefreshLive}
              className="inline-flex items-center gap-1 hover:underline"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{vault.profile.city}</span>
            </button>
            <button
              onClick={onOpenQuickNote}
              className="inline-flex items-center gap-1 font-semibold hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>{t.common.quickNote} (Ctrl+Alt+N)</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-5 flex-wrap">
          {/* Weather Pill */}
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)]">
            {weather ? (
              <>
                <WeatherGlyph code={weather.weatherCode} isDay={weather.isDay} />
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="tabular font-bold text-2xl leading-none">
                      {formatTemp(weather.tempC, vault.profile.tempUnit)}
                    </span>
                    <span className="tabular text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      H {formatTemp(weather.highC, vault.profile.tempUnit)} · L {formatTemp(weather.lowC, vault.profile.tempUnit)}
                    </span>
                  </div>
                  <div className="text-xs font-medium mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {weatherLabel(weather.weatherCode, lang)}
                  </div>
                  <div className="flex items-center gap-2.5 text-[10px] mt-0.5 tabular" style={{ color: 'var(--ink-muted)' }}>
                    <span className="inline-flex items-center gap-0.5"><Droplet className="w-2.5 h-2.5" />{weather.humidity}%</span>
                    <span className="inline-flex items-center gap-0.5"><Wind className="w-2.5 h-2.5" />{weather.windKmh} km/h</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {t.common.offline}
              </div>
            )}
          </div>

          <ProgressRing
            percent={dailyScore}
            size={88}
            strokeWidth={8}
            label={t.today.dailyScore}
          />
        </div>
      </div>

      {/* Slim Prayer Strip */}
      <PrayerStrip
        prayers={prayers}
        logs={prayerLogToday}
        language={lang}
        timeFormat={vault.profile.timeFormat}
        onToggle={(name) =>
          onUpdate((prev) => ({
            ...prev,
            prayerLogs: {
              ...prev.prayerLogs,
              [today]: {
                ...prev.prayerLogs[today],
                [name]: !prev.prayerLogs[today]?.[name],
              },
            },
          }))
        }
      />

      {/* Clear Your Head Quick Capture (Reels 1 & 3) */}
      <form onSubmit={handleRouteBrainDump} className="glass-card p-3 flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2.5 ps-2">
          <PenLine className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            type="text"
            className="w-full bg-transparent outline-none text-sm placeholder:text-[var(--ink-muted)]"
            placeholder={t.today.clearHeadPlaceholder}
            value={brainDump}
            onChange={(e) => setBrainDump(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow-sm hover:opacity-95 active:scale-95 transition shrink-0"
          style={{ background: 'var(--accent)' }}
        >
          <span>{t.today.routeIt}</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Column 1: Today's Plan + Courses/Exams */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                {t.today.planTitle}
              </h2>
              <span className="tabular text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                {todaysTasks.filter((tk) => tk.completed).length}/{todaysTasks.length}
              </span>
            </div>

            {topThree.length > 0 && (
              <div className="mb-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: 'var(--accent)' }}>
                  {t.today.topThree}
                </div>
                <div className="space-y-1.5">
                  {topThree.map((tk) => (
                    <button
                      key={tk.id}
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          tasks: prev.tasks.map((x) =>
                            x.id === tk.id ? { ...x, completed: !x.completed } : x
                          ),
                        }))
                      }
                      className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-start transition"
                    >
                      <span
                        className={`w-4.5 h-4.5 rounded-full shrink-0 border flex items-center justify-center transition ${
                          tk.completed ? 'border-transparent text-white' : 'border-slate-400/50'
                        }`}
                        style={tk.completed ? { background: 'var(--accent)' } : undefined}
                      >
                        {tk.completed && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className={`text-sm font-medium ${tk.completed ? 'line-through opacity-55' : ''}`}>
                        {tk.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {otherTasks.length > 0 && (
              <div className="space-y-1 mb-3">
                {otherTasks.map((tk) => (
                  <button
                    key={tk.id}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        tasks: prev.tasks.map((x) =>
                          x.id === tk.id ? { ...x, completed: !x.completed } : x
                        ),
                      }))
                    }
                    className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-subtle)] text-start transition"
                  >
                    <span
                      className={`w-4 h-4 rounded-full shrink-0 border flex items-center justify-center ${
                        tk.completed ? 'border-transparent bg-emerald-500 text-white' : 'border-slate-400/50'
                      }`}
                    >
                      {tk.completed && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                    </span>
                    <span className={`text-xs ${tk.completed ? 'line-through opacity-55' : ''}`}>
                      {tk.title}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleAddTask} className="flex items-center gap-2 mt-2">
              <input
                type="text"
                className="glass-input flex-1 px-3 py-1.5 text-xs"
                placeholder={t.today.addTask}
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
              />
              <button
                type="submit"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Courses & Next Exam */}
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                <span>{t.today.coursesTitle}</span>
              </div>
              <button
                onClick={() => onNavigate('courses')}
                className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {t.today.viewAll}
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {nextExam ? (
              <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/25 mb-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                    {t.today.nextExam}
                  </div>
                  <div className="text-sm font-semibold">{nextExam.title}</div>
                  <div className="text-[11px] tabular" style={{ color: 'var(--ink-muted)' }}>
                    {nextExam.date} · {nextExam.startTime}
                  </div>
                </div>
                <div className="text-center shrink-0 px-2.5 py-1 rounded-xl bg-amber-500/20">
                  <div className="tabular text-lg font-bold leading-none text-amber-700 dark:text-amber-300">
                    {daysToNextExam}
                  </div>
                  <div className="text-[10px] text-amber-700 dark:text-amber-300">
                    {daysToNextExam === 1 ? t.common.day : t.common.days}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs mb-2.5" style={{ color: 'var(--ink-muted)' }}>
                {t.today.noUpcomingExams}
              </p>
            )}

            {todaysClasses.length > 0 ? (
              <div className="space-y-1.5">
                {todaysClasses.map((cls, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-subtle)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-6 rounded-full shrink-0" style={{ background: cls.color }} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{cls.courseCode} · {cls.title}</div>
                        <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>{cls.room}</div>
                      </div>
                    </div>
                    <span className="tabular text-[11px] font-semibold shrink-0">{cls.start}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {t.today.noClassesToday}
              </p>
            )}
          </div>
        </div>

        {/* Column 2: Water + Sleep + Habits (Signature Bento Widgets from Reels 1, 2 & 3) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
            <WaterWidget
              title={t.today.waterTitle}
              currentMl={waterMl}
              goalMl={vault.settings.waterGoalMl}
              cupMl={vault.settings.waterCupMl}
              compact
              onChange={(nextMl) =>
                onUpdate((prev) => ({
                  ...prev,
                  waterLogs: { ...prev.waterLogs, [today]: nextMl },
                }))
              }
            />

            {/* Sleep Chart Card */}
            <div className="glass-card p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  {t.today.sleepTitle}
                </span>
                <span className="tabular text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  {sleepEntry ? `${sleepEntry.hours}${t.common.hrs}` : `— / ${vault.settings.sleepGoalHours}h`}
                </span>
              </div>
              <div className="h-[74px] w-full my-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sleepChart}>
                    <XAxis dataKey="lbl" tick={{ fontSize: 9, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                      contentStyle={{ borderRadius: 10, fontSize: 11, border: 'none' }}
                    />
                    <Bar dataKey="hours" radius={[4, 4, 2, 2]}>
                      {sleepChart.map((entry) => (
                        <Cell
                          key={entry.key}
                          fill={entry.isToday ? '#f59e0b' : 'rgba(100,116,139,0.45)'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <button
                onClick={() => onNavigate('health')}
                className="text-[11px] font-semibold text-start hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {t.health.logSleep} →
              </button>
            </div>
          </div>

          {/* Pastel Habit Tiles (Reel 2 style + Reel 1 7-day dots!) */}
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                {t.today.habitsTitle}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5" />
                <span className="tabular">
                  {Math.max(0, ...vault.habits.map((h) => computeStreak(h.history, today)))} {t.common.days}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {vault.habits.map((h) => {
                const done = Boolean(h.history[today]);
                const streak = computeStreak(h.history, today);
                return (
                  <button
                    key={h.id}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        habits: prev.habits.map((x) =>
                          x.id === h.id
                            ? { ...x, history: { ...x.history, [today]: !x.history[today] } }
                            : x
                        ),
                      }))
                    }
                    className={`habit-${h.color} border rounded-2xl p-3 text-start transition active:scale-[0.98] hover:shadow-sm`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold leading-snug">
                        {isAr && h.titleAr ? h.titleAr : h.title}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full shrink-0 border flex items-center justify-center transition ${
                          done ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent' : 'border-slate-500/40 bg-white/40 dark:bg-black/20'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-2.5">
                      <div className="flex gap-1">
                        {Array.from({ length: 7 }, (_, i) => {
                          const key = offsetDateKey(i - 6);
                          return (
                            <span
                              key={key}
                              className={`w-1.5 h-1.5 rounded-full ${
                                h.history[key] ? 'bg-slate-800 dark:bg-white' : 'bg-slate-500/25'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <span className="tabular text-[10px] font-bold opacity-75">{streak}d</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Supplements, Vitamins & Medications */}
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <Pill className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t.today.supplementsTitle}</span>
              </div>
              <button
                onClick={() => onNavigate('health')}
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {t.today.viewAll}
              </button>
            </div>
            <div className="space-y-1.5">
              {todaysSupplements.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.common.noItems}</p>
              ) : (
                todaysSupplements.map((sup) => {
                  const taken = Boolean(sup.logs[today]);
                  const lowStock = sup.stock !== null && sup.stock <= sup.lowStockThreshold;
                  return (
                    <button
                      key={sup.id}
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          supplements: prev.supplements.map((x) => {
                            if (x.id !== sup.id) return x;
                            const nextTaken = !x.logs[today];
                            const nextStock =
                              x.stock === null ? null : Math.max(0, x.stock + (nextTaken ? -1 : 1));
                            return {
                              ...x,
                              stock: nextStock,
                              logs: { ...x.logs, [today]: nextTaken },
                            };
                          }),
                        }))
                      }
                      className={`w-full flex items-center justify-between p-2 rounded-xl border transition ${
                        taken
                          ? 'bg-emerald-500/12 border-emerald-500/30'
                          : 'bg-[var(--surface-subtle)] border-transparent hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4.5 h-4.5 rounded-full shrink-0 border flex items-center justify-center ${
                            taken ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-400/50'
                          }`}
                        >
                          {taken && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                        </span>
                        <div className="text-start min-w-0">
                          <div className={`text-xs font-semibold truncate ${taken ? 'line-through opacity-70' : ''}`}>
                            {sup.name}
                          </div>
                          <div className="text-[10px] flex items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
                            <span>{sup.dose}</span>
                            <span>·</span>
                            <span>{t.health[sup.slot]}</span>
                            {lowStock && (
                              <span className="text-rose-500 font-semibold">• {t.today.lowStock}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="tabular text-[11px] font-medium shrink-0" style={{ color: 'var(--ink-muted)' }}>
                        {sup.time}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Football + Gym + Quran + One Line a Day */}
        <div className="lg:col-span-4 space-y-4">
          {/* Today's Big Matches */}
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                <span>{t.today.matchesTitle}</span>
              </div>
              <button
                onClick={() => onNavigate('football')}
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {t.today.viewAll}
              </button>
            </div>
            {homeMatches.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {t.today.noMatchesToday}
              </p>
            ) : (
              <div className="space-y-2">
                {homeMatches.map((m) => {
                  const ko = m.kickoffIso
                    ? new Date(m.kickoffIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: vault.profile.timeFormat === '12h',
                      })
                    : '';
                  return (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-xl bg-[var(--surface-subtle)] border border-transparent hover:border-[var(--glass-border)] transition"
                    >
                      <div className="flex items-center justify-between text-[10px] mb-1" style={{ color: 'var(--ink-muted)' }}>
                        <span className="truncate font-semibold">{isAr && m.leagueNameAr ? m.leagueNameAr : m.leagueName}</span>
                        <span
                          className={`tabular font-bold px-1.5 py-0.5 rounded-full ${
                            m.status === 'live'
                              ? 'bg-rose-500/20 text-rose-500 animate-pulse'
                              : ''
                          }`}
                        >
                          {m.status === 'live' ? t.football.liveNow : m.status === 'finished' ? t.football.finished : ko}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="truncate flex-1">{m.homeTeam}</span>
                        <span className="tabular px-2 py-0.5 rounded-lg bg-white/50 dark:bg-white/10 text-[11px] shrink-0">
                          {m.homeScore !== null && m.awayScore !== null
                            ? `${m.homeScore} - ${m.awayScore}`
                            : 'vs'}
                        </span>
                        <span className="truncate flex-1 text-end">{m.awayTeam}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Gym & Quran side-by-side compact cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Gym Card */}
            <div className="glass-card p-4 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--ink-muted)' }}>
                <Dumbbell className="w-3.5 h-3.5 text-rose-500" />
                <span>{t.today.gymTitle}</span>
              </div>
              {todaySplit && !todaySplit.isRest ? (
                <>
                  <div className="text-base font-bold leading-snug">
                    {isAr && todaySplit.nameAr ? todaySplit.nameAr : todaySplit.name}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {todaySplit.focus}
                  </div>
                  <button
                    onClick={() => onNavigate('health')}
                    className={`mt-3 w-full py-1.5 rounded-xl text-xs font-semibold transition ${
                      todayWorkoutDone
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'text-white'
                    }`}
                    style={todayWorkoutDone ? undefined : { background: 'var(--accent)' }}
                  >
                    {todayWorkoutDone ? `✓ ${t.common.done}` : t.today.startWorkout}
                  </button>
                </>
              ) : (
                <div className="text-xs py-2" style={{ color: 'var(--ink-secondary)' }}>
                  {t.today.restDay}
                </div>
              )}
            </div>

            {/* Quran Quick Card */}
            <div className="glass-card p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t.today.quranTitle}</span>
                </div>
                {hifzDueCount > 0 && (
                  <span className="tabular text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/18 text-emerald-700 dark:text-emerald-300">
                    {hifzDueCount}
                  </span>
                )}
              </div>
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="tabular text-2xl font-bold leading-none">{quranPagesToday}</span>
                  <span className="tabular text-xs" style={{ color: 'var(--ink-muted)' }}>
                    / {vault.quran.dailyPageGoal} {t.quran.pages}
                  </span>
                </div>
                {activeSabaq && (
                  <div className="text-[11px] mt-1 truncate" style={{ color: 'var(--ink-secondary)' }}>
                    {isAr ? getSurah(activeSabaq.surahNumber).nameAr : getSurah(activeSabaq.surahNumber).nameEn}{' '}
                    ({activeSabaq.fromAyah}–{activeSabaq.toAyah})
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-3">
                <button
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      quran: {
                        ...prev.quran,
                        currentPage: Math.min(604, prev.quran.currentPage + 1),
                        wirdLogs: {
                          ...prev.quran.wirdLogs,
                          [today]: (prev.quran.wirdLogs[today] ?? 0) + 1,
                        },
                      },
                    }))
                  }
                  className="flex-1 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 transition"
                >
                  +1 {isAr ? 'صفحة' : 'page'}
                </button>
                <button
                  onClick={() => onNavigate('quran')}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]"
                >
                  →
                </button>
              </div>
            </div>
          </div>

          {/* One Line a Day Journal (Reels 1 & 3) */}
          <div className="glass-card p-4">
            <div className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--ink-muted)' }}>
              {t.today.oneLineTitle}
            </div>
            <textarea
              rows={2}
              className="glass-input w-full p-3 text-sm resize-none"
              placeholder={t.today.oneLinePlaceholder}
              value={vault.journal[today] ?? ''}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  journal: { ...prev.journal, [today]: e.target.value },
                }))
              }
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
