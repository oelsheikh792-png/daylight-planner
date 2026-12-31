import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CalendarEvent, TimeBlock, VaultData } from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, MONTH_NAMES_AR, MONTH_NAMES_EN, getT } from '@shared/i18n';
import { todayKey, uid } from '@shared/defaults';
import {
  collectScheduledEntriesForDate,
  detectScheduleConflicts,
  getConflictingEntryIds,
  minutesToTimeLabel,
  type ScheduleConflict,
} from '@shared/conflicts';
import { Modal } from '../components/Modal';

interface WeekCalendarViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7); // 07:00 .. 22:00
const BLOCK_COLORS: { id: TimeBlock['kind']; color: string; labelEn: string; labelAr: string }[] = [
  { id: 'focus', color: '#2563eb', labelEn: 'Deep Focus', labelAr: 'تركيز عميق' },
  { id: 'study', color: '#7c3aed', labelEn: 'Study', labelAr: 'مذاكرة' },
  { id: 'gym', color: '#e11d48', labelEn: 'Gym & Sport', labelAr: 'جيم ورياضة' },
  { id: 'health', color: '#059669', labelEn: 'Health', labelAr: 'صحة' },
  { id: 'personal', color: '#d97706', labelEn: 'Personal', labelAr: 'شخصي' },
  { id: 'exam', color: '#dc2626', labelEn: 'Exam Prep', labelAr: 'تحضير امتحان' },
  { id: 'match', color: '#0ea5e9', labelEn: 'Football', labelAr: 'مباراة' },
];

