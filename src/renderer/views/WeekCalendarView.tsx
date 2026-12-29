import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  CalendarDays,
  Clock,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CalendarEvent, TimeBlock, VaultData } from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, MONTH_NAMES_AR, MONTH_NAMES_EN, getT } from '@shared/i18n';
import { todayKey, uid } from '@shared/defaults';
import { Modal } from '../components/Modal';

interface WeekCalendarViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7); // 07:00 .. 22:00
const BLOCK_COLORS = [
  { id: 'focus', color: '#2563eb' },
  { id: 'study', color: '#7c3aed' },
  { id: 'gym', color: '#e11d48' },
  { id: 'health', color: '#059669' },
  { id: 'personal', color: '#d97706' },
  { id: 'exam', color: '#dc2626' },
  { id: 'match', color: '#0ea5e9' },
] as const;

export const WeekCalendarView: React.FC<WeekCalendarViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [subTab, setSubTab] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [blockModal, setBlockModal] = useState<{ date: string; startHour: number } | null>(null);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockDuration, setBlockDuration] = useState(1);
  const [blockKind, setBlockKind] = useState<TimeBlock['kind']>('focus');
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);

  const [eventModalDate, setEventModalDate] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [eventCategory, setEventCategory] = useState<CalendarEvent['category']>('personal');
  const [eventNotes, setEventNotes] = useState('');

  // Compute week days starting on user's preferred weekStartsOn
  const weekDays = useMemo(() => {
    const start = new Date(anchorDate);
    start.setHours(0, 0, 0, 0);
    const diff = (start.getDay() - vault.profile.weekStartsOn + 7) % 7;
    start.setDate(start.getDate() - diff);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return { date: d, key: todayKey(d) };
    });
  }, [anchorDate, vault.profile.weekStartsOn]);

  const monthGrid = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const pad = (first.getDay() - vault.profile.weekStartsOn + 7) % 7;
    const cells: { key: string; day: number; inMonth: boolean; date: Date }[] = [];
    for (let i = 0; i < pad; i++) {
      const d = new Date(year, month, 1 - (pad - i));
      cells.push({ key: todayKey(d), day: d.getDate(), inMonth: false, date: d });
    }
    for (let dNum = 1; dNum <= last.getDate(); dNum++) {
      const d = new Date(year, month, dNum);
      cells.push({ key: todayKey(d), day: dNum, inMonth: true, date: d });
    }
    while (cells.length % 7 !== 0) {
      const lastCell = cells[cells.length - 1].date;
      const d = new Date(lastCell);
      d.setDate(lastCell.getDate() + 1);
      cells.push({ key: todayKey(d), day: d.getDate(), inMonth: false, date: d });
    }
    return cells;
  }, [anchorDate, vault.profile.weekStartsOn]);

  const weekKeySet = new Set(weekDays.map((d) => d.key));
  const weekBlocks = vault.timeBlocks.filter((b) => weekKeySet.has(b.date));
  const weekHours = weekBlocks.reduce((acc, b) => acc + b.durationHours, 0);
  const weekExams = vault.exams.filter((e) => weekKeySet.has(e.date)).length;
  const weekWorkouts = vault.workoutSessions.filter((s) => weekKeySet.has(s.date) && s.completed).length;
  const weekTasksDone = vault.tasks.filter((tk) => weekKeySet.has(tk.date) && tk.completed).length;

  const shiftAnchor = (dir: -1 | 1) => {
    const next = new Date(anchorDate);
    if (subTab === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setAnchorDate(next);
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockModal || !blockTitle.trim()) return;
    const col = BLOCK_COLORS.find((c) => c.id === blockKind)?.color ?? '#2563eb';
    onUpdate((prev) => ({
      ...prev,
      timeBlocks: [
        ...prev.timeBlocks,
        {
          id: uid('blk'),
          date: blockModal.date,
          startHour: blockModal.startHour,
          durationHours: blockDuration,
          title: blockTitle.trim(),
          kind: blockKind,
          color: col,
        },
      ],
    }));
    setBlockModal(null);
    setBlockTitle('');
    setBlockDuration(1);
  };

  const handleDropOnSlot = (dateKey: string, hour: number) => {
    if (!dragBlockId) return;
    onUpdate((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) =>
        b.id === dragBlockId ? { ...b, date: dateKey, startHour: hour } : b
      ),
    }));
    setDragBlockId(null);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventModalDate || !eventTitle.trim()) return;
    const colorMap: Record<CalendarEvent['category'], string> = {
      personal: '#2563eb',
      study: '#7c3aed',
      health: '#059669',
      occasion: '#d97706',
      match: '#0ea5e9',
      other: '#64748b',
    };
    onUpdate((prev) => ({
      ...prev,
      calendarEvents: [
        ...prev.calendarEvents,
        {
          id: uid('evt'),
          date: eventModalDate,
          startTime: eventTime || undefined,
          title: eventTitle.trim(),
          category: eventCategory,
          color: colorMap[eventCategory],
          notes: eventNotes.trim() || undefined,
        },
      ],
    }));
    setEventModalDate(null);
    setEventTitle('');
    setEventTime('');
    setEventNotes('');
  };

  const dayHeaderOrder = Array.from({ length: 7 }, (_, i) => (vault.profile.weekStartsOn + i) % 7);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      {/* Header Controls */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t.week.title}</h1>
          <div className="flex p-1 rounded-full bg-[var(--surface-subtle)]">
            <button
              onClick={() => setSubTab('week')}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                subTab === 'week' ? 'bg-[var(--accent)] text-white shadow-sm' : ''
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {t.week.weekTab}
            </button>
            <button
              onClick={() => setSubTab('month')}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                subTab === 'month' ? 'bg-[var(--accent)] text-white shadow-sm' : ''
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              {t.week.monthTab}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftAnchor(-1)}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setAnchorDate(new Date())}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]"
          >
            {isAr ? MONTH_NAMES_AR[anchorDate.getMonth()] : MONTH_NAMES_EN[anchorDate.getMonth()]}{' '}
            {anchorDate.getFullYear()}
          </button>
          <button
            onClick={() => shiftAnchor(1)}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setEventModalDate(today)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-white flex items-center gap-1"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            {t.week.addEvent}
          </button>
        </div>
      </div>

      {subTab === 'week' ? (
        <>
          <div className="glass-card p-3 overflow-x-auto">
            <div className="text-[11px] mb-2 px-1" style={{ color: 'var(--ink-muted)' }}>
              {t.week.dragHint}
            </div>
            <div className="min-w-[820px]">
              {/* Day headers */}
              <div className="grid grid-cols-[64px_repeat(7,1fr)] gap-1.5 pb-2 border-b border-[var(--glass-border)]">
                <div />
                {weekDays.map((wd) => {
                  const isToday = wd.key === today;
                  const lbl = isAr ? DAY_NAMES_AR[wd.date.getDay()] : DAY_NAMES_EN[wd.date.getDay()];
                  return (
                    <div
                      key={wd.key}
                      className={`text-center py-1.5 rounded-xl ${
                        isToday ? 'bg-[var(--accent)] text-white shadow-sm' : ''
                      }`}
                    >
                      <div className="text-[10px] uppercase font-semibold opacity-80">{lbl}</div>
                      <div className="tabular text-base font-bold leading-tight">{wd.date.getDate()}</div>
                    </div>
                  );
                })}
              </div>

              {/* Hour grid */}
              <div className="divide-y divide-slate-400/10">
                {HOURS.map((hour) => (
                  <div key={hour} className="grid grid-cols-[64px_repeat(7,1fr)] gap-1.5 min-h-[46px]">
                    <div className="tabular text-[11px] font-medium pt-1 text-end pe-2" style={{ color: 'var(--ink-muted)' }}>
                      {String(hour).padStart(2, '0')}:00
                    </div>
                    {weekDays.map((wd) => {
                      const blocksHere = weekBlocks.filter(
                        (b) => b.date === wd.key && Math.floor(b.startHour) === hour
                      );
                      const classesHere = vault.courses.flatMap((c) =>
                        c.slots
                          .filter(
                            (s) =>
                              s.dayOfWeek === wd.date.getDay() &&
                              Number(s.start.split(':')[0]) === hour
                          )
                          .map((s) => ({ course: c, slot: s }))
                      );
                      const examsHere = vault.exams.filter(
                        (e) => e.date === wd.key && Number(e.startTime.split(':')[0]) === hour
                      );

                      return (
                        <div
                          key={wd.key}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDropOnSlot(wd.key, hour)}
                          onClick={() => {
                            setBlockTitle('');
                            setBlockModal({ date: wd.key, startHour: hour });
                          }}
                          className="relative rounded-lg hover:bg-[var(--surface-subtle)] transition cursor-pointer p-0.5 space-y-0.5"
                        >
                          {classesHere.map(({ course, slot }) => (
                            <div
                              key={slot.id}
                              onClick={(e) => e.stopPropagation()}
                              className="px-1.5 py-1 rounded-lg text-[10px] font-semibold text-white truncate shadow-sm"
                              style={{ background: course.color }}
                              title={`${course.code} ${course.title} (${slot.start}-${slot.end})`}
                            >
                              {course.code} · {slot.start}
                            </div>
                          ))}
                          {examsHere.map((ex) => (
                            <div
                              key={ex.id}
                              onClick={(e) => e.stopPropagation()}
                              className="px-1.5 py-1 rounded-lg text-[10px] font-bold bg-rose-600 text-white truncate shadow-sm"
                            >
                              EXAM: {ex.title}
                            </div>
                          ))}
                          {blocksHere.map((blk) => (
                            <div
                              key={blk.id}
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDragBlockId(blk.id);
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="group px-2 py-1 rounded-lg text-[11px] font-semibold text-white flex items-center justify-between gap-1 shadow-sm cursor-grab active:cursor-grabbing"
                              style={{
                                background: blk.color,
                                boxShadow: `0 4px 12px ${blk.color}44`,
                              }}
                            >
                              <span className="truncate">{blk.title}</span>
                              <button
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    timeBlocks: prev.timeBlocks.filter((x) => x.id !== blk.id),
                                  }))
                                }
                                className="opacity-0 group-hover:opacity-100 hover:text-rose-200 transition shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* "THE WEEK IN NUMBERS" pill (Reels 1 & 3!) */}
          <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {t.week.weekInNumbers}
            </span>
            <div className="flex flex-wrap items-center gap-6 tabular text-sm">
              <div>
                <span className="font-bold text-lg me-1.5" style={{ color: 'var(--accent)' }}>{weekHours}h</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.week.hoursPlanned}</span>
              </div>
              <div>
                <span className="font-bold text-lg me-1.5 text-emerald-500">{weekTasksDone}</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.week.tasksDone}</span>
              </div>
              <div>
                <span className="font-bold text-lg me-1.5 text-rose-500">{weekWorkouts}</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.week.workoutsCount}</span>
              </div>
              <div>
                <span className="font-bold text-lg me-1.5 text-amber-500">{weekExams}</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t.week.examsCount}</span>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Regular Monthly Calendar */
        <div className="glass-card p-4">
          <div className="grid grid-cols-7 gap-2 mb-2 text-center">
            {dayHeaderOrder.map((dIdx) => (
              <div key={dIdx} className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? DAY_NAMES_AR[dIdx] : DAY_NAMES_EN[dIdx]}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {monthGrid.map((cell) => {
              const isToday = cell.key === today;
              const events = vault.calendarEvents.filter((e) => e.date === cell.key);
              const exams = vault.exams.filter((e) => e.date === cell.key);
              const workouts = vault.workoutSessions.filter((w) => w.date === cell.key && w.completed);
              return (
                <button
                  key={cell.key}
                  onClick={() => setEventModalDate(cell.key)}
                  className={`min-h-[96px] p-2 rounded-2xl border text-start flex flex-col gap-1 transition hover:border-[var(--accent)] ${
                    isToday
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                      : 'bg-[var(--surface-subtle)] border-transparent'
                  } ${cell.inMonth ? '' : 'opacity-40'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`tabular text-xs font-bold ${isToday ? 'text-[var(--accent)]' : ''}`}>
                      {cell.day}
                    </span>
                    {workouts.length > 0 && <span className="w-2 h-2 rounded-full bg-rose-500" title="Workout" />}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {exams.map((ex) => (
                      <div key={ex.id} className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white truncate">
                        {ex.title}
                      </div>
                    ))}
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Delete "${ev.title}"?`)) {
                            onUpdate((prev) => ({
                              ...prev,
                              calendarEvents: prev.calendarEvents.filter((x) => x.id !== ev.id),
                            }));
                          }
                        }}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-white truncate"
                        style={{ background: ev.color }}
                      >
                        {ev.startTime ? `${ev.startTime} ` : ''}{ev.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Time Block Modal */}
      <Modal
        open={Boolean(blockModal)}
        title={t.week.addBlock}
        onClose={() => setBlockModal(null)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveBlock} className="space-y-3">
          <div className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            {blockModal?.date} · {String(blockModal?.startHour ?? 9).padStart(2, '0')}:00
          </div>
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-sm"
            placeholder={isAr ? 'مثال: مذاكرة بتركيز' : 'e.g. Deep study block'}
            value={blockTitle}
            onChange={(e) => setBlockTitle(e.target.value)}
            autoFocus
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              className="glass-input px-3 py-2 text-xs"
              value={blockKind}
              onChange={(e) => setBlockKind(e.target.value as TimeBlock['kind'])}
            >
              {BLOCK_COLORS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id.toUpperCase()}
                </option>
              ))}
            </select>
            <select
              className="glass-input px-3 py-2 text-xs tabular"
              value={blockDuration}
              onChange={(e) => setBlockDuration(Number(e.target.value))}
            >
              {[0.5, 1, 1.5, 2, 3, 4].map((h) => (
                <option key={h} value={h}>{h}h</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2 rounded-xl text-xs font-semibold text-white"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>

      {/* Calendar Event Modal */}
      <Modal
        open={Boolean(eventModalDate)}
        title={t.week.addEvent}
        onClose={() => setEventModalDate(null)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveEvent} className="space-y-3">
          <div className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>{eventModalDate}</div>
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-sm"
            placeholder={isAr ? 'عنوان الحدث' : 'Event title'}
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            autoFocus
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              className="glass-input px-3 py-2 text-xs"
              value={eventTime}
              onChange={(e) => setEventTime(e.target.value)}
            />
            <select
              className="glass-input px-3 py-2 text-xs"
              value={eventCategory}
              onChange={(e) => setEventCategory(e.target.value as CalendarEvent['category'])}
            >
              <option value="personal">Personal</option>
              <option value="study">Study</option>
              <option value="health">Health / Gym</option>
              <option value="occasion">Occasion</option>
              <option value="match">Football</option>
              <option value="other">Other</option>
            </select>
          </div>
          <textarea
            rows={2}
            className="glass-input w-full p-2.5 text-xs"
            placeholder="Notes..."
            value={eventNotes}
            onChange={(e) => setEventNotes(e.target.value)}
          />
          <button
            type="submit"
            className="w-full py-2 rounded-xl text-xs font-semibold text-white"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
