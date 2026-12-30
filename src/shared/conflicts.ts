import type { VaultData } from './types';

export interface ScheduledEntry {
  id: string;
  title: string;
  kind: 'block' | 'class' | 'exam' | 'event' | 'task';
  date: string;
  startMin: number;
  endMin: number;
  startLabel: string;
  endLabel: string;
}

export interface ScheduleConflict {
  id: string;
  date: string;
  a: ScheduledEntry;
  b: ScheduledEntry;
  overlapMinutes: number;
}

export function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function minutesToTimeLabel(totalMin: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMin)));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function collectScheduledEntriesForDate(vault: VaultData, dateKey: string): ScheduledEntry[] {
  const entries: ScheduledEntry[] = [];
  const dateObj = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(dateObj.getTime())) return entries;
  const dow = dateObj.getDay();

  // 1. Time blocks
  for (const blk of vault.timeBlocks) {
    if (blk.date !== dateKey) continue;
    const startMin = Math.round(blk.startHour * 60);
    const endMin = Math.round((blk.startHour + Math.max(0.25, blk.durationHours)) * 60);
    entries.push({
      id: blk.id,
      title: blk.title,
      kind: 'block',
      date: dateKey,
      startMin,
      endMin,
      startLabel: minutesToTimeLabel(startMin),
      endLabel: minutesToTimeLabel(endMin),
    });
  }

  // 2. Weekly university classes on matching weekday
  for (const course of vault.courses) {
    for (const slot of course.slots) {
      if (slot.dayOfWeek !== dow) continue;
      const s = parseTimeToMinutes(slot.start);
      if (s === null) continue;
      const e = parseTimeToMinutes(slot.end);
      const endMin = e !== null && e > s ? e : s + 60;
      entries.push({
        id: slot.id,
        title: `${course.code} · ${course.title}`,
        kind: 'class',
        date: dateKey,
        startMin: s,
        endMin,
        startLabel: minutesToTimeLabel(s),
        endLabel: minutesToTimeLabel(endMin),
      });
    }
  }

  // 3. Scheduled exams on matching date
  for (const ex of vault.exams) {
    if (ex.date !== dateKey || ex.completed) continue;
    const s = parseTimeToMinutes(ex.startTime);
    if (s === null) continue;
    const e = parseTimeToMinutes(ex.endTime);
    const endMin = e !== null && e > s ? e : s + 120;
    entries.push({
      id: ex.id,
      title: ex.title,
      kind: 'exam',
      date: dateKey,
      startMin: s,
      endMin,
      startLabel: minutesToTimeLabel(s),
      endLabel: minutesToTimeLabel(endMin),
    });
  }

  // 4. Timed calendar events
  for (const ev of vault.calendarEvents) {
    if (ev.date !== dateKey || !ev.startTime) continue;
    const s = parseTimeToMinutes(ev.startTime);
    if (s === null) continue;
    const e = parseTimeToMinutes(ev.endTime);
    const endMin = e !== null && e > s ? e : s + 60;
    entries.push({
      id: ev.id,
      title: ev.title,
      kind: 'event',
      date: dateKey,
      startMin: s,
      endMin,
      startLabel: minutesToTimeLabel(s),
      endLabel: minutesToTimeLabel(endMin),
    });
  }

  // 5. Timed tasks on matching date
  for (const tk of vault.tasks) {
    if (tk.date !== dateKey || tk.completed || !tk.dueTime) continue;
    const s = parseTimeToMinutes(tk.dueTime);
    if (s === null) continue;
    const endMin = s + 30;
    entries.push({
      id: tk.id,
      title: tk.title,
      kind: 'task',
      date: dateKey,
      startMin: s,
      endMin,
      startLabel: minutesToTimeLabel(s),
      endLabel: minutesToTimeLabel(endMin),
    });
  }

  return entries.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
}

export function detectScheduleConflicts(vault: VaultData, dateKey: string): ScheduleConflict[] {
  const entries = collectScheduledEntriesForDate(vault, dateKey);
  const conflicts: ScheduleConflict[] = [];

  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      if (b.startMin >= a.endMin) break;
      const overlapStart = Math.max(a.startMin, b.startMin);
      const overlapEnd = Math.min(a.endMin, b.endMin);
      if (overlapEnd > overlapStart) {
        conflicts.push({
          id: `${dateKey}_${a.id}_${b.id}`,
          date: dateKey,
          a,
          b,
          overlapMinutes: overlapEnd - overlapStart,
        });
      }
    }
  }
  return conflicts;
}

export function getConflictingEntryIds(conflicts: ScheduleConflict[]): Set<string> {
  const ids = new Set<string>();
  for (const c of conflicts) {
    ids.add(c.a.id);
    ids.add(c.b.id);
  }
  return ids;
}