export const WeekCalendarView: React.FC<WeekCalendarViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();
  const conflictAlertsOn = vault.settings.conflictReminders !== false;

  const [subTab, setSubTab] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [mobileSelectedDay, setMobileSelectedDay] = useState<string>(today);

  // Add / Edit Time Block modal state
  const [blockModal, setBlockModal] = useState<{
    date: string;
    startHour: number;
    editId?: string;
  } | null>(null);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockStartHour, setBlockStartHour] = useState(9);
  const [blockDuration, setBlockDuration] = useState(1);
  const [blockKind, setBlockKind] = useState<TimeBlock['kind']>('focus');
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);

  // Add / Edit Calendar Event modal state (supports proper All-Day vs Timed events — Bug #5 Fix!)
  const [eventModalDate, setEventModalDate] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventAllDay, setEventAllDay] = useState(true);
  const [eventTime, setEventTime] = useState('');
  const [eventEndTime, setEventEndTime] = useState('');
  const [eventCategory, setEventCategory] = useState<CalendarEvent['category']>('personal');
  const [eventNotes, setEventNotes] = useState('');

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

  const activeMobileDay = useMemo(() => {
    if (weekDays.some((w) => w.key === mobileSelectedDay)) return mobileSelectedDay;
    const hasToday = weekDays.find((w) => w.key === today);
    return hasToday ? hasToday.key : weekDays[0].key;
  }, [weekDays, mobileSelectedDay, today]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDays[0].date;
    const last = weekDays[6].date;
    const m1 = isAr ? MONTH_NAMES_AR[first.getMonth()] : MONTH_NAMES_EN[first.getMonth()].slice(0, 3);
    const m2 = isAr ? MONTH_NAMES_AR[last.getMonth()] : MONTH_NAMES_EN[last.getMonth()].slice(0, 3);
    if (first.getMonth() === last.getMonth()) {
      return `${m1} ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`;
    }
    return `${m1} ${first.getDate()} – ${m2} ${last.getDate()}, ${last.getFullYear()}`;
  }, [weekDays, isAr]);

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

  const weekKeySet = useMemo(() => new Set(weekDays.map((d) => d.key)), [weekDays]);
  const weekBlocks = useMemo(
    () => vault.timeBlocks.filter((b) => weekKeySet.has(b.date)),
    [vault.timeBlocks, weekKeySet]
  );
  const weekHours = weekBlocks.reduce((acc, b) => acc + b.durationHours, 0);
  const weekExams = vault.exams.filter((e) => weekKeySet.has(e.date)).length;
  const weekWorkouts = vault.workoutSessions.filter((s) => weekKeySet.has(s.date) && s.completed).length;
  const weekTasksDone = vault.tasks.filter((tk) => weekKeySet.has(tk.date) && tk.completed).length;

  const weekConflicts = useMemo<ScheduleConflict[]>(() => {
    if (!conflictAlertsOn) return [];
    return weekDays.flatMap((wd) => detectScheduleConflicts(vault, wd.key));
  }, [vault, weekDays, conflictAlertsOn]);

  const conflictEntryIds = useMemo(
    () => getConflictingEntryIds(weekConflicts),
    [weekConflicts]
  );

  const modalDraftConflict = useMemo(() => {
    if (!blockModal || !conflictAlertsOn) return null;
    const entries = collectScheduledEntriesForDate(vault, blockModal.date).filter(
      (e) => e.id !== blockModal.editId
    );
    const s = Math.round(blockStartHour * 60);
    const e = Math.round((blockStartHour + blockDuration) * 60);
    return entries.find((item) => s < item.endMin && item.startMin < e) ?? null;
  }, [blockModal, blockStartHour, blockDuration, vault, conflictAlertsOn]);

  const shiftAnchor = (dir: -1 | 1) => {
    const next = new Date(anchorDate);
    if (subTab === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setAnchorDate(next);
  };

  const jumpToToday = () => {
    const now = new Date();
    setAnchorDate(now);
    setMobileSelectedDay(todayKey(now));
  };

  const openNewBlockModal = (dateKey: string, hour: number) => {
    setBlockTitle('');
    setBlockStartHour(hour);
    setBlockDuration(1);
    setBlockKind('focus');
    setBlockModal({ date: dateKey, startHour: hour });
  };

  const openEditBlockModal = (blk: TimeBlock) => {
    setBlockTitle(blk.title);
    setBlockStartHour(blk.startHour);
    setBlockDuration(blk.durationHours);
    setBlockKind(blk.kind);
    setBlockModal({ date: blk.date, startHour: blk.startHour, editId: blk.id });
  };

  const openNewEventModal = (dateKey: string) => {
    setEditingEventId(null);
    setEventTitle('');
    setEventAllDay(true);
    setEventTime('');
    setEventEndTime('');
    setEventCategory('personal');
    setEventNotes('');
    setEventModalDate(dateKey);
  };

  const openEditEventModal = (ev: CalendarEvent) => {
    setEditingEventId(ev.id);
    setEventTitle(ev.title);
    const isAllDay = ev.allDay ?? !ev.startTime;
    setEventAllDay(isAllDay);
    setEventTime(isAllDay ? '' : ev.startTime ?? '');
    setEventEndTime(isAllDay ? '' : ev.endTime ?? '');
    setEventCategory(ev.category);
    setEventNotes(ev.notes ?? '');
    setEventModalDate(ev.date);
  };

  const handleSaveBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockModal || !blockTitle.trim()) return;
    const col = BLOCK_COLORS.find((c) => c.id === blockKind)?.color ?? '#2563eb';
    onUpdate((prev) => {
      if (blockModal.editId) {
        return {
          ...prev,
          timeBlocks: prev.timeBlocks.map((b) =>
            b.id === blockModal.editId
              ? {
                  ...b,
                  startHour: blockStartHour,
                  durationHours: blockDuration,
                  title: blockTitle.trim(),
                  kind: blockKind,
                  color: col,
                }
              : b
          ),
        };
      }
      return {
        ...prev,
        timeBlocks: [
          ...prev.timeBlocks,
          {
            id: uid('blk'),
            date: blockModal.date,
            startHour: blockStartHour,
            durationHours: blockDuration,
            title: blockTitle.trim(),
            kind: blockKind,
            color: col,
          },
        ],
      };
    });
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
    // Never assign a fabricated time if user left startTime empty or checked All-Day!
    const isAllDay = eventAllDay || !eventTime.trim();
    if (!isAllDay && eventTime && eventEndTime && eventEndTime.trim() <= eventTime.trim()) {
      window.alert(
        isAr
          ? 'وقت النهاية لازم يكون بعد وقت البداية.'
          : 'End time must be after start time.'
      );
      return;
    }
    const payload: CalendarEvent = {
      id: editingEventId ?? uid('evt'),
      date: eventModalDate,
      allDay: isAllDay,
      startTime: isAllDay ? undefined : eventTime.trim(),
      endTime: isAllDay || !eventEndTime.trim() ? undefined : eventEndTime.trim(),
      title: eventTitle.trim(),
      category: eventCategory,
      color: colorMap[eventCategory],
      notes: eventNotes.trim() || undefined,
    };

    onUpdate((prev) => ({
      ...prev,
      calendarEvents: editingEventId
        ? prev.calendarEvents.map((x) => (x.id === editingEventId ? payload : x))
        : [...prev.calendarEvents, payload],
    }));
    setEventModalDate(null);
    setEditingEventId(null);
    setEventTitle('');
    setEventTime('');
    setEventEndTime('');
    setEventNotes('');
  };

  const toggleConflictReminders = () => {
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        conflictReminders: prev.settings.conflictReminders === false,
      },
    }));
  };

  const dayHeaderOrder = Array.from({ length: 7 }, (_, i) => (vault.profile.weekStartsOn + i) % 7);

  // Untimed / All-day events helper (Bug #5 Fix!)
  const getAllDayEvents = (dateKey: string) =>
    vault.calendarEvents.filter((ev) => ev.date === dateKey && (ev.allDay || !ev.startTime));

  const renderSlotItems = (dateKey: string, dayOfWeek: number, hour: number) => {
    const blocksHere = weekBlocks.filter((b) => b.date === dateKey && Math.floor(b.startHour) === hour);
    const classesHere = vault.courses.flatMap((c) =>
      c.slots
        .filter((s) => s.dayOfWeek === dayOfWeek && Number(s.start.split(':')[0]) === hour)
        .map((s) => ({ course: c, slot: s }))
    );
    const examsHere = vault.exams.filter(
      (e) => e.date === dateKey && !e.completed && Number(e.startTime.split(':')[0]) === hour
    );
    const timedEventsHere = vault.calendarEvents.filter(
      (ev) =>
        ev.date === dateKey &&
        !ev.allDay &&
        Boolean(ev.startTime) &&
        Number(ev.startTime!.split(':')[0]) === hour
    );

    return (
      <>
        {classesHere.map(({ course, slot }) => {
          const hasConflict = conflictEntryIds.has(slot.id);
          return (
            <div
              key={slot.id}
              onClick={(e) => e.stopPropagation()}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold text-white truncate shadow-sm flex items-center justify-between gap-1 ${
                hasConflict ? 'ring-2 ring-amber-400' : ''
              }`}
              style={{ background: course.color }}
              title={`${course.code} ${course.title} (${slot.start}-${slot.end})`}
            >
              <span className="truncate">
                {course.code} · {slot.start}
              </span>
              {hasConflict && <AlertTriangle className="w-3 h-3 text-amber-200 shrink-0" />}
            </div>
          );
        })}

        {examsHere.map((ex) => {
          const hasConflict = conflictEntryIds.has(ex.id);
          return (
            <div
              key={ex.id}
              onClick={(e) => e.stopPropagation()}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white truncate shadow-sm flex items-center justify-between gap-1 ${
                hasConflict ? 'ring-2 ring-amber-300' : ''
              }`}
            >
              <span className="truncate">EXAM: {ex.title}</span>
              {hasConflict && <AlertTriangle className="w-3 h-3 text-amber-200 shrink-0" />}
            </div>
          );
        })}

        {timedEventsHere.map((ev) => {
          const hasConflict = conflictEntryIds.has(ev.id);
          return (
            <div
              key={ev.id}
              onClick={(e) => {
                e.stopPropagation();
                openEditEventModal(ev);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold text-white truncate shadow-sm flex items-center justify-between gap-1 cursor-pointer ${
                hasConflict ? 'ring-2 ring-amber-300' : ''
              }`}
              style={{ background: ev.color }}
            >
              <span className="truncate">
                {ev.startTime} {ev.title}
              </span>
              {hasConflict && <AlertTriangle className="w-3 h-3 text-amber-200 shrink-0" />}
            </div>
          );
        })}

        {blocksHere.map((blk) => {
          const hasConflict = conflictEntryIds.has(blk.id);
          return (
            <div
              key={blk.id}
              draggable
              onDragStart={(e) => {
                e.stopPropagation();
                setDragBlockId(blk.id);
              }}
              onClick={(e) => {
                e.stopPropagation();
                openEditBlockModal(blk);
              }}
              className={`group px-2 py-1 rounded-lg text-[11px] font-semibold text-white flex items-center justify-between gap-1 shadow-sm cursor-pointer ${
                hasConflict ? 'ring-2 ring-amber-300' : ''
              }`}
              style={{
                background: blk.color,
                boxShadow: `0 4px 12px ${blk.color}44`,
              }}
              title={`${blk.title} (${blk.durationHours}h)`}
            >
              <span className="truncate flex items-center gap-1">
                {hasConflict && <AlertTriangle className="w-3 h-3 text-amber-200 shrink-0" />}
                <span className="truncate">{blk.title}</span>
                <span className="opacity-75 tabular text-[10px]">({blk.durationHours}h)</span>
              </span>
              <button
                type="button"
                aria-label={`${t.common.delete} ${blk.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdate((prev) => ({
                    ...prev,
                    timeBlocks: prev.timeBlocks.filter((x) => x.id !== blk.id),
                  }));
                }}
                className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:text-rose-200 transition shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </>
    );
  };

  const activeMobileDateObj = useMemo(
    () => new Date(`${activeMobileDay}T00:00:00`),
    [activeMobileDay]
  );

  const mobileAllDayEvents = getAllDayEvents(activeMobileDay);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-3.5 sm:px-5 pb-12 pt-2 space-y-4"
    >
      {/* Header Controls */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{t.week.title}</h1>
          <div className="flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)]">
            <button
              type="button"
              onClick={() => setSubTab('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                subTab === 'week' ? 'bg-[var(--accent)] text-white shadow-sm' : ''
              }`}
            >
              <Clock className="w-3.5 h-3.5" strokeWidth={1.9} />
              {t.week.weekTab}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                subTab === 'month' ? 'bg-[var(--accent)] text-white shadow-sm' : ''
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.9} />
              {t.week.monthTab}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleConflictReminders}
            className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
              conflictAlertsOn
                ? 'bg-amber-500/12 border-amber-500/30 text-amber-600 dark:text-amber-300'
                : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] text-[var(--ink-muted)]'
            }`}
          >
            {conflictAlertsOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            <span>{isAr ? 'تنبيهات التعارض' : 'Conflict alerts'}</span>
          </button>

          <div className="inline-flex items-center rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-1">
            <button
              type="button"
              onClick={() => shiftAnchor(-1)}
              aria-label={isAr ? 'الفترة السابقة' : 'Previous period'}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold tabular">
              {subTab === 'week'
                ? weekRangeLabel
                : `${isAr ? MONTH_NAMES_AR[anchorDate.getMonth()] : MONTH_NAMES_EN[anchorDate.getMonth()]} ${anchorDate.getFullYear()}`}
            </span>
            <button
              type="button"
              onClick={() => shiftAnchor(1)}
              aria-label={isAr ? 'الفترة التالية' : 'Next period'}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={jumpToToday}
            className="h-9 px-3 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] cursor-pointer"
          >
            {t.common.today}
          </button>

          <button
            type="button"
            onClick={() => openNewEventModal(subTab === 'week' ? activeMobileDay : today)}
            className="h-9 px-3.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.week.addEvent}</span>
          </button>
        </div>
      </div>

      {/* Scheduling Conflicts Banner */}
      {conflictAlertsOn && weekConflicts.length > 0 && (
        <div
          role="status"
          className="glass-card p-3.5 border border-amber-500/35 bg-amber-500/10 space-y-1.5 text-xs"
        >
          <div className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? `تم رصد ${weekConflicts.length} تعارض في جدول هذا الأسبوع`
                : `${weekConflicts.length} scheduling ${weekConflicts.length === 1 ? 'conflict' : 'conflicts'} detected this week`}
            </span>
          </div>
          <ul className="space-y-1 ps-6 list-disc" style={{ color: 'var(--ink-primary)' }}>
            {weekConflicts.slice(0, 4).map((c) => (
              <li key={c.id}>
                <span className="tabular font-semibold text-amber-600 dark:text-amber-300">{c.date}:</span>{' '}
                <b>{c.a.title}</b> ({c.a.startLabel}–{c.a.endLabel}){' '}
                {isAr ? 'يتداخل مع' : 'overlaps with'}{' '}
                <b>{c.b.title}</b> ({c.b.startLabel}–{c.b.endLabel})
              </li>
            ))}
          </ul>
        </div>
      )}

      {subTab === 'week' ? (
        <>
          {/* MOBILE SINGLE-DAY VIEW (< md) WITH DEDICATED ALL-DAY EVENTS BANNER */}
          <div className="md:hidden glass-card p-3.5 space-y-3">
            <div className="grid grid-cols-7 gap-1">
              {weekDays.map((wd) => {
                const isSelected = wd.key === activeMobileDay;
                const isTodayCell = wd.key === today;
                const lbl = isAr
                  ? DAY_NAMES_AR[wd.date.getDay()].replace(/^ال/, '')
                  : DAY_NAMES_EN[wd.date.getDay()];
                const hasAllDay = getAllDayEvents(wd.key).length > 0;
                return (
                  <button
                    key={wd.key}
                    type="button"
                    onClick={() => setMobileSelectedDay(wd.key)}
                    className={`py-2 rounded-xl text-center transition cursor-pointer relative ${
                      isSelected
                        ? 'bg-[var(--accent)] text-white shadow-sm'
                        : isTodayCell
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="text-[10px] font-semibold truncate px-0.5">{lbl}</div>
                    <div className="tabular text-sm font-bold leading-tight mt-0.5">{wd.date.getDate()}</div>
                    {hasAllDay && (
                      <span className="block w-1.5 h-1.5 rounded-full bg-amber-300 mx-auto mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Dedicated Mobile All-Day Events Area (Bug #5 Fix!) */}
            <div className="p-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'أحداث طوال اليوم' : 'All-day events'}
                </span>
                <button
                  type="button"
                  onClick={() => openNewEventModal(activeMobileDay)}
                  className="font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  + {isAr ? 'إضافة حدث' : 'Add all-day'}
                </button>
              </div>
              {mobileAllDayEvents.length === 0 ? (
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {isAr ? 'لا توجد أحداث طوال اليوم في هذا التاريخ.' : 'No all-day events on this day.'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {mobileAllDayEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => openEditEventModal(ev)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white cursor-pointer"
                      style={{ background: ev.color }}
                    >
                      {ev.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-400/10">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  onClick={() => openNewBlockModal(activeMobileDay, hour)}
                  className="grid grid-cols-[54px_1fr] gap-2 min-h-[46px] py-1 items-start hover:bg-[var(--surface-subtle)] rounded-lg px-1 cursor-pointer"
                >
                  <div className="tabular text-xs font-medium pt-1" style={{ color: 'var(--ink-muted)' }}>
                    {String(hour).padStart(2, '0')}:00
                  </div>
                  <div className="space-y-1 min-w-0">
                    {renderSlotItems(activeMobileDay, activeMobileDateObj.getDay(), hour)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* DESKTOP & TABLET 7-DAY GRID (md+) WITH DEDICATED ALL-DAY ROW */}
          <div className="hidden md:block glass-card p-3.5 overflow-x-auto">
            <div className="text-xs mb-2.5 px-1 flex items-center justify-between" style={{ color: 'var(--ink-muted)' }}>
              <span>{t.week.dragHint}</span>
              <span>
                {isAr
                  ? 'اضغط على خانة طوال اليوم لإضافة حدث غير محدد بوقت'
                  : 'Click the All-day row for untimed events, or any hour slot for time blocks'}
              </span>
            </div>
            <div className="min-w-[740px]">
              {/* Day headers */}
              <div className="grid grid-cols-[72px_repeat(7,1fr)] gap-1.5 pb-2 border-b border-[var(--glass-border)]">
                <div />
                {weekDays.map((wd) => {
                  const isTodayCell = wd.key === today;
                  const lbl = isAr ? DAY_NAMES_AR[wd.date.getDay()] : DAY_NAMES_EN[wd.date.getDay()];
                  return (
                    <div
                      key={wd.key}
                      className={`text-center py-1.5 rounded-xl ${
                        isTodayCell ? 'bg-[var(--accent)] text-white shadow-sm' : 'bg-[var(--surface-subtle)]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold opacity-85">{lbl}</div>
                      <div className="tabular text-base font-bold leading-tight">{wd.date.getDate()}</div>
                    </div>
                  );
                })}
              </div>

              {/* Dedicated All-Day Row (Bug #5 Fix — untimed events never hidden or given fake times!) */}
              <div className="grid grid-cols-[72px_repeat(7,1fr)] gap-1.5 py-2 border-b border-[var(--glass-border)] bg-[var(--surface-subtle)]/50">
                <div
                  className="text-[11px] font-semibold flex items-center justify-end pe-2"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {isAr ? 'طوال اليوم' : 'All-day'}
                </div>
                {weekDays.map((wd) => {
                  const allDayList = getAllDayEvents(wd.key);
                  return (
                    <div
                      key={wd.key}
                      onClick={() => openNewEventModal(wd.key)}
                      className="min-h-[36px] rounded-lg hover:bg-[var(--surface-hover)] p-1 space-y-1 cursor-pointer transition"
                      title={isAr ? 'إضافة حدث طوال اليوم' : 'Add all-day event'}
                    >
                      {allDayList.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditEventModal(ev);
                          }}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-white truncate shadow-sm cursor-pointer"
                          style={{ background: ev.color }}
                          title={ev.title}
                        >
                          {ev.title}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              {/* Hour grid */}
              <div className="divide-y divide-slate-400/10">
                {HOURS.map((hour) => (
                  <div key={hour} className="grid grid-cols-[72px_repeat(7,1fr)] gap-1.5 min-h-[46px]">
                    <div
                      className="tabular text-[11px] font-medium pt-1.5 text-end pe-2"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {String(hour).padStart(2, '0')}:00
                    </div>
                    {weekDays.map((wd) => (
                      <div
                        key={wd.key}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropOnSlot(wd.key, hour)}
                        onClick={() => openNewBlockModal(wd.key, hour)}
                        className="relative rounded-lg hover:bg-[var(--surface-subtle)] transition cursor-pointer p-0.5 space-y-0.5 min-w-0"
                      >
                        {renderSlotItems(wd.key, wd.date.getDay(), hour)}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Week Summary Strip */}
          <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {t.week.weekInNumbers}
            </span>
            <div className="flex flex-wrap items-center gap-6 tabular text-sm">
              <div>
                <span className="font-bold text-lg me-1.5" style={{ color: 'var(--accent)' }}>
                  {weekHours}h
                </span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {t.week.hoursPlanned}
                </span>
              </div>
              <div>
                <span className="font-bold text-lg me-1.5 text-emerald-500">{weekTasksDone}</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {t.week.tasksDone}
                </span>
              </div>
              <div>
                <span className="font-bold text-lg me-1.5 text-rose-500">{weekWorkouts}</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {t.week.workoutsCount}
                </span>
              </div>
              <div>
                <span className="font-bold text-lg me-1.5 text-amber-500">{weekExams}</span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {t.week.examsCount}
                </span>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Monthly Calendar with Distinct All-Day vs Timed Placement */
        <div className="glass-card p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2 text-center">
            {dayHeaderOrder.map((dIdx) => (
              <div key={dIdx} className="text-[11px] font-semibold truncate" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? DAY_NAMES_AR[dIdx] : DAY_NAMES_EN[dIdx]}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {monthGrid.map((cell) => {
              const isTodayCell = cell.key === today;
              const allDayEvs = vault.calendarEvents.filter(
                (e) => e.date === cell.key && (e.allDay || !e.startTime)
              );
              const timedEvs = vault.calendarEvents
                .filter((e) => e.date === cell.key && !e.allDay && Boolean(e.startTime))
                .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''));
              const exams = vault.exams.filter((e) => e.date === cell.key);
              const workouts = vault.workoutSessions.filter((w) => w.date === cell.key && w.completed);
              return (
                <div
                  key={cell.key}
                  onClick={() => openNewEventModal(cell.key)}
                  className={`min-h-[84px] sm:min-h-[104px] p-1.5 sm:p-2 rounded-xl border text-start flex flex-col gap-1 transition hover:border-[var(--accent)] cursor-pointer ${
                    isTodayCell
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                      : 'bg-[var(--surface-subtle)] border-transparent'
                  } ${cell.inMonth ? '' : 'opacity-40'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`tabular text-xs font-bold ${isTodayCell ? 'text-[var(--accent)]' : ''}`}>
                      {cell.day}
                    </span>
                    {workouts.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-rose-500" title="Workout" />
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {allDayEvs.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditEventModal(ev);
                        }}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white truncate"
                        style={{ background: ev.color }}
                        title={`${isAr ? 'طوال اليوم' : 'All day'}: ${ev.title}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {exams.map((ex) => (
                      <div
                        key={ex.id}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white truncate"
                      >
                        {ex.title}
                      </div>
                    ))}
                    {timedEvs.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditEventModal(ev);
                        }}
                        className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-black/25 border border-white/10 truncate flex items-center gap-1"
                      >
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: ev.color }} />
                        <span className="tabular opacity-75">{ev.startTime}</span>
                        <span className="truncate">{ev.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Time Block Add / Edit Modal */}
      <Modal
        open={Boolean(blockModal)}
        title={
          blockModal?.editId
            ? isAr
              ? 'تعديل الفترة الزمنية'
              : 'Edit Time Block'
            : t.week.addBlock
        }
        onClose={() => setBlockModal(null)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveBlock} className="space-y-3">
          <div className="text-xs font-medium tabular" style={{ color: 'var(--ink-muted)' }}>
            {blockModal?.date} · {minutesToTimeLabel(blockStartHour * 60)} –{' '}
            {minutesToTimeLabel((blockStartHour + blockDuration) * 60)}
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
          <div className="grid grid-cols-3 gap-2">
            <select
              aria-label={isAr ? 'وقت البداية' : 'Start hour'}
              className="glass-input px-2.5 py-2 text-xs tabular"
              value={blockStartHour}
              onChange={(e) => setBlockStartHour(Number(e.target.value))}
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
            <select
              aria-label={isAr ? 'المدة' : 'Duration'}
              className="glass-input px-2.5 py-2 text-xs tabular"
              value={blockDuration}
              onChange={(e) => setBlockDuration(Number(e.target.value))}
            >
              {[0.5, 1, 1.5, 2, 3, 4].map((h) => (
                <option key={h} value={h}>
                  {h}h
                </option>
              ))}
            </select>
            <select
              aria-label={isAr ? 'التصنيف' : 'Category'}
              className="glass-input px-2.5 py-2 text-xs"
              value={blockKind}
              onChange={(e) => setBlockKind(e.target.value as TimeBlock['kind'])}
            >
              {BLOCK_COLORS.map((c) => (
                <option key={c.id} value={c.id}>
                  {isAr ? c.labelAr : c.labelEn}
                </option>
              ))}
            </select>
          </div>

          {modalDraftConflict && (
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isAr ? 'يتداخل مع ' : 'Overlaps with '}
                <b>{modalDraftConflict.title}</b> ({modalDraftConflict.startLabel}–
                {modalDraftConflict.endLabel})
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {blockModal?.editId && (
              <button
                type="button"
                onClick={() => {
                  const idToRemove = blockModal.editId;
                  onUpdate((prev) => ({
                    ...prev,
                    timeBlocks: prev.timeBlocks.filter((x) => x.id !== idToRemove),
                  }));
                  setBlockModal(null);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
              >
                {t.common.delete}
              </button>
            )}
            <button
              type="submit"
              className="flex-1 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Calendar Event Add / Edit Modal (with proper All-Day Event support!) */}
      <Modal
        open={Boolean(eventModalDate)}
        title={
          editingEventId
            ? isAr
              ? 'تعديل الحدث'
              : 'Edit Event'
            : t.week.addEvent
        }
        onClose={() => {
          setEventModalDate(null);
          setEditingEventId(null);
        }}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveEvent} className="space-y-3">
          <div className="text-xs font-medium tabular" style={{ color: 'var(--ink-muted)' }}>
            {eventModalDate}
          </div>
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-sm"
            placeholder={isAr ? 'عنوان الحدث' : 'Event title'}
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            autoFocus
            required
          />

          <label className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-subtle)] text-xs font-semibold cursor-pointer">
            <span>{isAr ? 'حدث طوال اليوم (بدون وقت محدد)' : 'All-day event (no specific time)'}</span>
            <input
              type="checkbox"
              checked={eventAllDay}
              onChange={(e) => setEventAllDay(e.target.checked)}
            />
          </label>

          {!eventAllDay && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] space-y-1">
                <span style={{ color: 'var(--ink-muted)' }}>{isAr ? 'وقت البداية' : 'Start time'}</span>
                <input
                  type="time"
                  className="glass-input w-full px-2.5 py-1.5 text-xs tabular"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  required={!eventAllDay}
                />
              </label>
              <label className="text-[11px] space-y-1">
                <span style={{ color: 'var(--ink-muted)' }}>{isAr ? 'وقت النهاية (اختياري)' : 'End time (optional)'}</span>
                <input
                  type="time"
                  className="glass-input w-full px-2.5 py-1.5 text-xs tabular"
                  value={eventEndTime}
                  onChange={(e) => setEventEndTime(e.target.value)}
                />
              </label>
            </div>
          )}

          <select
            className="glass-input w-full px-3 py-2 text-xs"
            value={eventCategory}
            onChange={(e) => setEventCategory(e.target.value as CalendarEvent['category'])}
          >
            <option value="personal">{isAr ? 'شخصي' : 'Personal'}</option>
            <option value="study">{isAr ? 'دراسة' : 'Study'}</option>
            <option value="health">{isAr ? 'صحة وجيم' : 'Health / Gym'}</option>
            <option value="occasion">{isAr ? 'مناسبة' : 'Occasion'}</option>
            <option value="match">{isAr ? 'مباراة' : 'Football'}</option>
            <option value="other">{isAr ? 'أخرى' : 'Other'}</option>
          </select>
          <textarea
            rows={2}
            className="glass-input w-full p-2.5 text-xs"
            placeholder={isAr ? 'ملاحظات...' : 'Notes...'}
            value={eventNotes}
            onChange={(e) => setEventNotes(e.target.value)}
          />
          <div className="flex items-center gap-2">
            {editingEventId && (
              <button
                type="button"
                onClick={() => {
                  const idToDel = editingEventId;
                  onUpdate((prev) => ({
                    ...prev,
                    calendarEvents: prev.calendarEvents.filter((x) => x.id !== idToDel),
                  }));
                  setEventModalDate(null);
                  setEditingEventId(null);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
              >
                {t.common.delete}
              </button>
            )}
            <button
              type="submit"
              className="flex-1 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
};
