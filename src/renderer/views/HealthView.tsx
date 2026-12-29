import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Dumbbell,
  Droplets,
  Moon,
  Pill,
  Plus,
  Timer,
  Trash2,
  Play,
  RotateCcw,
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
  SupplementItem,
  SupplementKind,
  SupplementSlot,
  VaultData,
  WorkoutExerciseLog,
} from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, getT } from '@shared/i18n';
import { offsetDateKey, todayKey, uid } from '@shared/defaults';
import { WaterWidget } from '../components/WaterWidget';
import { Modal } from '../components/Modal';

interface HealthViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

export const HealthView: React.FC<HealthViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();
  const dow = new Date().getDay();

  const [tab, setTab] = useState<'gym' | 'supplements' | 'hydration'>('gym');
  const [selectedDay, setSelectedDay] = useState(dow);

  // Workout logger
  const [loggingSplitId, setLoggingSplitId] = useState<string | null>(null);
  const [sessionExercises, setSessionExercises] = useState<WorkoutExerciseLog[]>([]);
  const [sessionDuration, setSessionDuration] = useState(55);
  const [restSec, setRestSec] = useState(0);
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState(3);
  const [newExReps, setNewExReps] = useState('10-12');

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

  // Sleep form
  const [sleepHours, setSleepHours] = useState<number>(vault.sleepLogs[today]?.hours ?? vault.settings.sleepGoalHours);
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(vault.sleepLogs[today]?.quality ?? 4);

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

  const waterChart = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const key = offsetDateKey(i - 6);
        const d = new Date(`${key}T00:00:00`);
        return {
          key,
          lbl: isAr ? DAY_NAMES_AR[d.getDay()].slice(0, 3) : DAY_NAMES_EN[d.getDay()].slice(0, 2),
          liters: Number(((vault.waterLogs[key] ?? 0) / 1000).toFixed(2)),
          isToday: i === 6,
        };
      }),
    [vault.waterLogs, isAr]
  );

  const sleepChart = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const key = offsetDateKey(i - 6);
        const d = new Date(`${key}T00:00:00`);
        return {
          key,
          lbl: isAr ? DAY_NAMES_AR[d.getDay()].slice(0, 3) : DAY_NAMES_EN[d.getDay()].slice(0, 2),
          hours: vault.sleepLogs[key]?.hours ?? 0,
          isToday: i === 6,
        };
      }),
    [vault.sleepLogs, isAr]
  );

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
          durationMin: sessionDuration,
          exercises: sessionExercises,
          completed: true,
        },
        ...prev.workoutSessions,
      ],
      // Save latest weights back onto split templates
      workoutSplits: prev.workoutSplits.map((sp) => {
        if (sp.id !== activeSplit.id) return sp;
        return {
          ...sp,
          exercises: sp.exercises.map((ex) => {
            const logged = sessionExercises.find((l) => l.exerciseId === ex.id);
            const maxW = logged ? Math.max(...logged.sets.map((s) => s.weightKg), ex.lastWeightKg ?? 0) : ex.lastWeightKg;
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
      stock: supStock.trim() === '' ? null : Math.max(0, Number(supStock)),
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
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t.health.title}</h1>
        <div className="flex p-1 rounded-full bg-[var(--surface-subtle)] gap-1">
          {[
            { id: 'gym' as const, icon: Dumbbell, label: t.health.gymTab },
            { id: 'supplements' as const, icon: Pill, label: t.health.supplementsTab },
            { id: 'hydration' as const, icon: Droplets, label: t.health.hydrationTab },
          ].map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                tab === id ? 'bg-[var(--accent)] text-white shadow-sm' : ''
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {tab === 'gym' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Split selector & exercises */}
          <div className="lg:col-span-8 glass-card p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {vault.workoutSplits.map((sp) => {
                const active = sp.dayOfWeek === selectedDay;
                const dName = isAr ? DAY_NAMES_AR[sp.dayOfWeek] : DAY_NAMES_EN[sp.dayOfWeek];
                return (
                  <button
                    key={sp.id}
                    onClick={() => { setSelectedDay(sp.dayOfWeek); setLoggingSplitId(null); }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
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
                  <div>
                    <h2 className="text-lg font-bold">
                      {isAr && activeSplit.nameAr ? activeSplit.nameAr : activeSplit.name}
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{activeSplit.focus}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          workoutSplits: prev.workoutSplits.map((sp) =>
                            sp.id === activeSplit.id ? { ...sp, isRest: !sp.isRest } : sp
                          ),
                        }))
                      }
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)]"
                    >
                      {activeSplit.isRest ? (isAr ? 'تحويل ليوم تمرين' : 'Make Workout Day') : (isAr ? 'تحويل لراحة' : 'Mark Rest')}
                    </button>
                    {!activeSplit.isRest && !loggingSplitId && (
                      <button
                        onClick={startSession}
                        className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5"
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
                          className="glass-input w-16 px-2 py-1 text-xs tabular"
                          value={sessionDuration}
                          onChange={(e) => setSessionDuration(Number(e.target.value))}
                        />
                        <span>min</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Timer className="w-4 h-4 text-amber-500" />
                        <span className="tabular font-bold text-sm">
                          {restSec > 0 ? `${Math.floor(restSec / 60)}:${String(restSec % 60).padStart(2, '0')}` : '0:00'}
                        </span>
                        {[60, 90, 120].map((s) => (
                          <button
                            key={s}
                            onClick={() => setRestSec(s)}
                            className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]"
                          >
                            {s}s
                          </button>
                        ))}
                        {restSec > 0 && (
                          <button onClick={() => setRestSec(0)} className="p-1">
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
                                className="glass-input w-20 px-2 py-1 text-xs tabular"
                                value={st.weightKg}
                                onChange={(e) => {
                                  const next = [...sessionExercises];
                                  next[exIdx].sets[setIdx].weightKg = Number(e.target.value);
                                  setSessionExercises(next);
                                }}
                              />
                              <span className="opacity-60">kg ×</span>
                              <input
                                type="number"
                                className="glass-input w-16 px-2 py-1 text-xs tabular"
                                value={st.reps}
                                onChange={(e) => {
                                  const next = [...sessionExercises];
                                  next[exIdx].sets[setIdx].reps = Number(e.target.value);
                                  setSessionExercises(next);
                                }}
                              />
                              <button
                                onClick={() => {
                                  const next = [...sessionExercises];
                                  next[exIdx].sets[setIdx].done = !st.done;
                                  setSessionExercises(next);
                                  if (!st.done) setRestSec(90);
                                }}
                                className={`ms-auto w-7 h-7 rounded-full flex items-center justify-center border transition ${
                                  st.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-400/50'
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
                        onClick={finishSession}
                        className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
                      >
                        {t.health.finishSession}
                      </button>
                      <button
                        onClick={() => setLoggingSplitId(null)}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-[var(--surface-subtle)]"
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
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500"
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
                                        targetSets: newExSets,
                                        targetReps: newExReps,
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
                          className="glass-input w-16 px-2 py-2 text-xs tabular"
                          value={newExSets}
                          onChange={(e) => setNewExSets(Number(e.target.value))}
                        />
                        <input
                          type="text"
                          className="glass-input w-20 px-2 py-2 text-xs tabular"
                          value={newExReps}
                          onChange={(e) => setNewExReps(e.target.value)}
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white"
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

          {/* Recent workout log + custom trackers */}
          <div className="lg:col-span-4 space-y-4">
            <div className="glass-card p-4">
              <div className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'آخر التمارين المسجلة' : 'Recent Sessions'}
              </div>
              {vault.workoutSessions.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.common.noItems}</p>
              ) : (
                <div className="space-y-2 max-h-[260px] scroll-area">
                  {vault.workoutSessions.slice(0, 10).map((s) => (
                    <div key={s.id} className="p-2.5 rounded-xl bg-[var(--surface-subtle)] flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold">{s.splitName}</div>
                        <div className="tabular text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {s.date} · {s.durationMin}m · {s.exercises.length} exercises
                        </div>
                      </div>
                      <span className="text-emerald-500 text-xs font-bold">✓</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Extra custom trackers */}
            <div className="glass-card p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                {t.health.customTrackersTitle}
              </div>
              {vault.customTrackers.map((tr) => {
                const cur = tr.logs[today] ?? 0;
                return (
                  <div key={tr.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-subtle)]">
                    <div>
                      <div className="text-xs font-semibold">{tr.label}</div>
                      <div className="tabular text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        {cur} / {tr.dailyTarget} {tr.unit}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customTrackers: prev.customTrackers.map((x) =>
                              x.id === tr.id
                                ? { ...x, logs: { ...x.logs, [today]: cur + 1 } }
                                : x
                            ),
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-white"
                        style={{ background: 'var(--accent)' }}
                      >
                        +1
                      </button>
                      <button
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customTrackers: prev.customTrackers.filter((x) => x.id !== tr.id),
                          }))
                        }
                        className="p-1 hover:text-rose-500"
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
                      { id: uid('trk'), label: trackerLabel.trim(), unit: trackerUnit, dailyTarget: trackerTarget, logs: {} },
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
                  className="glass-input w-14 px-2 py-1.5 text-xs tabular"
                  value={trackerTarget}
                  onChange={(e) => setTrackerTarget(Number(e.target.value))}
                />
                <input
                  type="text"
                  className="glass-input w-16 px-2 py-1.5 text-xs"
                  value={trackerUnit}
                  onChange={(e) => setTrackerUnit(e.target.value)}
                />
                <button type="submit" className="px-2.5 py-1.5 rounded-xl text-white text-xs" style={{ background: 'var(--accent)' }}>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {tab === 'supplements' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setSupModal(true)}
              className="px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow-sm"
              style={{ background: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              {t.health.addSupplement}
            </button>
          </div>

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
                        <div className="text-[11px] mt-1" style={{ color: 'var(--ink-muted)' }}>{sup.notes}</div>
                      )}
                    </div>
                    <button
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          supplements: prev.supplements.filter((x) => x.id !== sup.id),
                        }))
                      }
                      className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500"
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
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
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
        </div>
      )}

      {tab === 'hydration' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-4">
            <WaterWidget
              title={t.today.waterTitle}
              currentMl={vault.waterLogs[today] ?? 0}
              goalMl={vault.settings.waterGoalMl}
              cupMl={vault.settings.waterCupMl}
              onChange={(nextMl) =>
                onUpdate((prev) => ({
                  ...prev,
                  waterLogs: { ...prev.waterLogs, [today]: nextMl },
                }))
              }
            />
            <div className="glass-card p-4">
              <div className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--ink-muted)' }}>
                7-Day Water (Liters)
              </div>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={waterChart}>
                    <XAxis dataKey="lbl" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: 'none', fontSize: 12 }} />
                    <Bar dataKey="liters" radius={[8, 8, 2, 2]}>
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
            <div className="glass-card p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                <Moon className="w-4 h-4 text-indigo-400" />
                <span>{t.today.sleepTitle}</span>
              </div>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={2}
                  max={12}
                  step={0.5}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="flex-1 accent-amber-500"
                />
                <span className="tabular font-bold text-2xl w-16 text-end">{sleepHours}h</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--ink-secondary)' }}>{t.health.quality}:</span>
                <div className="flex gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => setSleepQuality(q)}
                      className={`w-8 h-8 rounded-full text-xs font-bold transition ${
                        sleepQuality === q ? 'bg-amber-500 text-white' : 'bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    sleepLogs: {
                      ...prev.sleepLogs,
                      [today]: { hours: sleepHours, quality: sleepQuality },
                    },
                  }))
                }
                className="w-full py-2 rounded-xl text-xs font-semibold text-white bg-amber-500 hover:bg-amber-600"
              >
                {t.health.logSleep}
              </button>
            </div>

            <div className="glass-card p-4">
              <div className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--ink-muted)' }}>
                7-Day Sleep (Hours)
              </div>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sleepChart}>
                    <XAxis dataKey="lbl" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: 'none', fontSize: 12 }} />
                    <Bar dataKey="hours" radius={[8, 8, 2, 2]}>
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

      <Modal open={supModal} title={t.health.addSupplement} onClose={() => setSupModal(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleAddSupplement} className="space-y-3">
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-sm"
            placeholder="e.g. Omega-3, Vitamin C, Prescriptions..."
            value={supName}
            onChange={(e) => setSupName(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select className="glass-input px-3 py-2 text-xs" value={supKind} onChange={(e) => setSupKind(e.target.value as SupplementKind)}>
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
            <select className="glass-input px-3 py-2 text-xs" value={supSlot} onChange={(e) => setSupSlot(e.target.value as SupplementSlot)}>
              <option value="morning">{t.health.morning}</option>
              <option value="preworkout">{t.health.preworkout}</option>
              <option value="postworkout">{t.health.postworkout}</option>
              <option value="afternoon">{t.health.afternoon}</option>
              <option value="evening">{t.health.evening}</option>
              <option value="bedtime">{t.health.bedtime}</option>
            </select>
            <input
              type="time"
              className="glass-input px-3 py-2 text-xs"
              value={supTime}
              onChange={(e) => setSupTime(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              className="glass-input px-3 py-2 text-xs tabular"
              placeholder={t.health.stock}
              value={supStock}
              onChange={(e) => setSupStock(e.target.value)}
            />
            <label className="flex items-center gap-2 text-xs px-2">
              <input type="checkbox" checked={supReminder} onChange={(e) => setSupReminder(e.target.checked)} />
              Reminder notification
            </label>
          </div>
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-xs"
            placeholder="Notes (e.g. with meal)"
            value={supNotes}
            onChange={(e) => setSupNotes(e.target.value)}
          />
          <button type="submit" className="w-full py-2.5 rounded-xl text-xs font-semibold text-white" style={{ background: 'var(--accent)' }}>
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
