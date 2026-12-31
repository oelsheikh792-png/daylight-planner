import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Timer, CheckCircle2, Sparkles } from 'lucide-react';
import type { VaultData } from '@shared/types';
import { todayKey } from '@shared/defaults';
import { Modal } from './Modal';
import { playNotificationSound } from '../utils/notificationsEngine';

interface FocusModeModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

export const FocusModeModal: React.FC<FocusModeModalProps> = ({
  open,
  onClose,
  vault,
  onUpdate,
}) => {
  const isAr = vault.settings.language === 'ar';
  const today = todayKey();

  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [focusMin, setFocusMin] = useState(25);
  const [breakMin, setBreakMin] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [targetExamId, setTargetExamId] = useState('');
  const [targetTaskId, setTargetTaskId] = useState('');
  const [justFinished, setJustFinished] = useState(false);

  const todayFocusTotal = vault.pomodoroLogs?.[today] ?? 0;
  const openTasks = vault.tasks.filter((t) => t.date === today && !t.completed);
  const upcomingExams = vault.exams.filter((e) => !e.completed);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playNotificationSound(vault.settings.notifications.soundPreset ?? 'chime');
          if (mode === 'focus') {
            setJustFinished(true);
            onUpdate((v) => ({
              ...v,
              pomodoroLogs: {
                ...(v.pomodoroLogs ?? {}),
                [today]: (v.pomodoroLogs?.[today] ?? 0) + focusMin,
              },
              exams: targetExamId
                ? v.exams.map((ex) =>
                    ex.id === targetExamId
                      ? { ...ex, studyMinutes: (ex.studyMinutes ?? 0) + focusMin }
                      : ex
                  )
                : v.exams,
            }));
            setMode('break');
            return breakMin * 60;
          } else {
            setMode('focus');
            return focusMin * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode, focusMin, breakMin, targetExamId, today, onUpdate, vault.settings.notifications.soundPreset]);

  const selectPreset = (f: number, b: number) => {
    setRunning(false);
    setJustFinished(false);
    setMode('focus');
    setFocusMin(f);
    setBreakMin(b);
    setSecondsLeft(f * 60);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isAr ? 'وضع التركيز وبومودورو' : 'Pomodoro & Focus Mode'}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div className="inline-flex gap-1.5">
            {[
              [25, 5, '25 / 5'],
              [50, 10, '50 / 10'],
              [15, 3, '15 / 3'],
            ].map(([f, b, lbl]) => (
              <button
                key={String(lbl)}
                type="button"
                onClick={() => selectPreset(Number(f), Number(b))}
                className={`px-3 py-1.5 rounded-lg font-semibold border transition cursor-pointer ${
                  focusMin === f && mode === 'focus'
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <span className="tabular font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300">
            {isAr ? `اليوم: ${todayFocusTotal} د` : `Today: ${todayFocusTotal}m`}
          </span>
        </div>

        {/* Circular / Monumental Countdown Display */}
        <div className="py-7 px-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 text-[11px] font-semibold">
            <Timer className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>
              {mode === 'focus'
                ? isAr
                  ? 'جلسة تركيز عميق'
                  : 'Deep Focus Session'
                : isAr
                ? 'استراحة قصيرة'
                : 'Recovery Break'}
            </span>
          </div>

          <div className="font-display tabular text-5xl sm:text-6xl font-bold tracking-tight py-1">
            {mm}:{ss}
          </div>

          {justFinished && (
            <div className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `أحسنت! تم تسجيل ${focusMin} دقيقة تركيز.`
                  : `Session complete — ${focusMin} minutes logged!`}
              </span>
            </div>
          )}

          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setJustFinished(false);
                setRunning((r) => !r);
              }}
              className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 shadow-md cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'ابدأ التركيز' : 'Start Focus'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft((mode === 'focus' ? focusMin : breakMin) * 60);
              }}
              aria-label={isAr ? 'إعادة ضبط المؤقت' : 'Reset timer'}
              className="min-h-[44px] w-11 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Link Focus Session to a Today Task or Upcoming Exam */}
        <div className="space-y-2.5">
          {openTasks.length > 0 && (
            <div className="space-y-1">
              <label className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? 'التركيز على مهمة اليوم (اختياري)' : 'Focus on a Today task (optional)'}
              </label>
              <div className="flex gap-2">
                <select
                  value={targetTaskId}
                  onChange={(e) => setTargetTaskId(e.target.value)}
                  className="glass-input flex-1 px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? '— بدون مهمة محددة —' : '— Select task —'}</option>
                  {openTasks.map((tk) => (
                    <option key={tk.id} value={tk.id}>
                      {tk.title}
                    </option>
                  ))}
                </select>
                {targetTaskId && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate((prev) => ({
                        ...prev,
                        tasks: prev.tasks.map((x) =>
                          x.id === targetTaskId ? { ...x, completed: true } : x
                        ),
                      }));
                      setTargetTaskId('');
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إنجاز' : 'Done'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {upcomingExams.length > 0 && (
            <label className="space-y-1 block">
              <span className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'ربط الجلسة بامتحان (تُضاف ساعات المذاكرة تلقائياً للتحليلات)'
                  : 'Log minutes toward an exam (auto-updates Study Analytics)'}
              </span>
              <select
                value={targetExamId}
                onChange={(e) => setTargetExamId(e.target.value)}
                className="glass-input w-full px-3 py-2 text-xs"
              >
                <option value="">{isAr ? '— مذاكرة عامة —' : '— General focus —'}</option>
                {upcomingExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.date})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
    </Modal>
  );
};
