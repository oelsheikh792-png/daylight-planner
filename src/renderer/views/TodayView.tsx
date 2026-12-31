import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  GraduationCap,
  Info,
  Pencil,
  PenLine,
  Pill,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Star,
  StickyNote,
  Timer,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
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
  HabitItem,
  NavTab,
  PrayerName,
  PrayerTimesData,
  ResolvedSeason,
  TaskItem,
  VaultData,
  WallpaperPreset,
  WaterUnit,
  WeatherData,
} from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, MONTH_NAMES_AR, MONTH_NAMES_EN, getT } from '@shared/i18n';
import { offsetDateKey, todayKey, uid } from '@shared/defaults';
import { getSurah } from '@shared/surahs';
import { detectScheduleConflicts } from '@shared/conflicts';
import { computeDailyScore } from '@shared/scoring';
import { DEFAULT_MODULES } from '@shared/themes';
import { ProgressRing } from '../components/ProgressRing';
import { WaterWidget } from '../components/WaterWidget';
import { PrayerStrip } from '../components/PrayerStrip';
import { ScenicPanel } from '../components/ScenicPanel';
import { AnimatedNumber, BurstCheck, ShimmerButton, StaggerPage } from '../components/MotionPrimitives';

interface TodayViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
  weather: WeatherData | null;
  prayers: PrayerTimesData | null;
  football: FootballResponse | null;
  season: ResolvedSeason;
  unreadNotifications: number;
  onRefreshLive: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenQuickNote: () => void;
  onOpenCustomize: () => void;
  onOpenProfiles: () => void;
  onOpenNotifications: () => void;
  onOpenFocusMode: () => void;
  onExitDemo?: () => void;
  onResetDemo?: () => void;
}

const SPECTRUM_RINGS = [
  { hex: '#22d3ee', tint: 'rgba(34, 211, 238, 0.11)', border: 'rgba(34, 211, 238, 0.28)' },
  { hex: '#10b981', tint: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.28)' },
  { hex: '#a78bfa', tint: 'rgba(167, 139, 250, 0.12)', border: 'rgba(167, 139, 250, 0.28)' },
  { hex: '#f59e0b', tint: 'rgba(245, 158, 11, 0.11)', border: 'rgba(245, 158, 11, 0.28)' },
  { hex: '#38bdf8', tint: 'rgba(56, 189, 248, 0.11)', border: 'rgba(56, 189, 248, 0.28)' },
  { hex: '#fb7185', tint: 'rgba(251, 113, 133, 0.11)', border: 'rgba(251, 113, 133, 0.28)' },
];

const HABIT_HEX: Record<HabitItem['color'], { hex: string; tint: string; border: string }> = {
  coral: { hex: '#fb7185', tint: 'rgba(251, 113, 133, 0.11)', border: 'rgba(251, 113, 133, 0.28)' },
  amber: { hex: '#f59e0b', tint: 'rgba(245, 158, 11, 0.11)', border: 'rgba(245, 158, 11, 0.28)' },
  mint: { hex: '#10b981', tint: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.28)' },
  sky: { hex: '#38bdf8', tint: 'rgba(56, 189, 248, 0.11)', border: 'rgba(56, 189, 248, 0.28)' },
  lavender: { hex: '#a78bfa', tint: 'rgba(167, 139, 250, 0.12)', border: 'rgba(167, 139, 250, 0.28)' },
  slate: { hex: '#22d3ee', tint: 'rgba(34, 211, 238, 0.11)', border: 'rgba(34, 211, 238, 0.28)' },
};

