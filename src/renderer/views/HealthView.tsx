import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Dumbbell,
  Droplets,
  Flame,
  Moon,
  Pencil,
  Pill,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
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
  HabitItem,
  SupplementItem,
  SupplementKind,
  SupplementSlot,
  VaultData,
  WaterUnit,
  WorkoutExerciseLog,
} from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, getT } from '@shared/i18n';
import { createSampleGymSplits, offsetDateKey, todayKey, uid } from '@shared/defaults';
import { WaterWidget } from '../components/WaterWidget';
import { Modal } from '../components/Modal';
import { computeStreak } from './TodayView';

interface HealthViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

export function calculateSleepHoursFromTimes(bedtime: string, wakeTime: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(bedtime) || !/^\d{2}:\d{2}$/.test(wakeTime)) return null;
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  const bMin = bh * 60 + bm;
  const wMin = wh * 60 + wm;
  let diff = wMin - bMin;
  if (diff <= 0) diff += 24 * 60; // Cross-midnight sleep (e.g., 23:30 -> 07:00 = 7.5h)
  return Number((diff / 60).toFixed(2));
}

export const HealthView: React.FC<HealthViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();
  const dow = new Date().getDay();

  const [tab, setTab] = useState<'hydration' | 'habits' | 'gym' | 'supplements'>('hydration');
  const [selectedDay, setSelectedDay] = useState(dow);

  // Workout logger
  const [loggingSplitId, setLoggingSplitId] = useState<string | null>(null);
  const [sessionExercises, setSessionExercises] = useState<WorkoutExerciseLog[]>([]);
  const [sessionDuration, setSessionDuration] = useState(55);
  const [restSec, setRestSec] = useState(0);
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState(3);
  const [newExReps, setNewExReps] = useState('10-12');
  const [splitNameEdit, setSplitNameEdit] = useState('');

  // Supplement modal
  const [supModal, setSupModal] = useState(false);
  const [supName, setSupName] = useState('');
  const [supKind, setSupKind] = useState<SupplementKind>('vitamin');
  const [supDose, setSupDose] = useState('');
  const [supSlot, setSupSlot] = useState<SupplementSlot>('morning');
  const [supTime, setSupTime] = useState('09:00');
  const [supStock, setSupStock] = useState('30');
  const [supNotes, setSupNotes] = useState('');
  const [supReminder, setSupReminder] = useState(true);

  // Sleep Tracker form (Bedtime + Wake-up time + Duration + Quality — Phase 4!)
  const existingSleep = vault.sleepLogs[today];
  const [bedtime, setBedtime] = useState<string>(existingSleep?.bedtime ?? '23:30');
  const [wakeTime, setWakeTime] = useState<string>(existingSleep?.wakeTime ?? '07:00');
  const [sleepHours, setSleepHours] = useState<number>(
    existingSleep?.hours ?? vault.settings.sleepGoalHours
  );
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(
    existingSleep?.quality ?? 4
  );
  const [sleepSavedMsg, setSleepSavedMsg] = useState('');

  // Keep sleep form synced if profile switches
  useEffect(() => {
    const entry = vault.sleepLogs[today];
    if (entry) {
      setSleepHours(entry.hours);
      setSleepQuality(entry.quality);
      if (entry.bedtime) setBedtime(entry.bedtime);
      if (entry.wakeTime) setWakeTime(entry.wakeTime);
    }
  }, [today, vault.sleepLogs]);

  // Habits CRUD state
  const [habitTitle, setHabitTitle] = useState('');
  const [habitColor, setHabitColor] = useState<HabitItem['color']>('mint');
  const [habitTarget, setHabitTarget] = useState(7);
  const [habitErr, setHabitErr] = useState('');
  const [editHabitId, setEditHabitId] = useState<string | null>(null);
  const [editHabitName, setEditHabitName] = useState('');

  // Custom tracker add
  const [trackerLabel, setTrackerLabel] = useState('');
  const [trackerUnit, setTrackerUnit] = useState('times');
  const [trackerTarget, setTrackerTarget] = useState(1);

  useEffect(() => {
    if (restSec <= 0) return;
    const timer = setInterval(() => setRestSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [restSec]);

  const activeSplit = vault.workoutSplits.find((s) => s.dayOfWeek === selectedDay);
  const hasAnyGymExercise = vault.workoutSplits.some((s) => s.exercises.length > 0);

  const waterChart = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const key = offsetDateKey(i - 6);
        const d = new Date(`${key}T00:00:00`);
        const ml = Math.max(0, vault.waterLogs[key] ?? 0);
        return {
          key,
          lbl: isAr ? DAY_NAMES_AR[d.getDay()].replace(/^ال/, '') : DAY_NAMES_EN[d.getDay()].slice(0, 2),
          ml,
          liters: Number((ml / 1000).toFixed(2)),
          isToday: i === 6,
        };
      }),
    [vault.waterLogs, isAr]
  );

  const weeklyWaterTotalMl = useMemo(
    () => waterChart.reduce((sum, d) => sum + d.ml, 0),
    [waterChart]
  );

  const sleepChart = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const key = offsetDateKey(i - 6);
        const d = new Date(`${key}T00:00:00`);
        return {
          key,
          lbl: isAr ? DAY_NAMES_AR[d.getDay()].replace(/^ال/, '') : DAY_NAMES_EN[d.getDay()].slice(0, 2),
          hours: vault.sleepLogs[key]?.hours ?? 0,
          isToday: i === 6,
        };
      }),
    [vault.sleepLogs, isAr]
  );

  const weeklyLoggedSleeps = sleepChart.filter((d) => d.hours > 0);
  const weeklySleepAvg =
    weeklyLoggedSleeps.length > 0
      ? Number(
          (
            weeklyLoggedSleeps.reduce((s, d) => s + d.hours, 0) /
            weeklyLoggedSleeps.length
          ).toFixed(1)
        )
      : 0;

  const handleTimesChanged = (nextBed: string, nextWake: string) => {
    setBedtime(nextBed);
    setWakeTime(nextWake);
    const computed = calculateSleepHoursFromTimes(nextBed, nextWake);
    if (computed !== null && computed > 0 && computed <= 16) {
      setSleepHours(Number((Math.round(computed * 4) / 4).toFixed(2)));
    }
  };

  const handleSaveSleep = () => {
    const clampedHours = Math.max(0.5, Math.min(18, Number(sleepHours) || 0));
    onUpdate((prev) => ({
      ...prev,
      sleepLogs: {
        ...prev.sleepLogs,
        [today]: {
          hours: clampedHours,
          quality: sleepQuality,
          bedtime,
          wakeTime,
        },
      },
    }));
    setSleepSavedMsg(isAr ? 'تم حفظ سجل النوم اليومي' : 'Sleep entry saved');
    setTimeout(() => setSleepSavedMsg(''), 2600);
  };

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    setHabitErr('');
    const clean = habitTitle.trim();
    if (!clean) return;
    if (vault.habits.some((h) => h.title.trim().toLowerCase() === clean.toLowerCase())) {
      setHabitErr(isAr ? 'هذه العادة مسجلة بالفعل.' : 'Duplicate habit title.');
      return;
    }
    onUpdate((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: uid('hab'),
          title: clean,
          color: habitColor,
          targetDaysPerWeek: habitTarget,
          history: {},
          createdAt: Date.now(),
        },
      ],
    }));
    setHabitTitle('');
  };

  const startSession = () => {
    if (!activeSplit) return;
    setLoggingSplitId(activeSplit.id);
    setSessionExercises(
      activeSplit.exercises.map((ex) => ({
        exerciseId: ex.id,
        name: ex.name,
        sets: Array.from({ length: ex.targetSets }, () => ({
          reps: 10,
          weightKg: ex.lastWeightKg ?? 0,
          done: false,
        })),
      }))
    );
  };

  const finishSession = () => {
    if (!activeSplit) return;
    onUpdate((prev) => ({
      ...prev,
      workoutSessions: [
        {
          id: uid('wrk'),
          date: today,
          splitName: activeSplit.name,
          durationMin: Math.max(5, sessionDuration),
          exercises: sessionExercises,
          completed: true,
        },
        ...prev.workoutSessions,
      ],
      workoutSplits: prev.workoutSplits.map((sp) => {
        if (sp.id !== activeSplit.id) return sp;
        return {
          ...sp,
          exercises: sp.exercises.map((ex) => {
            const logged = sessionExercises.find((l) => l.exerciseId === ex.id);
            const maxW = logged
              ? Math.max(...logged.sets.map((s) => s.weightKg), ex.lastWeightKg ?? 0)
              : ex.lastWeightKg;
            return { ...ex, lastWeightKg: maxW };
          }),
        };
      }),
    }));
    setLoggingSplitId(null);
  };

  const handleAddSupplement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const item: SupplementItem = {
      id: uid('sup'),
      name: supName.trim(),
      kind: supKind,
      dose: supDose.trim() || '1 dose',
      slot: supSlot,
      time: supTime,
      days: [0, 1, 2, 3, 4, 5, 6],
      stock: supStock.trim() === '' ? null : Math.max(0, Number(supStock) || 0),
      lowStockThreshold: 7,
      notes: supNotes.trim() || undefined,
      reminderEnabled: supReminder,
      active: true,
      logs: {},
    };
    onUpdate((prev) => ({ ...prev, supplements: [...prev.supplements, item] }));
    setSupModal(false);
    setSupName('');
    setSupDose('');
    setSupNotes('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-3.5 sm:px-5 pb-12 pt-2 space-y-4"
    >
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{t.health.title}</h1>
        <div className="flex flex-wrap p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] gap-1">
          {[
            { id: 'hydration' as const, icon: Droplets, label: t.health.hydrationTab },
            { id: 'habits' as const, icon: Flame, label: isAr ? 'العادات والسجل' : 'Habits & Streaks' },
            { id: 'gym' as const, icon: Dumbbell, label: t.health.gymTab },
            { id: 'supplements' as const, icon: Pill, label: t.health.supplementsTab },
          ].map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                tab === id ? 'bg-[var(--accent)] text-white shadow-sm' : 'hover:bg-[var(--surface-hover)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.9} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: WATER & SLEEP TRACKERS (Multi-unit Water + Bedtime/Wake-up Sleep + Weekly Summaries) */}
      {tab === 'hydration' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-4">
            <WaterWidget
              title={t.today.waterTitle}
              currentMl={vault.waterLogs[today] ?? 0}
              goalMl={vault.settings.waterGoalMl}
              cupMl={vault.settings.waterCupMl}
              unit={vault.settings.waterUnit ?? 'ml'}
              isAr={isAr}
              weeklyTotalMl={weeklyWaterTotalMl}
              onChange={(nextMl) =>
                onUpdate((prev) => ({
                  ...prev,
                  waterLogs: { ...prev.waterLogs, [today]: Math.max(0, nextMl) },
                }))
              }
              onUnitChange={(u: WaterUnit) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, waterUnit: u },
                }))
              }
              onGoalChange={(nextGoalMl) =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, waterGoalMl: nextGoalMl },
                }))
              }
            />

            <div className="glass-card p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'استهلاك الماء خلال 7 أيام (لتر)' : '7-Day Hydration Summary (Liters)'}
                </span>
                <span className="tabular text-sky-400">
                  {(weeklyWaterTotalMl / 1000).toFixed(1)} L {isAr ? 'إجمالي' : 'total'}
                </span>
              </div>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={waterChart}>
                    <XAxis dataKey="lbl" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: 'none', fontSize: 12 }} />
                    <Bar dataKey="liters" name="Liters" radius={[8, 8, 2, 2]} maxBarSize={32}>
                      {waterChart.map((d) => (
                        <Cell key={d.key} fill={d.isToday ? '#0ea5e9' : 'rgba(56,189,248,0.45)'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="glass-card p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  <Moon className="w-4 h-4 text-indigo-400" strokeWidth={1.9} />
                  <span>{t.today.sleepTitle}</span>
                </div>
                {sleepSavedMsg && (
                  <span className="text-xs font-semibold text-emerald-400">{sleepSavedMsg}</span>
                )}
              </div>

              {/* Bedtime & Wake-up Time Inputs (Phase 4 Requirement!) */}
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs space-y-1 block">
                  <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    {isAr ? 'وقت النوم' : 'Bedtime'}
                  </span>
                  <input
                    type="time"
                    value={bedtime}
                    onChange={(e) => handleTimesChanged(e.target.value, wakeTime)}
                    className="glass-input w-full px-3 py-2 text-sm tabular"
                  />
                </label>
                <label className="text-xs space-y-1 block">
                  <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    {isAr ? 'وقت الاستيقاظ' : 'Wake-up time'}
                  </span>
                  <input
                    type="time"
                    value={wakeTime}
                    onChange={(e) => handleTimesChanged(bedtime, e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm tabular"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    {isAr ? 'المدة الإجمالية' : 'Calculated / adjusted duration'}
                  </span>
                  <span className="tabular font-bold text-lg text-amber-400">{sleepHours}h</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={0.25}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {t.health.quality}:
                </span>
                <div className="flex gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setSleepQuality(q)}
                      className={`w-8 h-8 rounded-full text-xs font-bold transition cursor-pointer ${
                        sleepQuality === q ? 'bg-amber-500 text-slate-950' : 'bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveSleep}
                className="w-full min-h-[42px] py-2 rounded-xl text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 transition cursor-pointer"
              >
                {t.health.logSleep}
              </button>

              <div className="pt-2 border-t border-[var(--glass-border)] flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                <span>{isAr ? 'متوسط النوم (7 أيام)' : '7-day sleep average'}</span>
                <span className="tabular font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  {weeklySleepAvg > 0 ? `${weeklySleepAvg}h / night` : isAr ? 'لا توجد سجلات بعد' : 'No logs yet'}
                </span>
              </div>
            </div>

            <div className="glass-card p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'ساعات النوم خلال 7 أيام' : '7-Day Sleep Duration (Hours)'}
                </span>
                <span className="tabular text-amber-400">
                  {isAr ? 'الهدف' : 'Goal'}: {vault.settings.sleepGoalHours}h
                </span>
              </div>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sleepChart}>
                    <XAxis dataKey="lbl" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: 'none', fontSize: 12 }} />
                    <Bar dataKey="hours" name="Hours" radius={[8, 8, 2, 2]} maxBarSize={32}>
                      {sleepChart.map((d) => (
                        <Cell key={d.key} fill={d.isToday ? '#f59e0b' : 'rgba(245,158,11,0.45)'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HABIT TRACKER WITH FULL EDIT, DELETE & 28-DAY CALENDAR HISTORY */}
      {tab === 'habits' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateHabit} className="glass-card p-4 space-y-2.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {isAr ? 'إضافة عادة مخصصة جديدة' : 'Create a custom habit'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder={isAr ? 'مثال: قراءة 20 دقيقة، مشي 8000 خطوة...' : 'e.g. Read 20 minutes, Morning walk...'}
                className="glass-input flex-1 min-w-[200px] px-3.5 py-2 text-sm min-h-[42px]"
                required
              />
              <select
                value={habitTarget}
                onChange={(e) => setHabitTarget(Number(e.target.value))}
                className="glass-input px-3 py-2 text-xs min-h-[42px]"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {d} {isAr ? 'أيام / أسبوع' : 'days / week'}
                  </option>
                ))}
              </select>
              <select
                value={habitColor}
                onChange={(e) => setHabitColor(e.target.value as HabitItem['color'])}
                className="glass-input px-3 py-2 text-xs min-h-[42px]"
              >
                <option value="mint">Emerald</option>
                <option value="sky">Sky</option>
                <option value="amber">Amber</option>
                <option value="lavender">Violet</option>
                <option value="coral">Rose</option>
                <option value="slate">Cyan</option>
              </select>
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Plus className="w-4 h-4" />
                <span>{t.common.add}</span>
              </button>
            </div>
            {habitErr && <div className="text-xs text-rose-400">{habitErr}</div>}
          </form>

          {vault.habits.length === 0 ? (
            <div className="glass-card p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              {isAr
                ? 'لا توجد عادات مضافة بعد — أنشئ عادتك الأولى بالأعلى لمتابعة السلاسل وسجل الـ 28 يوماً.'
                : 'No habits created yet — add your first custom habit above to track streaks and calendar history.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {vault.habits.map((h) => {
                const doneToday = Boolean(h.history[today]);
                const streak = computeStreak(h.history, today);
                const label = isAr && h.titleAr ? h.titleAr : h.title;
                return (
                  <div key={h.id} className="glass-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      {editHabitId === h.id ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editHabitName}
                            onChange={(e) => setEditHabitName(e.target.value)}
                            className="glass-input flex-1 px-2.5 py-1 text-sm"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (editHabitName.trim()) {
                                onUpdate((prev) => ({
                                  ...prev,
                                  habits: prev.habits.map((x) =>
                                    x.id === h.id ? { ...x, title: editHabitName.trim() } : x
                                  ),
                                }));
                              }
                              setEditHabitId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white cursor-pointer"
                            style={{ background: 'var(--accent)' }}
                          >
                            {t.common.save}
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold truncate">{label}</h3>
                          <div className="text-[11px] tabular" style={{ color: 'var(--ink-muted)' }}>
                            {isAr ? 'الهدف الأسبوعي:' : 'Target:'} {h.targetDaysPerWeek}d/wk ·{' '}
                            <span className="text-amber-400 font-semibold">
                              {isAr ? `السلسلة: ${streak} يوم` : `${streak} day streak`}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              habits: prev.habits.map((x) =>
                                x.id === h.id
                                  ? { ...x, history: { ...x.history, [today]: !doneToday } }
                                  : x
                              ),
                            }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            doneToday
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{doneToday ? t.common.done : t.common.today}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditHabitId(h.id);
                            setEditHabitName(label);
                          }}
                          aria-label={`${t.common.edit} ${label}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              habits: prev.habits.filter((x) => x.id !== h.id),
                            }))
                          }
                          aria-label={`${t.common.delete} ${label}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 28-Day Calendar History Grid */}
                    <div className="grid grid-cols-7 gap-1 pt-1">
                      {Array.from({ length: 28 }, (_, i) => {
                        const dKey = offsetDateKey(i - 27);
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
                            className={`py-1.5 rounded-md text-[10px] font-semibold tabular border transition cursor-pointer ${
                              checked
                                ? 'bg-emerald-500 text-slate-950 border-transparent'
                                : 'bg-[var(--surface-subtle)] border-transparent text-[var(--ink-muted)]'
                            }`}
                          >
                            {dKey.slice(8)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GYM & WORKOUTS (Clean by default + Optional Template Loader) */}
      {tab === 'gym' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 glass-card p-4 space-y-4">
            {!hasAnyGymExercise && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {isAr
                    ? 'جدول التمرين فارغ ونظيف — يمكنك بناء جدولك الخاص أو تحميل قالب Push/Pull/Legs جاهز.'
                    : 'Your weekly split is clean — build your own workout days below or load a starter Push/Pull/Legs split.'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      workoutSplits: createSampleGymSplits(),
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تحميل قالب PPL' : 'Load PPL Template'}</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {vault.workoutSplits.map((sp) => {
                const active = sp.dayOfWeek === selectedDay;
                const dName = isAr ? DAY_NAMES_AR[sp.dayOfWeek] : DAY_NAMES_EN[sp.dayOfWeek];
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSelectedDay(sp.dayOfWeek);
                      setLoggingSplitId(null);
                      setSplitNameEdit('');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-white border-transparent shadow-sm'
                        : 'bg-[var(--surface-subtle)] border-transparent hover:border-[var(--glass-border)]'
                    }`}
                  >
                    {dName} · {sp.isRest ? (isAr ? 'راحة' : 'Rest') : sp.name}
                  </button>
                );
              })}
            </div>

            {activeSplit && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={splitNameEdit || (isAr && activeSplit.nameAr ? activeSplit.nameAr : activeSplit.name)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setSplitNameEdit(v);
                        onUpdate((prev) => ({
                          ...prev,
                          workoutSplits: prev.workoutSplits.map((sp) =>
                            sp.id === activeSplit.id ? { ...sp, name: v, nameAr: isAr ? v : sp.nameAr } : sp
                          ),
                        }));
                      }}
                      aria-label={isAr ? 'اسم يوم التمرين' : 'Workout day title'}
                      className="bg-transparent font-bold text-lg outline-none border-b border-transparent focus:border-[var(--accent)]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          workoutSplits: prev.workoutSplits.map((sp) =>
                            sp.id === activeSplit.id ? { ...sp, isRest: !sp.isRest } : sp
                          ),
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] cursor-pointer"
                    >
                      {activeSplit.isRest
                        ? isAr
                          ? 'تحويل ليوم تمرين'
                          : 'Make Workout Day'
                        : isAr
                        ? 'تحويل لراحة'
                        : 'Mark Rest'}
                    </button>
                    {!activeSplit.isRest && activeSplit.exercises.length > 0 && !loggingSplitId && (
                      <button
                        type="button"
                        onClick={startSession}
                        className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                        style={{ background: 'var(--accent)' }}
                      >
                        <Play className="w-3.5 h-3.5" />
                        {t.health.logSession}
                      </button>
                    )}
                  </div>
                </div>

                {!activeSplit.isRest && loggingSplitId === activeSplit.id ? (
                  <div className="space-y-3 pt-2 border-t border-[var(--glass-border)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span>Duration:</span>
                        <input
                          type="number"
                          min={5}
                          max={300}
                          className="glass-input w-16 px-2 py-1 text-xs tabular"
                          value={sessionDuration}
                          onChange={(e) => setSessionDuration(Math.max(5, Number(e.target.value) || 5))}
                        />
                        <span>min</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Timer className="w-4 h-4 text-amber-500" />
                        <span className="tabular font-bold text-sm">
                          {restSec > 0
                            ? `${Math.floor(restSec / 60)}:${String(restSec % 60).padStart(2, '0')}`
                            : '0:00'}
                        </span>
                        {[60, 90, 120].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setRestSec(s)}
                            className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
                          >
                            {s}s
                          </button>
                        ))}
                        {restSec > 0 && (
                          <button type="button" onClick={() => setRestSec(0)} className="p-1 cursor-pointer">
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {sessionExercises.map((ex, exIdx) => (
                      <div key={ex.exerciseId} className="p-3 rounded-2xl bg-[var(--surface-subtle)] space-y-2">
                        <div className="text-sm font-bold">{ex.name}</div>
                        <div className="space-y-1.5">
                          {ex.sets.map((st, setIdx) => (
                            <div key={setIdx} className="flex items-center gap-2 text-xs">
                              <span className="w-12 font-semibold tabular opacity-70">Set {setIdx + 1}</span>
                              <input
                                type="number"
                                min={0}
                                className="glass-input w-20 px-2 py-1 text-xs tabular"
                                value={st.weightKg}
                                onChange={(e) => {
                                  const next = [...sessionExercises];
                                  next[exIdx].sets[setIdx].weightKg = Math.max(0, Number(e.target.value) || 0);
                                  setSessionExercises(next);
                                }}
                              />
                              <span className="opacity-60">kg ×</span>
                              <input
                                type="number"
                                min={1}
                                className="glass-input w-16 px-2 py-1 text-xs tabular"
                                value={st.reps}
                                onChange={(e) => {
                                  const next = [...sessionExercises];
                                  next[exIdx].sets[setIdx].reps = Math.max(1, Number(e.target.value) || 1);
                                  setSessionExercises(next);
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...sessionExercises];
                                  next[exIdx].sets[setIdx].done = !st.done;
                                  setSessionExercises(next);
                                  if (!st.done) setRestSec(90);
                                }}
                                className={`ms-auto w-7 h-7 rounded-full flex items-center justify-center border transition cursor-pointer ${
                                  st.done
                                    ? 'bg-emerald-500 border-emerald-500 text-white'
                                    : 'border-slate-400/50'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={finishSession}
                        className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                      >
                        {t.health.finishSession}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoggingSplitId(null)}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[var(--surface-subtle)] cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  !activeSplit.isRest && (
                    <div className="space-y-2">
                      {activeSplit.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-subtle)]"
                        >
                          <div>
                            <div className="text-sm font-semibold">{ex.name}</div>
                            <div className="text-xs tabular" style={{ color: 'var(--ink-muted)' }}>
                              {ex.targetSets} sets × {ex.targetReps}
                              {ex.lastWeightKg ? ` · Last: ${ex.lastWeightKg} kg` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                workoutSplits: prev.workoutSplits.map((sp) =>
                                  sp.id === activeSplit.id
                                    ? { ...sp, exercises: sp.exercises.filter((x) => x.id !== ex.id) }
                                    : sp
                                ),
                              }))
                            }
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newExName.trim()) return;
                          onUpdate((prev) => ({
                            ...prev,
                            workoutSplits: prev.workoutSplits.map((sp) =>
                              sp.id === activeSplit.id
                                ? {
                                    ...sp,
                                    exercises: [
                                      ...sp.exercises,
                                      {
                                        id: uid('ex'),
                                        name: newExName.trim(),
                                        targetSets: Math.max(1, newExSets),
                                        targetReps: newExReps || '10',
                                      },
                                    ],
                                  }
                                : sp
                            ),
                          }));
                          setNewExName('');
                        }}
                        className="flex flex-wrap gap-2 pt-2"
                      >
                        <input
                          type="text"
                          className="glass-input flex-1 min-w-[160px] px-3 py-2 text-xs"
                          placeholder={t.health.addExercise}
                          value={newExName}
                          onChange={(e) => setNewExName(e.target.value)}
                        />
                        <input
                          type="number"
                          min={1}
                          max={20}
                          className="glass-input w-16 px-2 py-2 text-xs tabular"
                          value={newExSets}
                          onChange={(e) => setNewExSets(Math.max(1, Number(e.target.value) || 1))}
                        />
                        <input
                          type="text"
                          className="glass-input w-20 px-2 py-2 text-xs tabular"
                          value={newExReps}
                          onChange={(e) => setNewExReps(e.target.value)}
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                          style={{ background: 'var(--accent)' }}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="glass-card p-4">
              <div className="text-xs font-semibold mb-3" style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? 'آخر التمارين المسجلة' : 'Recent Sessions'}
              </div>
              {vault.workoutSessions.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.common.noItems}</p>
              ) : (
                <div className="space-y-2">
                  {vault.workoutSessions.slice(0, 10).map((s) => (
                    <div
                      key={s.id}
                      className="p-2.5 rounded-xl bg-[var(--surface-subtle)] flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold">{s.splitName}</div>
                        <div className="tabular text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {s.date} · {s.durationMin}m · {s.exercises.length} exercises
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            workoutSessions: prev.workoutSessions.filter((x) => x.id !== s.id),
                          }))
                        }
                        aria-label={t.common.delete}
                        className="p-1 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-card p-4 space-y-3">
              <div className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {t.health.customTrackersTitle}
              </div>
              {vault.customTrackers.map((tr) => {
                const cur = tr.logs[today] ?? 0;
                return (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-subtle)]"
                  >
                    <div>
                      <div className="text-xs font-semibold">{tr.label}</div>
                      <div className="tabular text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        {cur} / {tr.dailyTarget} {tr.unit}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customTrackers: prev.customTrackers.map((x) =>
                              x.id === tr.id ? { ...x, logs: { ...x.logs, [today]: cur + 1 } } : x
                            ),
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-white cursor-pointer"
                        style={{ background: 'var(--accent)' }}
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customTrackers: prev.customTrackers.filter((x) => x.id !== tr.id),
                          }))
                        }
                        className="p-1 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!trackerLabel.trim()) return;
                  onUpdate((prev) => ({
                    ...prev,
                    customTrackers: [
                      ...prev.customTrackers,
                      {
                        id: uid('trk'),
                        label: trackerLabel.trim(),
                        unit: trackerUnit,
                        dailyTarget: Math.max(1, trackerTarget || 1),
                        logs: {},
                      },
                    ],
                  }));
                  setTrackerLabel('');
                }}
                className="flex flex-wrap gap-1.5"
              >
                <input
                  type="text"
                  className="glass-input flex-1 min-w-[120px] px-2.5 py-1.5 text-xs"
                  placeholder={isAr ? 'متابعة مخصصة...' : 'e.g. Steps / Protein'}
                  value={trackerLabel}
                  onChange={(e) => setTrackerLabel(e.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  className="glass-input w-14 px-2 py-1.5 text-xs tabular"
                  value={trackerTarget}
                  onChange={(e) => setTrackerTarget(Math.max(1, Number(e.target.value) || 1))}
                />
                <input
                  type="text"
                  className="glass-input w-16 px-2 py-1.5 text-xs"
                  value={trackerUnit}
                  onChange={(e) => setTrackerUnit(e.target.value)}
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-xl text-white text-xs cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SUPPLEMENTS, VITAMINS & MEDICATIONS */}
      {tab === 'supplements' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSupModal(true)}
              className="px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              {t.health.addSupplement}
            </button>
          </div>

          {vault.supplements.length === 0 ? (
            <div className="glass-card p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              {isAr
                ? 'لا توجد فيتامينات أو مكملات مضافة بعد — اضغط "إضافة صنف" لتتبع الجرعات والمخزون.'
                : 'No vitamins, supplements, or medications added yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vault.supplements.map((sup) => {
                const taken = Boolean(sup.logs[today]);
                const lowStock = sup.stock !== null && sup.stock <= sup.lowStockThreshold;
                const badgeColor =
                  sup.kind === 'medication'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : sup.kind === 'vitamin'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300';

                return (
                  <div key={sup.id} className="glass-card p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full uppercase mb-1.5 ${badgeColor}`}>
                          {t.health[sup.kind]}
                        </span>
                        <h3 className="text-base font-bold leading-snug">{sup.name}</h3>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                          {sup.dose} · {t.health[sup.slot]} · <span className="tabular">{sup.time}</span>
                        </div>
                        {sup.notes && (
                          <div className="text-[11px] mt-1" style={{ color: 'var(--ink-muted)' }}>
                            {sup.notes}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            supplements: prev.supplements.filter((x) => x.id !== sup.id),
                          }))
                        }
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--glass-border)]">
                      <div className="text-[11px]">
                        {sup.stock !== null && (
                          <span className={`tabular font-semibold ${lowStock ? 'text-rose-500' : ''}`}>
                            {t.health.stock}: {sup.stock}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            supplements: prev.supplements.map((x) => {
                              if (x.id !== sup.id) return x;
                              const nextTaken = !x.logs[today];
                              const nextStock =
                                x.stock === null ? null : Math.max(0, x.stock + (nextTaken ? -1 : 1));
                              return { ...x, stock: nextStock, logs: { ...x.logs, [today]: nextTaken } };
                            }),
                          }))
                        }
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                          taken
                            ? 'bg-emerald-500 text-white'
                            : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {taken ? t.health.taken : t.common.done}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <Modal open={supModal} title={t.health.addSupplement} onClose={() => setSupModal(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleAddSupplement} className="space-y-3">
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-sm"
            placeholder="e.g. Omega-3, Vitamin D3, Prescriptions..."
            value={supName}
            onChange={(e) => setSupName(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              className="glass-input px-3 py-2 text-xs"
              value={supKind}
              onChange={(e) => setSupKind(e.target.value as SupplementKind)}
            >
              <option value="vitamin">{t.health.vitamin}</option>
              <option value="supplement">{t.health.supplement}</option>
              <option value="medication">{t.health.medication}</option>
            </select>
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs"
              placeholder={t.health.dose}
              value={supDose}
              onChange={(e) => setSupDose(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <select
              className="glass-input px-2.5 py-2 text-xs"
              value={supSlot}
              onChange={(e) => setSupSlot(e.target.value as SupplementSlot)}
            >
              {(['morning', 'preworkout', 'postworkout', 'afternoon', 'evening', 'bedtime'] as const).map(
                (sl) => (
                  <option key={sl} value={sl}>
                    {t.health[sl]}
                  </option>
                )
              )}
            </select>
            <input
              type="time"
              className="glass-input px-2.5 py-2 text-xs"
              value={supTime}
              onChange={(e) => setSupTime(e.target.value)}
            />
            <input
              type="number"
              min={0}
              className="glass-input px-2.5 py-2 text-xs tabular"
              placeholder="Stock"
              value={supStock}
              onChange={(e) => setSupStock(e.target.value)}
            />
          </div>
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-xs"
            placeholder="Notes (e.g. Take with food)"
            value={supNotes}
            onChange={(e) => setSupNotes(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={supReminder}
              onChange={(e) => setSupReminder(e.target.checked)}
            />
            <span>Remind me at scheduled time</span>
          </label>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
