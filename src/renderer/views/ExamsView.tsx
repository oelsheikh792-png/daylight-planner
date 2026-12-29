import React, { useEffect, useMemo, useState } from 'react';
import {
  FileCheck2,
  Plus,
  Trash2,
  Edit3,
  MapPin,
  Clock,
  ClipboardPaste,
  Flame,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { ExamItem, ExamType, VaultData } from '@shared/types';
import { getT } from '@shared/i18n';
import { todayKey, uid } from '@shared/defaults';
import { Modal } from '../components/Modal';
import {
  AnimatedNumber,
  BurstCheck,
  ShimmerButton,
  StaggerCard,
  StaggerPage,
} from '../components/MotionPrimitives';

interface ExamsViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

function getCountdownParts(date: string, startTime: string, nowTs: number) {
  const target = new Date(`${date}T${startTime || '09:00'}:00`).getTime();
  const diff = Math.max(0, target - nowTs);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  return { days, hours, minutes, isPast: target <= nowTs };
}

export const ExamsView: React.FC<ExamsViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [nowTs, setNowTs] = useState(Date.now());
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'done'>('all');
  const [editing, setEditing] = useState<ExamItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [inlineTopic, setInlineTopic] = useState<Record<string, string>>({});

  // Form fields
  const [fCourseId, setFCourseId] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fType, setFType] = useState<ExamType>('final');
  const [fDate, setFDate] = useState(today);
  const [fStart, setFStart] = useState('09:00');
  const [fEnd, setFEnd] = useState('12:00');
  const [fRoom, setFRoom] = useState('');
  const [fSeat, setFSeat] = useState('');
  const [fTopics, setFTopics] = useState('');
  const [fNotes, setFNotes] = useState('');

  // Keep live countdown ticking cleanly every 30s
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const sortedAll = useMemo(
    () =>
      [...vault.exams].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
      }),
    [vault.exams]
  );

  const upcoming = sortedAll.filter((e) => !e.completed);
  const completedCount = sortedAll.length - upcoming.length;
  const nextExam = upcoming[0] ?? null;
  const nextCd = nextExam ? getCountdownParts(nextExam.date, nextExam.startTime, nowTs) : null;

  const totalTopics = sortedAll.reduce((acc, e) => acc + e.topics.length, 0);
  const doneTopics = sortedAll.reduce((acc, e) => acc + e.topics.filter((tp) => tp.done).length, 0);
  const revisionPct = totalTopics > 0 ? Math.round((doneTopics / totalTopics) * 100) : 0;
  const totalStudyHours = sortedAll.reduce((acc, e) => acc + (e.studyMinutes ?? 0), 0) / 60;

  const visibleExams = sortedAll.filter((e) => {
    if (filter === 'upcoming') return !e.completed;
    if (filter === 'done') return e.completed;
    return true;
  });

  const openAdd = () => {
    setEditing(null);
    setFCourseId('');
    setFTitle('');
    setFType('final');
    setFDate(today);
    setFStart('09:00');
    setFEnd('12:00');
    setFRoom('');
    setFSeat('');
    setFTopics('');
    setFNotes('');
    setModalOpen(true);
  };

  const openEdit = (ex: ExamItem) => {
    setEditing(ex);
    setFCourseId(ex.courseId);
    setFTitle(ex.title);
    setFType(ex.type);
    setFDate(ex.date);
    setFStart(ex.startTime);
    setFEnd(ex.endTime);
    setFRoom(ex.room);
    setFSeat(ex.seat ?? '');
    setFTopics(ex.topics.map((tp) => tp.text).join('\n'));
    setFNotes(ex.notes ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    const rawLines = fTopics.split('\n').map((s) => s.trim()).filter(Boolean);
    const existingMap = new Map(editing?.topics.map((tp) => [tp.text, tp.done]) ?? []);
    const topics = rawLines.map((text) => ({
      id: uid('top'),
      text,
      done: existingMap.get(text) ?? false,
    }));

    if (editing) {
      onUpdate((prev) => ({
        ...prev,
        exams: prev.exams.map((x) =>
          x.id === editing.id
            ? {
                ...x,
                courseId: fCourseId,
                title: fTitle.trim(),
                type: fType,
                date: fDate,
                startTime: fStart,
                endTime: fEnd,
                room: fRoom.trim(),
                seat: fSeat.trim() || undefined,
                topics,
                notes: fNotes.trim() || undefined,
              }
            : x
        ),
      }));
    } else {
      onUpdate((prev) => ({
        ...prev,
        exams: [
          ...prev.exams,
          {
            id: uid('exm'),
            courseId: fCourseId,
            title: fTitle.trim(),
            type: fType,
            date: fDate,
            startTime: fStart,
            endTime: fEnd,
            room: fRoom.trim(),
            seat: fSeat.trim() || undefined,
            topics,
            completed: false,
            notes: fNotes.trim() || undefined,
            studyMinutes: 0,
            confidence: 2,
          },
        ],
      }));
    }
    setModalOpen(false);
  };

  const handleBulkPaste = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = pasteText.split('\n').map((s) => s.trim()).filter(Boolean);
    const added: ExamItem[] = [];
    for (const line of lines) {
      const parts = line.split(/[|,;]/).map((s) => s.trim());
      if (!parts[0]) continue;
      added.push({
        id: uid('exm'),
        courseId: '',
        title: parts[0],
        type: 'final',
        date: /^\d{4}-\d{2}-\d{2}$/.test(parts[1] ?? '') ? parts[1] : today,
        startTime: /^\d{2}:\d{2}$/.test(parts[2] ?? '') ? parts[2] : '09:00',
        endTime: '12:00',
        room: parts[3] ?? '',
        seat: parts[4] || undefined,
        topics: [],
        completed: false,
        studyMinutes: 0,
        confidence: 2,
      });
    }
    if (added.length > 0) {
      onUpdate((prev) => ({ ...prev, exams: [...prev.exams, ...added] }));
      setPasteText('');
      setPasteOpen(false);
    }
  };

  const dayDiff = (d1: string, d2: string) =>
    Math.round(
      (new Date(`${d2}T00:00:00`).getTime() - new Date(`${d1}T00:00:00`).getTime()) / 86_400_000
    );

  return (
    <StaggerPage className="max-w-[1440px] mx-auto px-4 pb-8 pt-3 space-y-4">
      {/* Header */}
      <StaggerCard className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/18 text-amber-600 dark:text-amber-300 flex items-center justify-center">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
              {isAr ? 'الفاينال والامتحانات' : 'Finals & Exams'}
            </h1>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {isAr
                ? 'مركز متابعة جدول الامتحانات والمراجعة وساعات المذاكرة'
                : 'Your finals command center — countdowns, study gaps, topics & confidence.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPasteOpen(true)}
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5 active:scale-95 transition"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            {isAr ? 'لصق جدول الفاينال' : 'Paste Schedule'}
          </button>
          <ShimmerButton
            onClick={openAdd}
            className="px-4 py-2 rounded-full text-xs font-semibold text-white shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.courses.addExam}
          </ShimmerButton>
        </div>
      </StaggerCard>

      {/* Hero Next Final Live Countdown */}
      {nextExam && nextCd && (
        <StaggerCard className="glass-card p-5 border-amber-500/35 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-20 -end-20 w-64 h-64 rounded-full blur-3xl opacity-25"
            style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                <Flame className="w-3.5 h-3.5" />
                {isAr ? 'الامتحان القادم' : 'Next Final'} · {t.courses[nextExam.type]}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">{nextExam.title}</h2>
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                <span className="inline-flex items-center gap-1 tabular">
                  <Clock className="w-3.5 h-3.5" /> {nextExam.date} · {nextExam.startTime}–{nextExam.endTime}
                </span>
                {(nextExam.room || nextExam.seat) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {nextExam.room}{nextExam.seat ? ` · ${t.courses.seat}: ${nextExam.seat}` : ''}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {[
                { val: nextCd.days, lbl: isAr ? 'يوم' : 'Days' },
                { val: nextCd.hours, lbl: isAr ? 'ساعة' : 'Hours' },
                { val: nextCd.minutes, lbl: isAr ? 'دقيقة' : 'Min' },
              ].map((box) => (
                <div
                  key={box.lbl}
                  className="min-w-[68px] text-center py-2.5 px-3 rounded-2xl bg-amber-500/15 border border-amber-500/30"
                >
                  <div className="text-2xl sm:text-3xl font-bold leading-none text-amber-800 dark:text-amber-200">
                    <AnimatedNumber value={box.val} />
                  </div>
                  <div className="text-[10px] font-semibold uppercase mt-1 text-amber-800/80 dark:text-amber-300/80">
                    {box.lbl}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </StaggerCard>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isAr ? 'امتحانات متبقية' : 'Remaining', value: upcoming.length, suffix: '', color: 'text-amber-600 dark:text-amber-400' },
          { label: isAr ? 'منتهية' : 'Completed', value: completedCount, suffix: '', color: 'text-emerald-600 dark:text-emerald-400' },
          { label: isAr ? 'تقدم المراجعة' : 'Topics Ready', value: revisionPct, suffix: '%', color: 'text-blue-600 dark:text-blue-400' },
          { label: isAr ? 'ساعات المذاكرة' : 'Study Logged', value: totalStudyHours, decimals: 1, suffix: 'h', color: 'text-indigo-600 dark:text-indigo-400' },
        ].map((kpi) => (
          <StaggerCard key={kpi.label} className="glass-card p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {kpi.label}
            </div>
            <div className={`text-2xl font-bold mt-1 ${kpi.color}`}>
              <AnimatedNumber value={kpi.value} decimals={kpi.decimals ?? 0} suffix={kpi.suffix} />
            </div>
          </StaggerCard>
        ))}
      </div>

      {/* Visual Finals Gap Timeline */}
      {upcoming.length > 1 && (
        <StaggerCard className="glass-card p-4 overflow-x-auto">
          <div className="text-[11px] font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--ink-muted)' }}>
            {isAr ? 'الجدول الزمني والفواصل بين الامتحانات' : 'Finals Timeline & Study Gaps'}
          </div>
          <div className="flex items-center gap-2 min-w-max pb-1">
            {upcoming.map((ex, idx) => {
              const gap = idx > 0 ? dayDiff(upcoming[idx - 1].date, ex.date) : null;
              return (
                <React.Fragment key={ex.id}>
                  {gap !== null && (
                    <div className="flex flex-col items-center px-1.5">
                      <span className="text-[10px] font-bold tabular px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]" style={{ color: 'var(--ink-secondary)' }}>
                        {gap === 0 ? (isAr ? 'نفس اليوم' : 'Same day') : `${gap}d ${isAr ? 'فاصل' : 'gap'}`}
                      </span>
                      <div className="w-10 h-0.5 bg-slate-400/35 mt-1" />
                    </div>
                  )}
                  <button
                    onClick={() => openEdit(ex)}
                    className="px-3.5 py-2 rounded-2xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] text-start transition"
                  >
                    <div className="tabular text-[10px] font-bold" style={{ color: 'var(--accent)' }}>
                      {ex.date} · {ex.startTime}
                    </div>
                    <div className="text-xs font-bold mt-0.5 max-w-[160px] truncate">{ex.title}</div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </StaggerCard>
      )}

      {/* Filter Pills */}
      <div className="flex items-center gap-2">
        {(['all', 'upcoming', 'done'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
              filter === f ? 'bg-[var(--accent)] text-white shadow-sm' : 'glass-pill'
            }`}
          >
            {f === 'all' ? t.common.all : f === 'upcoming' ? (isAr ? 'القادمة' : 'Upcoming') : t.common.done}
          </button>
        ))}
      </div>

      {/* Exam Cards Grid */}
      {visibleExams.length === 0 ? (
        <StaggerCard className="glass-card p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto opacity-45" />
          <div className="text-sm font-semibold">
            {isAr ? 'لا توجد امتحانات مضافة بعد — اضغط "لصق جدول الفاينال" أو "إضافة امتحان"' : 'No finals added yet — click Paste Schedule or Add Exam to load your finals.'}
          </div>
        </StaggerCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleExams.map((ex) => {
            const cd = getCountdownParts(ex.date, ex.startTime, nowTs);
            const tDone = ex.topics.filter((tp) => tp.done).length;
            const tPct = ex.topics.length > 0 ? Math.round((tDone / ex.topics.length) * 100) : 0;
            const conf = ex.confidence ?? 2;
            const studyH = ((ex.studyMinutes ?? 0) / 60).toFixed(1);
            const urgency = ex.completed
              ? { txt: t.common.done, cls: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300' }
              : cd.days === 0 && !cd.isPast
              ? { txt: isAr ? 'اليوم!' : 'TODAY!', cls: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 animate-pulse' }
              : cd.days === 1
              ? { txt: isAr ? 'غداً' : 'Tomorrow', cls: 'bg-amber-500/22 text-amber-800 dark:text-amber-300' }
              : { txt: `${cd.days} ${t.common.days} ${t.common.left}`, cls: 'bg-blue-500/15 text-blue-800 dark:text-blue-300' };

            return (
              <StaggerCard
                key={ex.id}
                className={`glass-card p-5 space-y-3.5 ${ex.completed ? 'opacity-65' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${urgency.cls}`}>
                        {urgency.txt}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                        {t.courses[ex.type]}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold leading-snug">{ex.title}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs mt-1 tabular" style={{ color: 'var(--ink-secondary)' }}>
                      <span>{ex.date} · {ex.startTime}–{ex.endTime}</span>
                      {ex.room && (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" /> {ex.room}{ex.seat ? ` (${ex.seat})` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => openEdit(ex)} className="p-2 rounded-xl hover:bg-[var(--surface-hover)]" title={t.common.edit}>
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          exams: prev.exams.filter((x) => x.id !== ex.id),
                        }))
                      }
                      className="p-2 rounded-xl hover:bg-rose-500/15 hover:text-rose-500"
                      title={t.common.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress bar + Study timer + Confidence */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span>{t.courses.topics} ({tDone}/{ex.topics.length})</span>
                    <span className="tabular">{tPct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <motion.div
                      initial={false}
                      animate={{ width: `${tPct}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                      className="h-full rounded-full"
                      style={{ background: 'var(--accent)' }}
                    />
                  </div>
                </div>

                {/* Topics checklist with BurstCheck particles */}
                <div className="space-y-1.5 max-h-[170px] scroll-area">
                  {ex.topics.map((tp) => (
                    <div
                      key={tp.id}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-[var(--surface-subtle)]"
                    >
                      <BurstCheck
                        checked={tp.done}
                        size="sm"
                        color="#059669"
                        onToggle={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            exams: prev.exams.map((x) =>
                              x.id === ex.id
                                ? {
                                    ...x,
                                    topics: x.topics.map((t2) =>
                                      t2.id === tp.id ? { ...t2, done: !t2.done } : t2
                                    ),
                                  }
                                : x
                            ),
                          }))
                        }
                      />
                      <span className={`text-xs flex-1 ${tp.done ? 'line-through opacity-55' : ''}`}>
                        {tp.text}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Inline Add topic */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = (inlineTopic[ex.id] ?? '').trim();
                    if (!text) return;
                    onUpdate((prev) => ({
                      ...prev,
                      exams: prev.exams.map((x) =>
                        x.id === ex.id
                          ? { ...x, topics: [...x.topics, { id: uid('top'), text, done: false }] }
                          : x
                      ),
                    }));
                    setInlineTopic((prev) => ({ ...prev, [ex.id]: '' }));
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    className="glass-input flex-1 px-3 py-1.5 text-xs"
                    placeholder={isAr ? '+ أضف فصل / موضوع مراجعة...' : '+ Add revision topic / chapter...'}
                    value={inlineTopic[ex.id] ?? ''}
                    onChange={(e) => setInlineTopic((prev) => ({ ...prev, [ex.id]: e.target.value }))}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white active:scale-95 transition"
                    style={{ background: 'var(--accent)' }}
                  >
                    +
                  </button>
                </form>

                {/* Study Hours + Confidence + Complete Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)] text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="tabular font-bold">{studyH}h</span>
                    {[30, 60].map((m) => (
                      <button
                        key={m}
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            exams: prev.exams.map((x) =>
                              x.id === ex.id ? { ...x, studyMinutes: (x.studyMinutes ?? 0) + m } : x
                            ),
                          }))
                        }
                        className="px-2 py-0.5 rounded-lg bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[10px] font-bold active:scale-95 transition"
                      >
                        +{m === 60 ? '1h' : '30m'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    {([1, 2, 3] as const).map((level) => {
                      const lbl = level === 1 ? (isAr ? 'ضعيف' : 'Weak') : level === 2 ? (isAr ? 'جيد' : 'Okay') : (isAr ? 'جاهز' : 'Ready');
                      const active = conf === level;
                      return (
                        <button
                          key={level}
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              exams: prev.exams.map((x) => (x.id === ex.id ? { ...x, confidence: level } : x)),
                            }))
                          }
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                            active
                              ? level === 3
                                ? 'bg-emerald-500 text-white'
                                : level === 2
                                ? 'bg-amber-500 text-white'
                                : 'bg-rose-500 text-white'
                              : 'bg-[var(--surface-subtle)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        exams: prev.exams.map((x) => (x.id === ex.id ? { ...x, completed: !x.completed } : x)),
                      }))
                    }
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ex.completed ? (isAr ? 'إعادة فتح' : 'Reopen') : (isAr ? 'تم' : 'Mark done')}
                  </button>
                </div>
              </StaggerCard>
            );
          })}
        </div>
      )}

      {/* Add / Edit Exam Modal */}
      <Modal
        open={modalOpen}
        title={editing ? (isAr ? 'تعديل الامتحان' : 'Edit Exam') : t.courses.addExam}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select className="glass-input px-3 py-2 text-xs" value={fCourseId} onChange={(e) => setFCourseId(e.target.value)}>
              <option value="">{isAr ? 'عام / بدون مادة' : 'General / No course'}</option>
              {vault.courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
              ))}
            </select>
            <select className="glass-input px-3 py-2 text-xs" value={fType} onChange={(e) => setFType(e.target.value as ExamType)}>
              <option value="final">{t.courses.final}</option>
              <option value="midterm">{t.courses.midterm}</option>
              <option value="quiz">{t.courses.quiz}</option>
              <option value="practical">{t.courses.practical}</option>
              <option value="project">{t.courses.project}</option>
            </select>
          </div>
          <input type="text" className="glass-input w-full px-3 py-2 text-sm" placeholder={isAr ? 'اسم المادة / الامتحان' : 'Subject / Exam title'} value={fTitle} onChange={(e) => setFTitle(e.target.value)} required />
          <div className="grid grid-cols-3 gap-2">
            <input type="date" className="glass-input px-2 py-2 text-xs" value={fDate} onChange={(e) => setFDate(e.target.value)} required />
            <input type="time" className="glass-input px-2 py-2 text-xs" value={fStart} onChange={(e) => setFStart(e.target.value)} />
            <input type="time" className="glass-input px-2 py-2 text-xs" value={fEnd} onChange={(e) => setFEnd(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" className="glass-input px-3 py-2 text-xs" placeholder={t.courses.room} value={fRoom} onChange={(e) => setFRoom(e.target.value)} />
            <input type="text" className="glass-input px-3 py-2 text-xs" placeholder={t.courses.seat} value={fSeat} onChange={(e) => setFSeat(e.target.value)} />
          </div>
          <textarea rows={3} className="glass-input w-full p-2.5 text-xs" placeholder={isAr ? 'موضوعات المراجعة (سطر لكل موضوع)' : 'Revision topics (one per line)'} value={fTopics} onChange={(e) => setFTopics(e.target.value)} />
          <input type="text" className="glass-input w-full px-3 py-2 text-xs" placeholder={isAr ? 'ملاحظات إضافية...' : 'Extra notes (allowed calculator, sheets, etc.)'} value={fNotes} onChange={(e) => setFNotes(e.target.value)} />
          <ShimmerButton type="submit" className="w-full py-2.5 rounded-xl text-xs font-semibold text-white">
            {t.common.save}
          </ShimmerButton>
        </form>
      </Modal>

      {/* Bulk Paste Finals Importer */}
      <Modal
        open={pasteOpen}
        title={isAr ? 'لصق جدول الفاينال دفعة واحدة' : 'Paste Your Finals Schedule'}
        onClose={() => setPasteOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleBulkPaste} className="space-y-3">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {isAr
              ? 'اكتب كل امتحان في سطر بالشكل: اسم المادة | التاريخ (YYYY-MM-DD) | الوقت (HH:MM) | القاعة | المقعد'
              : 'One exam per line: Subject | Date (YYYY-MM-DD) | Time (HH:MM) | Hall/Room | Seat'}
          </p>
          <textarea
            rows={6}
            className="glass-input w-full p-3 text-xs font-mono"
            placeholder={'Operating Systems | 2027-01-04 | 09:30 | Hall A | Seat 12\nComputer Networks | 2027-01-07 | 12:00 | Hall B\nDatabase Systems | 2027-01-11 | 09:30 | Hall C'}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            required
          />
          <ShimmerButton type="submit" className="w-full py-2.5 rounded-xl text-xs font-semibold text-white">
            {isAr ? 'إضافة كل الامتحانات' : 'Import All Finals'}
          </ShimmerButton>
        </form>
      </Modal>
    </StaggerPage>
  );
};