function getGreetingKey(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

export function computeStreak(history: Record<string, boolean>, refDateKey: string): number {
  const refDate = new Date(`${refDateKey}T00:00:00`);
  let count = 0;
  for (let i = 0; i < 365; i++) {
    const key = offsetDateKey(-i, refDate);
    if (history[key]) count++;
    else if (i === 0 && !history[refDateKey]) continue;
    else break;
  }
  return count;
}

export const TodayView: React.FC<TodayViewProps> = ({
  vault,
  onUpdate,
  weather,
  prayers,
  football,
  season,
  unreadNotifications,
  onRefreshLive,
  onNavigate,
  onOpenQuickNote,
  onOpenCustomize,
  onOpenProfiles,
  onOpenNotifications,
  onOpenFocusMode,
  onExitDemo,
  onResetDemo,
}) => {
  const lang = vault.settings.language;
  const t = getT(lang);
  const isAr = lang === 'ar';
  const isDark = vault.settings.themeMode === 'dark';
  const modules = { ...DEFAULT_MODULES, ...(vault.settings.modules ?? {}) };

  const realToday = todayKey();
  const [dayOffset, setDayOffset] = useState(0);
  const activeDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [dayOffset]);
  const selectedDay = todayKey(activeDate);
  const isViewingToday = selectedDay === realToday;
  const dow = activeDate.getDay();

  // Score formula explanation toggle
  const [showScoreInfo, setShowScoreInfo] = useState(false);

  // Mobile progressive disclosure sections (collapsed by default on mobile so mobile stays ultra-clean!)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [showCompletedTasks, setShowCompletedTasks] = useState(true);

  // Task creation & inline edit state
  const [listFilter, setListFilter] = useState<'all' | 'priorities' | 'habits'>('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<TaskItem['category']>('general');
  const [newTaskTop, setNewTaskTop] = useState(false);
  const taskInputRef = React.useRef<HTMLInputElement | null>(null);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editPriority, setEditPriority] = useState<TaskItem['priority']>('medium');
  const [editTopThree, setEditTopThree] = useState(false);

  // Habit creation & inline editing + 28-day history expansion
  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [habitError, setHabitError] = useState('');
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editHabitTitle, setEditHabitTitle] = useState('');
  const [editHabitColor, setEditHabitColor] = useState<HabitItem['color']>('mint');
  const [editHabitTarget, setEditHabitTarget] = useState(7);
  const [expandedHabitHistoryId, setExpandedHabitHistoryId] = useState<string | null>(null);

  // Transient ScenicPanel completion callout
  const [recentCompletedLabel, setRecentCompletedLabel] = useState<string | null>(null);
  useEffect(() => {
    if (!recentCompletedLabel) return;
    const timer = setTimeout(() => setRecentCompletedLabel(null), 2600);
    return () => clearTimeout(timer);
  }, [recentCompletedLabel]);

  const [dismissedConflictDay, setDismissedConflictDay] = useState<string | null>(null);
  const [brainDump, setBrainDump] = useState('');

  const waterMl = vault.waterLogs[selectedDay] ?? 0;
  const weeklyWaterMl = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => vault.waterLogs[offsetDateKey(-i, activeDate)] ?? 0).reduce(
        (a, b) => a + b,
        0
      ),
    [vault.waterLogs, activeDate]
  );
  const sleepEntry = vault.sleepLogs[selectedDay];
  const prayerLogDay = vault.prayerLogs[selectedDay] ?? {};

  const dayTasks = useMemo(
    () =>
      vault.tasks
        .filter((tk) => tk.date === selectedDay)
        .sort((a, b) => Number(b.isTopThree) - Number(a.isTopThree) || a.createdAt - b.createdAt),
    [vault.tasks, selectedDay]
  );

  const todaysSupplements = vault.supplements.filter((s) => s.active && s.days.includes(dow));
  const todaySplit = vault.workoutSplits.find((s) => s.dayOfWeek === dow);
  const todayWorkoutDone = vault.workoutSessions.some((s) => s.date === selectedDay && s.completed);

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
      .filter((e) => !e.completed && e.date >= realToday)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  }, [vault.exams, realToday]);

  const daysToNextExam = nextExam
    ? Math.max(
        0,
        Math.ceil(
          (new Date(`${nextExam.date}T00:00:00`).getTime() - new Date(`${realToday}T00:00:00`).getTime()) /
            86_400_000
        )
      )
    : null;

  const upcomingEvents = useMemo(
    () =>
      [...vault.calendarEvents]
        .filter((ev) => ev.date >= selectedDay)
        .sort((a, b) => `${a.date} ${a.startTime ?? ''}`.localeCompare(`${b.date} ${b.startTime ?? ''}`)),
    [vault.calendarEvents, selectedDay]
  );
  const nextEvent = upcomingEvents[0] ?? null;

  const quranPagesDay = vault.quran.wirdLogs[selectedDay] ?? 0;
  const activeSabaq = vault.quran.hifzItems.find((h) => h.stage === 'sabaq');
  const hifzDueCount = vault.quran.hifzItems.filter((h) => h.dueDate <= realToday).length;

  const conflicts = useMemo(() => {
    if (vault.settings.conflictReminders === false) return [];
    return detectScheduleConflicts(vault, selectedDay);
  }, [vault, selectedDay]);

  const tasksDoneCount = dayTasks.filter((tk) => tk.completed).length;
  const habitsDoneCount = vault.habits.filter((h) => Boolean(h.history[selectedDay])).length;
  const prayersDoneCount = modules.prayers
    ? (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as PrayerName[]).filter((p) => Boolean(prayerLogDay[p])).length
    : 0;

  const scenicCompleted = tasksDoneCount + habitsDoneCount + prayersDoneCount;
  const scenicTotal = Math.max(1, dayTasks.length + vault.habits.length + (modules.prayers ? 5 : 0));

  // Authoritative unified Daily Score calculation (zero fabricated stats, identical with AnalyticsView!)
  const scoreBreakdown = useMemo(
    () => computeDailyScore(vault, selectedDay),
    [vault, selectedDay]
  );
  const dailyScore = scoreBreakdown.totalPercent;

  const sleepChart = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const key = offsetDateKey(i - 6);
      const d = new Date(`${key}T00:00:00`);
      const lbl = isAr ? DAY_NAMES_AR[d.getDay()].replace(/^ال/, '') : DAY_NAMES_EN[d.getDay()].slice(0, 2);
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

  const triggerScenicCallout = (label: string, nowChecked: boolean) => {
    if (nowChecked) setRecentCompletedLabel(label);
  };

  const handleAddTask = (e: React.FormEvent, presetTitle?: string) => {
    e.preventDefault();
    const txt = (presetTitle ?? newTaskTitle).trim();
    if (!txt) return;
    onUpdate((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: uid('tsk'),
          title: txt,
          completed: false,
          isTopThree: newTaskTop || listFilter === 'priorities',
          date: selectedDay,
          dueTime: newTaskTime || undefined,
          category: newTaskCategory,
          priority: newTaskTop || listFilter === 'priorities' ? 'high' : 'medium',
          createdAt: Date.now(),
        },
      ],
    }));
    if (!presetTitle) {
      setNewTaskTitle('');
      setNewTaskTime('');
      setNewTaskTop(false);
    }
  };

  const startEditTask = (tk: TaskItem) => {
    setEditingTaskId(tk.id);
    setEditTitle(tk.title);
    setEditTime(tk.dueTime ?? '');
    setEditPriority(tk.priority);
    setEditTopThree(tk.isTopThree);
  };

  const saveEditTask = (id: string) => {
    const clean = editTitle.trim();
    if (!clean) return;
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) =>
        tk.id === id
          ? {
              ...tk,
              title: clean,
              dueTime: editTime || undefined,
              priority: editPriority,
              isTopThree: editTopThree,
            }
          : tk
      ),
    }));
    setEditingTaskId(null);
  };

  const deleteTask = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((tk) => tk.id !== id),
    }));
    if (editingTaskId === id) setEditingTaskId(null);
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    setHabitError('');
    const clean = newHabitTitle.trim();
    if (!clean) return;
    if (vault.habits.some((h) => h.title.trim().toLowerCase() === clean.toLowerCase())) {
      setHabitError(isAr ? 'هذه العادة موجودة بالفعل.' : 'A habit with this title already exists.');
      return;
    }
    const colors: HabitItem['color'][] = ['mint', 'sky', 'amber', 'lavender', 'coral', 'slate'];
    onUpdate((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: uid('hab'),
          title: clean,
          color: colors[prev.habits.length % colors.length],
          targetDaysPerWeek: 7,
          history: {},
          createdAt: Date.now(),
        },
      ],
    }));
    setNewHabitTitle('');
    setAddingHabit(false);
  };

  const startEditHabit = (h: HabitItem) => {
    setEditingHabitId(h.id);
    setEditHabitTitle(isAr && h.titleAr ? h.titleAr : h.title);
    setEditHabitColor(h.color);
    setEditHabitTarget(h.targetDaysPerWeek);
  };

  const saveEditHabit = (id: string) => {
    const clean = editHabitTitle.trim();
    if (!clean) return;
    onUpdate((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === id
          ? {
              ...h,
              title: clean,
              titleAr: isAr ? clean : h.titleAr,
              color: editHabitColor,
              targetDaysPerWeek: Math.max(1, Math.min(7, editHabitTarget)),
            }
          : h
      ),
    }));
    setEditingHabitId(null);
  };

  const deleteHabit = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
    }));
    if (editingHabitId === id) setEditingHabitId(null);
  };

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
      const category: TaskItem['category'] =
        lower.includes('gym') || lower.includes('workout') || lower.includes('تمرين')
          ? 'gym'
          : lower.includes('exam') || lower.includes('study') || lower.includes('lecture') || lower.includes('مذاكرة')
          ? 'study'
          : lower.includes('quran') || lower.includes('hifz') || lower.includes('قرآن') || lower.includes('حفظ')
          ? 'quran'
          : lower.includes('vitamin') || lower.includes('med') || lower.includes('دواء')
          ? 'health'
          : 'general';
      return {
        ...prev,
        tasks: [
          ...prev.tasks,
          {
            id: uid('tsk'),
            title: txt,
            completed: false,
            isTopThree: prev.tasks.filter((tk) => tk.date === selectedDay && tk.isTopThree).length < 3,
            date: selectedDay,
            category,
            priority: 'medium',
            createdAt: Date.now(),
          },
        ],
      };
    });
    setBrainDump('');
  };

  const nowHour = new Date().getHours();
  const dayName = isAr ? DAY_NAMES_AR[dow] : DAY_NAMES_EN[dow];
  const monthName = isAr ? MONTH_NAMES_AR[activeDate.getMonth()] : MONTH_NAMES_EN[activeDate.getMonth()];
  const greetWord = t.greeting[getGreetingKey(nowHour)];
  const cleanName = vault.profile.name.trim();
  const fullGreeting = cleanName ? `${greetWord}, ${cleanName}` : greetWord;

  const filteredTasks =
    listFilter === 'priorities'
      ? dayTasks.filter((tk) => tk.isTopThree)
      : listFilter === 'habits'
      ? []
      : dayTasks;

  const activeTasks = filteredTasks.filter((tk) => !tk.completed);
  const completedTasks = filteredTasks.filter((tk) => tk.completed);

  const showHabitsInDesktopList = listFilter === 'all' || listFilter === 'habits';
  const maxStreak = Math.max(0, ...vault.habits.map((h) => computeStreak(h.history, selectedDay)));

  const renderTaskRow = (tk: TaskItem, idx: number) => {
    const ring = SPECTRUM_RINGS[idx % SPECTRUM_RINGS.length];
    const isEditing = editingTaskId === tk.id;

    if (isEditing) {
      return (
        <motion.div
          key={tk.id}
          layout
          className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--accent)] space-y-2"
        >
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="glass-input w-full px-3 py-2 text-sm min-h-[42px]"
            autoFocus
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="time"
                value={editTime}
                onChange={(e) => setEditTime(e.target.value)}
                className="glass-input px-2 py-1.5 text-xs tabular"
              />
              <select
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as TaskItem['priority'])}
                className="glass-input px-2 py-1.5 text-xs"
              >
                <option value="high">{isAr ? 'عالية' : 'High'}</option>
                <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
                <option value="low">{isAr ? 'منخفضة' : 'Low'}</option>
              </select>
              <button
                type="button"
                onClick={() => setEditTopThree((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  editTopThree ? 'bg-amber-400/20 text-amber-300' : 'bg-black/20'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${editTopThree ? 'fill-amber-400 text-amber-400' : ''}`} />
                <span>{isAr ? 'أولوية' : 'Top'}</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => deleteTask(tk.id)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
              >
                {t.common.delete}
              </button>
              <button
                type="button"
                onClick={() => setEditingTaskId(null)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => saveEditTask(tk.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {t.common.save}
              </button>
            </div>
          </div>
        </motion.div>
      );
    }

    const toggleTask = () => {
      const nextState = !tk.completed;
      onUpdate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((x) => (x.id === tk.id ? { ...x, completed: nextState } : x)),
      }));
      triggerScenicCallout(tk.title, nextState);
    };

    return (
      <motion.div
        key={tk.id}
        layout
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.16 }}
        style={
          tk.completed
            ? { background: ring.tint, borderColor: ring.border }
            : undefined
        }
        className={`group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition ${
          tk.completed
            ? ''
            : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border-transparent'
        }`}
      >
        <div
          onClick={toggleTask}
          className="flex-1 flex items-center gap-3 min-w-0 cursor-pointer py-0.5"
        >
          <button
            type="button"
            role="checkbox"
            aria-checked={tk.completed}
            aria-label={tk.title}
            onClick={(e) => {
              e.stopPropagation();
              toggleTask();
            }}
            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-90 cursor-pointer"
            style={{
              border: `2px solid ${ring.hex}`,
              background: tk.completed ? ring.hex : 'transparent',
              boxShadow: tk.completed ? `0 0 12px ${ring.hex}55` : 'none',
            }}
          >
            {tk.completed && <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />}
          </button>

          <div className="min-w-0 flex-1">
            <div
              className={`text-sm font-medium leading-snug break-words [overflow-wrap:anywhere] ${
                tk.completed ? 'line-through opacity-65' : ''
              }`}
            >
              {tk.title}
            </div>
            {(tk.isTopThree || tk.dueTime || tk.priority === 'high') && (
              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {tk.isTopThree && (
                  <span className="inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                    <Star className="w-3 h-3 fill-amber-400" />
                    {isAr ? 'أولوية' : 'Priority'}
                  </span>
                )}
                {tk.dueTime && (
                  <span className="inline-flex items-center gap-0.5 tabular">
                    <Clock className="w-3 h-3" />
                    {tk.dueTime}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() =>
              onUpdate((prev) => ({
                ...prev,
                tasks: prev.tasks.map((x) =>
                  x.id === tk.id ? { ...x, isTopThree: !x.isTopThree } : x
                ),
              }))
            }
            aria-label={isAr ? 'تبديل الأولوية' : 'Toggle top priority'}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                tk.isTopThree ? 'text-amber-400 fill-amber-400' : 'text-[var(--ink-muted)]'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => startEditTask(tk)}
            aria-label={`${t.common.edit} ${tk.title}`}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={() => deleteTask(tk.id)}
            aria-label={`${t.common.delete} ${tk.title}`}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.9} />
          </button>
        </div>
      </motion.div>
    );
  };

  const renderHabitsBlock = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          {t.today.habitsTitle} ({habitsDoneCount}/{vault.habits.length})
        </span>
        <button
          type="button"
          onClick={() => {
            setHabitError('');
            setAddingHabit((v) => !v);
          }}
          className="text-xs font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
          style={{ color: 'var(--accent)' }}
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
          <span>{isAr ? 'عادة جديدة' : 'Add habit'}</span>
        </button>
      </div>

      {addingHabit && (
        <form onSubmit={handleAddHabit} className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newHabitTitle}
              onChange={(e) => setNewHabitTitle(e.target.value)}
              placeholder={isAr ? 'اسم العادة اليومية...' : 'Daily habit title...'}
              className="glass-input flex-1 px-3 py-2 text-xs min-h-[40px]"
              autoFocus
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white min-h-[40px] cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {t.common.add}
            </button>
          </div>
          {habitError && <div className="text-[11px] text-rose-400 px-1">{habitError}</div>}
        </form>
      )}

      {vault.habits.length === 0 ? (
        <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-dashed border-[var(--glass-border)] text-xs text-center" style={{ color: 'var(--ink-muted)' }}>
          {isAr
            ? 'لا توجد عادات مضافة بعد — أضف عادتك اليومية الأولى لبدء حساب السلسلة.'
            : 'No habits configured yet. Click "Add habit" to track streaks and 28-day history.'}
        </div>
      ) : (
        vault.habits.map((h) => {
          const done = Boolean(h.history[selectedDay]);
          const streak = computeStreak(h.history, selectedDay);
          const palette = HABIT_HEX[h.color] ?? HABIT_HEX.mint;
          const label = isAr && h.titleAr ? h.titleAr : h.title;
          const isEditingHabit = editingHabitId === h.id;
          const showHistory = expandedHabitHistoryId === h.id;

          if (isEditingHabit) {
            return (
              <div
                key={h.id}
                className="p-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--accent)] space-y-2 text-xs"
              >
                <input
                  type="text"
                  value={editHabitTitle}
                  onChange={(e) => setEditHabitTitle(e.target.value)}
                  className="glass-input w-full px-3 py-1.5 text-sm"
                  autoFocus
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(Object.keys(HABIT_HEX) as HabitItem['color'][]).map((cKey) => (
                      <button
                        key={cKey}
                        type="button"
                        onClick={() => setEditHabitColor(cKey)}
                        aria-label={cKey}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                          editHabitColor === cKey ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ background: HABIT_HEX[cKey].hex }}
                      />
                    ))}
                    <select
                      value={editHabitTarget}
                      onChange={(e) => setEditHabitTarget(Number(e.target.value))}
                      className="glass-input px-2 py-1 text-xs ms-1"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <option key={d} value={d}>
                          {d}d/wk
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => deleteHabit(h.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 font-semibold cursor-pointer"
                    >
                      {t.common.delete}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingHabitId(null)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 cursor-pointer"
                    >
                      {t.common.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEditHabit(h.id)}
                      className="px-3 py-1 rounded-lg text-white font-semibold cursor-pointer"
                      style={{ background: 'var(--accent)' }}
                    >
                      {t.common.save}
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          const toggleHabit = () => {
            const nextDone = !done;
            onUpdate((prev) => ({
              ...prev,
              habits: prev.habits.map((x) =>
                x.id === h.id
                  ? { ...x, history: { ...x.history, [selectedDay]: nextDone } }
                  : x
              ),
            }));
            triggerScenicCallout(label, nextDone);
          };

          return (
            <div
              key={h.id}
              style={done ? { background: palette.tint, borderColor: palette.border } : undefined}
              className={`rounded-xl border transition ${
                done
                  ? ''
                  : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border-transparent'
              }`}
            >
              <div className="group flex items-center justify-between gap-2 px-3 py-2.5">
                <div onClick={toggleHabit} className="flex-1 flex items-center gap-3 min-w-0 cursor-pointer">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={label}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleHabit();
                    }}
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-90 cursor-pointer"
                    style={{
                      border: `2px solid ${palette.hex}`,
                      background: done ? palette.hex : 'transparent',
                      boxShadow: done ? `0 0 12px ${palette.hex}55` : 'none',
                    }}
                  >
                    {done && <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />}
                  </button>
                  <span className={`text-sm font-medium break-words ${done ? 'line-through opacity-70' : ''}`}>
                    {label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedHabitHistoryId((cur) => (cur === h.id ? null : h.id))
                    }
                    title={isAr ? 'سجل 28 يوم' : '28-day calendar history'}
                    className="px-2 py-1 rounded-lg bg-black/15 hover:bg-black/25 tabular text-xs font-semibold inline-flex items-center gap-1 text-amber-400 cursor-pointer"
                  >
                    <Flame className="w-3 h-3" strokeWidth={1.9} />
                    <span>{streak}d</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditHabit(h)}
                    aria-label={`${t.common.edit} ${label}`}
                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.9} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHabit(h.id)}
                    aria-label={`${t.common.delete} ${label}`}
                    className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                  </button>
                </div>
              </div>

              {/* Expandable 28-Day Habit Calendar History (Phase 4) */}
              {showHistory && (
                <div className="px-3 pb-3 pt-1 border-t border-[var(--glass-border)] space-y-1.5">
                  <div className="text-[11px] flex items-center justify-between" style={{ color: 'var(--ink-muted)' }}>
                    <span>{isAr ? 'سجل آخر 28 يوماً (اضغط على أي يوم لتعديله)' : 'Last 28 days (tap any date to toggle)'}</span>
                    <span className="tabular">{h.targetDaysPerWeek}d/wk</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: 28 }, (_, i) => {
                      const dKey = offsetDateKey(i - 27, activeDate);
                      const checked = Boolean(h.history[dKey]);
                      return (
                        <button
                          key={dKey}
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              habits: prev.habits.map((x) =>
                                x.id === h.id
                                  ? { ...x, history: { ...x.history, [dKey]: !checked } }
                                  : x
                              ),
                            }))
                          }
                          title={dKey}
                          className={`py-1 rounded-md text-[10px] font-semibold tabular border transition cursor-pointer ${
                            checked
                              ? 'text-slate-950 border-transparent'
                              : 'bg-black/15 border-white/5 text-[var(--ink-muted)]'
                          }`}
                          style={checked ? { background: palette.hex } : undefined}
                        >
                          {dKey.slice(8)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <StaggerPage className="max-w-[1440px] mx-auto px-3.5 sm:px-5 pb-12 pt-3 space-y-4">
      {/* Isolated Demo Workspace Banner (Phase 2 Bug #7) */}
      {vault.isDemo && (
        <div className="glass-card px-4 py-2.5 border border-amber-400/35 bg-amber-500/12 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <PlayCircle className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={1.9} />
            <span>
              {isAr
                ? 'وضع العرض التجريبي — هذه البيانات التجريبية معزولة تماماً عن ملفاتك الشخصية.'
                : 'Demo Workspace — sample data is strictly isolated from your personal profiles.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'إعادة ضبط' : 'Reset demo'}</span>
              </button>
            )}
            {onExitDemo && (
              <button
                type="button"
                onClick={onExitDemo}
                className="px-3 py-1 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {isAr ? 'إنشاء ملفك النظيف' : 'Switch to Clean Profile'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Header Bar: Fluid Long-Name-Safe Greeting (Bug #1 Fix!) + Day Switcher + Score Ring */}
      <div className="glass-card px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span className="tabular">
              {dayName}, {monthName} {activeDate.getDate()}, {activeDate.getFullYear()}
            </span>
            {vault.settings.showHijriDate && prayers?.hijri && isViewingToday && (
              <>
                <span className="opacity-40">·</span>
                <span>{isAr ? prayers.hijri.formattedAr : prayers.hijri.formattedEn}</span>
              </>
            )}
            {!cleanName && !vault.isDemo && (
              <button
                type="button"
                onClick={onOpenProfiles}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[11px] font-semibold hover:opacity-90 transition cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <User className="w-3 h-3" strokeWidth={1.9} />
                <span>{isAr ? 'أضف اسمك' : 'Add your name'}</span>
              </button>
            )}
          </div>

          {/* Fluid Responsive Greeting — wraps gracefully on arbitrarily long names with 0 truncation! */}
          <h1
            className="font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight mt-1 leading-snug break-words [overflow-wrap:anywhere]"
            style={{ color: 'var(--ink-primary)' }}
          >
            {fullGreeting}
          </h1>
        </div>

        {/* Controls Strip */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          <div className="inline-flex items-center rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-1">
            <button
              type="button"
              onClick={() => setDayOffset((d) => d - 1)}
              aria-label={isAr ? 'اليوم السابق' : 'Previous day'}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => setDayOffset(0)}
              className={`px-3 h-8 rounded-lg text-xs font-semibold transition cursor-pointer ${
                isViewingToday ? 'text-[var(--accent)]' : 'hover:bg-[var(--surface-hover)]'
              }`}
            >
              {isViewingToday
                ? t.common.today
                : dayOffset === 1
                ? t.common.tomorrow
                : dayOffset === -1
                ? t.common.yesterday
                : selectedDay}
            </button>
            <button
              type="button"
              onClick={() => setDayOffset((d) => d + 1)}
              aria-label={isAr ? 'اليوم التالي' : 'Next day'}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.9} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenFocusMode}
              title={isAr ? 'وضع التركيز وبومودورو' : 'Pomodoro & Focus Mode'}
              className="h-10 px-3 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Timer className="w-4 h-4" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
              <span className="hidden sm:inline">{isAr ? 'تركيز' : 'Focus'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={isAr ? 'مركز التنبيهات' : 'Notification Center'}
              className="relative h-10 w-10 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] inline-flex items-center justify-center transition cursor-pointer"
            >
              <Bell className="w-4 h-4" strokeWidth={1.9} />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold flex items-center justify-center tabular">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCustomize}
              className="hidden lg:inline-flex h-10 px-3 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] items-center gap-1.5 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
              <span>{isAr ? 'تخصيص' : 'Customize'}</span>
            </button>

            <button
              type="button"
              onClick={onRefreshLive}
              aria-label={isAr ? 'تحديث الطقس ومواقيت الصلاة' : 'Refresh live weather and prayer times'}
              className="h-10 w-10 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] inline-flex items-center justify-center transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.9} style={{ color: 'var(--ink-secondary)' }} />
            </button>

            <button
              type="button"
              onClick={() => setShowScoreInfo((v) => !v)}
              title={isAr ? 'شرح حساب نسبة اليوم' : 'How your Daily Score is calculated'}
              aria-expanded={showScoreInfo}
              className="flex items-center gap-1 ps-1 cursor-pointer"
            >
              <ProgressRing
                percent={dailyScore}
                size={48}
                strokeWidth={4.5}
                color="var(--accent)"
                trackColor="var(--ring-track)"
                textColor="var(--ink-primary)"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Transparent Daily Score Explanation Card (Phase 4) */}
      <AnimatePresence>
        {showScoreInfo && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="glass-card p-4 border border-[var(--accent)] space-y-2.5 text-xs overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                <Info className="w-4 h-4" strokeWidth={1.9} />
                {isAr
                  ? `تفصيل حساب نسبة الإنجاز اليومي (${dailyScore}%)`
                  : `How your Daily Score (${dailyScore}%) is calculated`}
              </span>
              <button
                type="button"
                onClick={() => setShowScoreInfo(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p style={{ color: 'var(--ink-secondary)' }}>
              {isAr
                ? 'تُحسب النسبة حصرياً من أنشطتك المفعّلة والمسجلة فعلياً اليوم بدون تكرار أو أرقام مفبركة:'
                : 'Calculated strictly as the equal average of your active, recorded categories for this date — zero fabricated progress or duplicate counting:'}
            </p>
            {scoreBreakdown.components.length === 0 ? (
              <div className="p-2.5 rounded-xl bg-[var(--surface-subtle)]" style={{ color: 'var(--ink-muted)' }}>
                {isAr
                  ? 'لم يتم تسجيل أي مهمة أو عادة أو صلاة أو ماء في هذا اليوم بعد (0%).'
                  : 'No tasks, habits, prayers, or health entries recorded for this day yet (0%).'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {scoreBreakdown.components.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-[var(--surface-subtle)] space-y-0.5">
                    <div className="flex items-center justify-between font-semibold">
                      <span>{isAr ? c.labelAr : c.labelEn}</span>
                      <span className="tabular text-emerald-400">{c.percent}%</span>
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {isAr ? c.detailAr : c.detailEn}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Optional Scheduling Conflict Alert Banner */}
      {conflicts.length > 0 && dismissedConflictDay !== selectedDay && (
        <div
          role="status"
          className="glass-card px-4 py-3 border border-amber-500/35 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" strokeWidth={1.9} />
            <div>
              <span className="font-bold text-amber-700 dark:text-amber-300">
                {isAr
                  ? `تنبيه تعارض مواعيد (${conflicts.length}): `
                  : `Scheduling conflict (${conflicts.length}): `}
              </span>
              <span style={{ color: 'var(--ink-primary)' }}>
                <b>{conflicts[0].a.title}</b> ({conflicts[0].a.startLabel}–{conflicts[0].a.endLabel}){' '}
                {isAr ? 'يتداخل مع' : 'overlaps with'}{' '}
                <b>{conflicts[0].b.title}</b> ({conflicts[0].b.startLabel}–{conflicts[0].b.endLabel})
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('week')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 transition cursor-pointer"
            >
              {isAr ? 'مراجعة التقويم' : 'Open Calendar'}
            </button>
            <button
              type="button"
              onClick={() => setDismissedConflictDay(selectedDay)}
              aria-label={isAr ? 'إخفاء التنبيه' : 'Dismiss conflict reminder'}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MOBILE-FIRST QUICK ACTIONS & COMPACT NEXT-PRAYER / SCENIC BANNER (< lg) */}
      <div className="lg:hidden space-y-3">
        <ScenicPanel
          season={season}
          wallpaperPreset={vault.settings.wallpaperPreset}
          onChangePreset={(preset: WallpaperPreset) =>
            onUpdate((prev) => ({
              ...prev,
              settings: { ...prev.settings, wallpaperPreset: preset },
            }))
          }
          completedCount={scenicCompleted}
          totalCount={scenicTotal}
          recentCompletedLabel={recentCompletedLabel}
          language={lang}
          isDark={isDark}
          city={vault.profile.city}
          tempUnit={vault.profile.tempUnit}
          timeFormat={vault.profile.timeFormat}
          weather={weather}
          prayers={prayers}
          showPrayers={Boolean(modules.prayers)}
          compactMobile
        />

        {/* Mobile Essential Quick Action Chips */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => taskInputRef.current?.focus()}
            className="min-h-[46px] px-2 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-400" strokeWidth={2} />
            <span>{isAr ? 'مهمة' : 'Add Task'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenFocusMode}
            className="min-h-[46px] px-2 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer"
          >
            <Timer className="w-4 h-4 text-violet-400" strokeWidth={1.9} />
            <span>{isAr ? 'بومودورو' : 'Focus'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate((prev) => ({
                ...prev,
                waterLogs: {
                  ...prev.waterLogs,
                  [selectedDay]: (prev.waterLogs[selectedDay] ?? 0) + prev.settings.waterCupMl,
                },
              }))
            }
            className="min-h-[46px] px-2 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer"
          >
            <Droplets className="w-4 h-4 text-sky-400" strokeWidth={1.9} />
            <span>+{vault.settings.waterCupMl}ml</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('quran')}
            className="min-h-[46px] px-2 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-400" strokeWidth={1.9} />
            <span>{isAr ? 'الأذكار' : 'Azkar'}</span>
          </button>
        </div>
      </div>

      {/* PRIMARY SPLIT WORKSPACE: Balanced 6/6 Grid on Desktop (Bug #2 & Bug #3 Fixed!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column (6 cols on desktop): Natural Full-Height Task & Habit Focus List */}
        <div className="lg:col-span-6 glass-card p-4 sm:p-5 space-y-4">
          {/* Header & Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight">
                {isViewingToday
                  ? isAr
                    ? 'مهام اليوم الأساسية'
                    : 'Important Tasks'
                  : isAr
                  ? `خطة ${selectedDay}`
                  : `Plan for ${selectedDay}`}
              </h2>
              <p className="text-xs tabular" style={{ color: 'var(--ink-muted)' }}>
                {isAr
                  ? `${tasksDoneCount} من ${dayTasks.length} مهام مكتملة`
                  : `${tasksDoneCount} of ${dayTasks.length} tasks done`}
                {maxStreak > 0 && (
                  <span className="ms-2 inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                    <Flame className="w-3 h-3" strokeWidth={1.9} />
                    {maxStreak}d
                  </span>
                )}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-xs font-semibold">
              {(
                [
                  ['all', isAr ? 'الكل' : 'All'],
                  ['priorities', isAr ? 'الأولويات' : 'Priorities'],
                  ['habits', isAr ? 'العادات' : 'Habits'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setListFilter(id)}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    listFilter === id
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Wide Full-Width Task Composer (Bug #3 Fix — full card width input!) */}
          {listFilter !== 'habits' && (
            <form
              onSubmit={(e) => handleAddTask(e)}
              className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5"
            >
              <input
                ref={taskInputRef}
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={
                  isAr
                    ? 'اكتب مهمة جديدة أو أولوية لليوم...'
                    : 'Write a task, lecture deliverable, or top priority...'
                }
                className="glass-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="time"
                    value={newTaskTime}
                    onChange={(e) => setNewTaskTime(e.target.value)}
                    aria-label={isAr ? 'وقت المهمة (اختياري)' : 'Optional task time'}
                    className="glass-input px-2.5 h-9 text-xs tabular"
                  />
                  <select
                    aria-label={isAr ? 'تصنيف المهمة' : 'Task category'}
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value as TaskItem['category'])}
                    className="glass-input px-2.5 h-9 text-xs"
                  >
                    <option value="general">{isAr ? 'عام' : 'General'}</option>
                    <option value="study">{isAr ? 'دراسة' : 'Study'}</option>
                    <option value="personal">{isAr ? 'شخصي' : 'Personal'}</option>
                    <option value="gym">{isAr ? 'جيم' : 'Gym'}</option>
                    <option value="quran">{isAr ? 'قرآن' : 'Quran'}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setNewTaskTop((v) => !v)}
                    aria-label={isAr ? 'تحديد كأولوية قصوى' : 'Mark as top priority'}
                    className={`h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border transition cursor-pointer ${
                      newTaskTop
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                        : 'border-[var(--glass-border)] hover:bg-[var(--surface-hover)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${newTaskTop ? 'fill-amber-400 text-amber-400' : ''}`} />
                    <span>{isAr ? 'أولوية' : 'Priority'}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  <Plus className="w-4 h-4" strokeWidth={2.2} />
                  <span>{isAr ? 'إضافة المهمة' : 'Add Task'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Natural Full-Height Task List (Bug #2 Fix — ZERO internal max-height scrollbar!) */}
          {listFilter !== 'habits' && (
            <div className="space-y-2">
              {filteredTasks.length === 0 ? (
                <div className="p-5 rounded-xl bg-[var(--surface-subtle)] border border-dashed border-[var(--glass-border)] text-center space-y-2.5">
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    {listFilter === 'priorities'
                      ? isAr
                        ? 'لا توجد أولويات مميزة بنجمة لهذا اليوم بعد.'
                        : 'No starred priorities for this day yet.'
                      : isAr
                      ? 'صفحتك نظيفة تماماً — أضف أول مهمة ليومك بالأعلى.'
                      : 'Your day starts clean — add your first task above to begin lighting your scene.'}
                  </p>
                </div>
              ) : (
                <>
                  <AnimatePresence initial={false}>
                    {activeTasks.map((tk, idx) => renderTaskRow(tk, idx))}
                  </AnimatePresence>

                  {completedTasks.length > 0 && (
                    <div className="pt-1 space-y-2">
                      {completedTasks.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowCompletedTasks((v) => !v)}
                          className="text-xs font-semibold inline-flex items-center gap-1 px-1 cursor-pointer"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              showCompletedTasks ? 'rotate-0' : '-rotate-90'
                            }`}
                          />
                          <span>
                            {isAr
                              ? `المكتملة اليوم (${completedTasks.length})`
                              : `Completed (${completedTasks.length})`}
                          </span>
                        </button>
                      )}
                      {(completedTasks.length <= 3 || showCompletedTasks) && (
                        <AnimatePresence initial={false}>
                          {completedTasks.map((tk, idx) =>
                            renderTaskRow(tk, activeTasks.length + idx)
                          )}
                        </AnimatePresence>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Habits inside left focus card on Desktop (or when Habits filter explicitly tapped on Mobile) */}
          <div className={listFilter === 'habits' ? 'block' : 'hidden lg:block pt-2 border-t border-[var(--glass-border)]'}>
            {renderHabitsBlock()}
          </div>
        </div>

        {/* Right Column (6 cols on desktop): Cinematic Layered Scenic Panel */}
        <div className="hidden lg:block lg:col-span-6">
          <ScenicPanel
            season={season}
            wallpaperPreset={vault.settings.wallpaperPreset}
            onChangePreset={(preset: WallpaperPreset) =>
              onUpdate((prev) => ({
                ...prev,
                settings: { ...prev.settings, wallpaperPreset: preset },
              }))
            }
            completedCount={scenicCompleted}
            totalCount={scenicTotal}
            recentCompletedLabel={recentCompletedLabel}
            language={lang}
            isDark={isDark}
            city={vault.profile.city}
            tempUnit={vault.profile.tempUnit}
            timeFormat={vault.profile.timeFormat}
            weather={weather}
            prayers={prayers}
            showPrayers={Boolean(modules.prayers)}
          />
        </div>
      </div>

      {/* MOBILE ESSENTIAL DAILY CARDS: Study Progress & Upcoming Event (< lg) */}
      <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(modules.courses || modules.exams) && (
          <button
            type="button"
            onClick={() => onNavigate(nextExam ? 'exams' : 'courses')}
            className="glass-card p-3.5 text-start flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
                <GraduationCap className="w-3.5 h-3.5 text-violet-400" strokeWidth={1.9} />
                <span>{isAr ? 'التقدم الدراسي' : 'Study & University'}</span>
              </div>
              <div className="text-sm font-bold mt-1 truncate">
                {nextExam
                  ? `${nextExam.title} (${daysToNextExam}d)`
                  : todaysClasses[0]
                  ? `${todaysClasses[0].courseCode} · ${todaysClasses[0].start}`
                  : isAr
                  ? 'افتح المركز الجامعي'
                  : 'Open University Center'}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 opacity-60" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('week')}
          className="glass-card p-3.5 text-start flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
              <CalendarDays className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.9} />
              <span>{isAr ? 'الحدث القادم' : 'Upcoming Event'}</span>
            </div>
            <div className="text-sm font-bold mt-1 truncate">
              {nextEvent
                ? `${nextEvent.title} (${nextEvent.allDay || !nextEvent.startTime ? (isAr ? 'طوال اليوم' : 'All day') : nextEvent.startTime})`
                : isAr
                ? 'لا توجد أحداث — أضف حدثاً'
                : 'No upcoming events — open Calendar'}
            </div>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0 opacity-60" />
        </button>
      </div>

      {/* MOBILE PROGRESSIVE DISCLOSURE TOGGLE (< lg) */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMoreOpen((v) => !v)}
          aria-expanded={mobileMoreOpen}
          className="w-full glass-card px-4 py-3 flex items-center justify-between text-xs font-semibold cursor-pointer"
        >
          <span>
            {isAr
              ? 'إظهار الصلوات، العادات، الماء، الجيم والمباريات'
              : 'More daily trackers (Prayers, Habits, Water & Football)'}
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${mobileMoreOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* SECONDARY MODULES SECTION (Always visible on Desktop lg+, Progressive Disclosure on Mobile!) */}
      <div className={`${mobileMoreOpen ? 'block' : 'hidden'} lg:block space-y-4`}>
        {/* Mobile Habits Card when progressive disclosure is expanded */}
        <div className="lg:hidden glass-card p-4">{renderHabitsBlock()}</div>

        {/* 5-Prayer Daily Check Strip */}
        {modules.prayers && (
          <PrayerStrip
            prayers={prayers}
            logs={prayerLogDay}
            language={lang}
            timeFormat={vault.profile.timeFormat}
            onToggle={(name) => {
              const nextChecked = !prayerLogDay[name];
              onUpdate((prev) => ({
                ...prev,
                prayerLogs: {
                  ...prev.prayerLogs,
                  [selectedDay]: {
                    ...prev.prayerLogs[selectedDay],
                    [name]: nextChecked,
                  },
                },
              }));
              triggerScenicCallout(t.prayers[name], nextChecked);
            }}
          />
        )}

        {/* Clear Your Head Quick Capture */}
        <form onSubmit={handleRouteBrainDump} className="glass-card p-3 flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2.5 ps-2">
            <PenLine className="w-4 h-4 shrink-0" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
            <input
              type="text"
              className="w-full bg-transparent outline-none text-sm placeholder:text-[var(--ink-muted)]"
              placeholder={t.today.clearHeadPlaceholder}
              value={brainDump}
              onChange={(e) => setBrainDump(e.target.value)}
            />
          </div>
          <ShimmerButton
            type="submit"
            className="px-4 py-2 rounded-full text-xs font-semibold text-white shadow-sm shrink-0 cursor-pointer"
          >
            <span>{t.today.routeIt}</span>
            <Send className="w-3.5 h-3.5" strokeWidth={1.9} />
          </ShimmerButton>
        </form>

        {/* 3-Column Desktop Life Modules Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Column 1: University Courses, Next Exam & Supplements */}
          <div className="lg:col-span-4 space-y-4">
            {(modules.courses || modules.exams) && (
              <div className="glass-card p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    <GraduationCap className="w-4 h-4 text-indigo-400" strokeWidth={1.9} />
                    <span>{t.today.coursesTitle}</span>
                  </div>
                  <button
                    onClick={() => onNavigate('courses')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.today.viewAll}
                  </button>
                </div>

                {nextExam ? (
                  <button
                    onClick={() => onNavigate('exams')}
                    className="w-full text-start p-3 rounded-xl bg-amber-500/12 border border-amber-500/25 hover:bg-amber-500/18 mb-3 flex items-center justify-between gap-2 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        {t.today.nextExam}
                      </div>
                      <div className="text-sm font-semibold truncate">{nextExam.title}</div>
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
                  </button>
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
                            <div className="text-xs font-semibold truncate">
                              {cls.courseCode} · {cls.title}
                            </div>
                            <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                              {cls.room}
                            </div>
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
            )}

            {modules.supplements && (
              <div className="glass-card p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    <Pill className="w-4 h-4 text-emerald-400" strokeWidth={1.9} />
                    <span>{t.today.supplementsTitle}</span>
                  </div>
                  <button
                    onClick={() => onNavigate('health')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.today.viewAll}
                  </button>
                </div>
                <div className="space-y-1.5">
                  {todaysSupplements.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {t.common.noItems}
                    </p>
                  ) : (
                    todaysSupplements.map((sup) => {
                      const taken = Boolean(sup.logs[selectedDay]);
                      const lowStock = sup.stock !== null && sup.stock <= sup.lowStockThreshold;
                      const toggleSup = () =>
                        onUpdate((prev) => ({
                          ...prev,
                          supplements: prev.supplements.map((x) => {
                            if (x.id !== sup.id) return x;
                            const nextTaken = !x.logs[selectedDay];
                            const nextStock =
                              x.stock === null ? null : Math.max(0, x.stock + (nextTaken ? -1 : 1));
                            return {
                              ...x,
                              stock: nextStock,
                              logs: { ...x.logs, [selectedDay]: nextTaken },
                            };
                          }),
                        }));
                      return (
                        <div
                          key={sup.id}
                          onClick={toggleSup}
                          className={`w-full flex items-center justify-between p-2 rounded-xl border transition cursor-pointer ${
                            taken
                              ? 'bg-emerald-500/12 border-emerald-500/30'
                              : 'bg-[var(--surface-subtle)] border-transparent hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <BurstCheck checked={taken} size="sm" color="#10b981" onToggle={toggleSup} />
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
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Column 2: Water, Sleep & Gym / Quran */}
          <div className="lg:col-span-4 space-y-4">
            {modules.hydrationSleep && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
                <WaterWidget
                  title={t.today.waterTitle}
                  currentMl={waterMl}
                  goalMl={vault.settings.waterGoalMl}
                  cupMl={vault.settings.waterCupMl}
                  unit={vault.settings.waterUnit ?? 'ml'}
                  isAr={isAr}
                  weeklyTotalMl={weeklyWaterMl}
                  compact
                  onChange={(nextMl) =>
                    onUpdate((prev) => ({
                      ...prev,
                      waterLogs: { ...prev.waterLogs, [selectedDay]: nextMl },
                    }))
                  }
                  onUnitChange={(u: WaterUnit) =>
                    onUpdate((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, waterUnit: u },
                    }))
                  }
                />

                <div className="glass-card p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                      {t.today.sleepTitle}
                    </span>
                    <span className="tabular text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                      {sleepEntry ? `${sleepEntry.hours}${t.common.hrs}` : `— / ${vault.settings.sleepGoalHours}h`}
                    </span>
                  </div>
                  <div className="h-[78px] w-full my-1">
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
                    className="text-[11px] font-semibold text-start hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.health.logSleep}
                  </button>
                </div>
              </div>
            )}

            {(modules.gym || modules.quran) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
                {modules.gym && (
                  <div className="glass-card p-4 flex flex-col justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold mb-2" style={{ color: 'var(--ink-secondary)' }}>
                      <Dumbbell className="w-3.5 h-3.5 text-rose-400" strokeWidth={1.9} />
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
                          className={`mt-3 w-full py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            todayWorkoutDone
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'text-white'
                          }`}
                          style={todayWorkoutDone ? undefined : { background: 'var(--accent)' }}
                        >
                          {todayWorkoutDone ? t.common.done : t.today.startWorkout}
                        </button>
                      </>
                    ) : (
                      <div className="space-y-2 py-1">
                        <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          {t.today.restDay}
                        </div>
                        <button
                          onClick={() => onNavigate('health')}
                          className="text-[11px] font-semibold hover:underline cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          {isAr ? 'إعداد جدول التمرين' : 'Configure split'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {modules.quran && (
                  <div className="glass-card p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                        <BookOpen className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.9} />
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
                        <span className="tabular text-2xl font-bold leading-none">
                          <AnimatedNumber value={quranPagesDay} />
                        </span>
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
                        onClick={() => {
                          onUpdate((prev) => ({
                            ...prev,
                            quran: {
                              ...prev.quran,
                              currentPage: Math.min(604, prev.quran.currentPage + 1),
                              wirdLogs: {
                                ...prev.quran.wirdLogs,
                                [selectedDay]: (prev.quran.wirdLogs[selectedDay] ?? 0) + 1,
                              },
                            },
                          }));
                          triggerScenicCallout(isAr ? '+1 صفحة قرآن' : '+1 Quran page', true);
                        }}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 transition cursor-pointer"
                      >
                        +1 {isAr ? 'صفحة' : 'page'}
                      </button>
                      <button
                        onClick={() => onNavigate('quran')}
                        aria-label={t.today.quranTitle}
                        className="px-2.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Column 3: Football Matchday + Quick Note & Journal */}
          <div className="lg:col-span-4 space-y-4">
            {modules.football && (
              <div className="glass-card p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    <Trophy className="w-4 h-4 text-amber-400" strokeWidth={1.9} />
                    <span>{t.today.matchesTitle}</span>
                  </div>
                  <button
                    onClick={() => onNavigate('football')}
                    className="text-xs font-semibold hover:underline cursor-pointer"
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
                            timeZone: 'Africa/Cairo',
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
                            <span className="truncate font-semibold">
                              {isAr && m.leagueNameAr ? m.leagueNameAr : m.leagueName}
                            </span>
                            <span
                              className={`tabular font-bold px-1.5 py-0.5 rounded-full ${
                                m.status === 'live' ? 'bg-rose-500/20 text-rose-500 animate-pulse' : ''
                              }`}
                            >
                              {m.status === 'live'
                                ? t.football.liveNow
                                : m.status === 'finished'
                                ? t.football.finished
                                : `${ko} EET`}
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
            )}

            {modules.notes && (
              <div className="glass-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    {t.today.oneLineTitle}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenQuickNote}
                    className="text-xs font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    <StickyNote className="w-3.5 h-3.5" strokeWidth={1.9} />
                    <span>{t.nav.notes}</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  className="glass-input w-full p-3 text-sm resize-none"
                  placeholder={t.today.oneLinePlaceholder}
                  value={vault.journal[selectedDay] ?? ''}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      journal: { ...prev.journal, [selectedDay]: e.target.value },
                    }))
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </StaggerPage>
  );
};
