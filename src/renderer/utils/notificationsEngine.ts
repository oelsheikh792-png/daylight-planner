import type {
  AppNotificationItem,
  FootballResponse,
  NotificationCategory,
  NotificationSoundPreset,
  PrayerName,
  PrayerTimesData,
  VaultData,
} from '@shared/types';
import { todayKey, uid } from '@shared/defaults';
import { VERIFIED_AZKAR, VERIFIED_QURAN_REMINDERS } from '@shared/azkar';

export function isWithinQuietHours(
  now: Date,
  enabled?: boolean,
  quietStart = '23:00',
  quietEnd = '06:00'
): boolean {
  if (!enabled) return false;
  const parseMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = parseMin(quietStart);
  const e = parseMin(quietEnd);
  if (s === e) return false;
  if (s < e) return cur >= s && cur < e;
  // Overnight wrap (e.g. 23:00 -> 06:00)
  return cur >= s || cur < e;
}

export function playNotificationSound(preset: NotificationSoundPreset = 'gentle'): void {
  if (preset === 'mute' || typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      preset === 'bell'
        ? [880, 1318.5]
        : preset === 'chime'
        ? [523.25, 659.25, 783.99]
        : [587.33, 880]; // gentle

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = preset === 'bell' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    /* ignore audio autoplay blocks */
  }
}

export async function dispatchPwaNotification(title: string, body: string, tag: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag,
          icon: './icon-256.png',
          badge: './icon-256.png',
        });
        return;
      }
    }
    new Notification(title, { body, tag, icon: './icon-256.png' });
  } catch {
    /* ignore */
  }
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Evaluates due notifications across all 10 Life OS categories without duplicates.
 * Returns any newly triggered `AppNotificationItem` entries to append to `vault.notificationHistory`.
 */
export function evaluateDueNotifications(
  vault: VaultData,
  prayers: PrayerTimesData | null,
  football: FootballResponse | null,
  now = new Date()
): AppNotificationItem[] {
  const prefs = vault.settings.notifications;
  const isAr = vault.settings.language === 'ar';
  const today = todayKey(now);
  const nowTs = now.getTime();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const dow = now.getDay();

  // Respect Quiet Hours
  if (
    isWithinQuietHours(
      now,
      prefs.quietHoursEnabled,
      prefs.quietStart ?? '23:00',
      prefs.quietEnd ?? '06:00'
    )
  ) {
    return [];
  }

  const history = vault.notificationHistory ?? [];
  const existingDedupe = new Set(history.map((n) => n.dedupeKey));
  const isCatOn = (cat: NotificationCategory) => prefs.categories?.[cat] !== false;
  const lead = Math.max(5, prefs.leadMinutes || 15);

  const fresh: AppNotificationItem[] = [];
  const push = (item: Omit<AppNotificationItem, 'id' | 'createdAt' | 'read' | 'dismissed'>) => {
    if (existingDedupe.has(item.dedupeKey)) return;
    existingDedupe.add(item.dedupeKey);
    fresh.push({
      ...item,
      id: uid('ntf'),
      createdAt: nowTs,
      read: false,
      dismissed: false,
    });
  };

  // 1. Snoozed items waking up
  for (const n of history) {
    if (!n.dismissed && n.snoozedUntil && n.snoozedUntil <= nowTs) {
      const wakeKey = `${n.dedupeKey}:snooze-wake:${n.snoozedUntil}`;
      push({
        dedupeKey: wakeKey,
        category: n.category,
        priority: n.priority,
        title: n.title,
        body: n.body,
        actionTab: n.actionTab,
      });
    }
  }

  // 2. Prayers
  if (prefs.prayers && isCatOn('prayer') && prayers) {
    const names: PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    for (const p of names) {
      const pMin = parseMinutes(prayers.timings[p]);
      if (pMin === null) continue;
      if (nowMin >= pMin - 5 && nowMin <= pMin + 5 && !vault.prayerLogs[today]?.[p]) {
        push({
          dedupeKey: `prayer:${today}:${p}`,
          category: 'prayer',
          priority: 'high',
          title: isAr ? `حان وقت صلاة ${p}` : `${p} Prayer Time`,
          body: `${prayers.timings[p]} · ${vault.profile.city}`,
          actionTab: 'today',
        });
      }
    }
  }

  // 3. Exams (supports configurable 7d, 3d, 1d, 2h, and custom reminders!)
  if (prefs.exams && isCatOn('exam')) {
    for (const ex of vault.exams) {
      if (ex.completed) continue;
      const targetTs = new Date(`${ex.date}T${ex.startTime || '09:00'}:00`).getTime();
      if (Number.isNaN(targetTs) || targetTs < nowTs) continue;
      const minsLeft = Math.round((targetTs - nowTs) / 60_000);
      const rules =
        ex.reminders && ex.reminders.length > 0
          ? ex.reminders.filter((r) => r.enabled)
          : [
              { id: 'd7', preset: '7d' as const, minutesBefore: 7 * 1440, enabled: true },
              { id: 'd3', preset: '3d' as const, minutesBefore: 3 * 1440, enabled: true },
              { id: 'd1', preset: '1d' as const, minutesBefore: 1440, enabled: true },
              { id: 'h2', preset: '2h' as const, minutesBefore: 120, enabled: true },
            ];

      for (const r of rules) {
        // Trigger when crossing into the reminder window (within a 45-min grace window)
        if (minsLeft <= r.minutesBefore && minsLeft >= Math.max(0, r.minutesBefore - 45)) {
          const label =
            r.preset === 'custom'
              ? `${r.minutesBefore}m`
              : r.preset;
          push({
            dedupeKey: `exam:${ex.id}:${r.preset}:${r.minutesBefore}`,
            category: 'exam',
            priority: 'high',
            title: isAr ? `تذكير امتحان (${label}): ${ex.title}` : `Exam reminder (${label}): ${ex.title}`,
            body: `${ex.date} · ${ex.startTime}${ex.room ? ` · ${ex.room}` : ''}`,
            actionTab: 'exams',
          });
        }
      }
    }
  }

  // 4. University Lectures & Sections today
  if (prefs.classes && isCatOn('lecture')) {
    for (const c of vault.courses) {
      for (const s of c.slots) {
        if (s.dayOfWeek !== dow) continue;
        const sMin = parseMinutes(s.start);
        if (sMin === null) continue;
        if (nowMin >= sMin - lead && nowMin <= sMin) {
          push({
            dedupeKey: `lecture:${today}:${s.id}`,
            category: 'lecture',
            priority: 'normal',
            title: isAr ? `محاضرة قريباً: ${c.code}` : `Upcoming ${s.type}: ${c.code}`,
            body: `${c.title} · ${s.start}${s.room || c.room ? ` · ${s.room || c.room}` : ''}`,
            actionTab: 'courses',
          });
        }
      }
    }
  }

  // 5. Academic Assignments due today or tomorrow
  if (isCatOn('assignment')) {
    for (const a of vault.assignments ?? []) {
      if (a.status === 'done') continue;
      if (a.dueDate === today) {
        push({
          dedupeKey: `assignment:due-today:${today}:${a.id}`,
          category: 'assignment',
          priority: a.priority === 'high' ? 'high' : 'normal',
          title: isAr ? `موعد تسليم اليوم: ${a.title}` : `Assignment due today: ${a.title}`,
          body: `${a.dueDate}${a.dueTime ? ` · ${a.dueTime}` : ''}`,
          actionTab: 'courses',
        });
      }
    }
  }

  // 6. Planned Study Sessions
  if (isCatOn('study')) {
    for (const st of vault.studySessions ?? []) {
      if (st.completed || st.date !== today || !st.startTime) continue;
      const stMin = parseMinutes(st.startTime);
      if (stMin !== null && nowMin >= stMin - lead && nowMin <= stMin + 5) {
        push({
          dedupeKey: `study:${today}:${st.id}`,
          category: 'study',
          priority: 'normal',
          title: isAr ? `جلسة مذاكرة: ${st.subject}` : `Study session: ${st.subject}`,
          body: `${st.startTime} · ${st.durationMin} min`,
          actionTab: 'courses',
        });
      }
    }
  }

  // 7. Personal Timed Tasks
  if (isCatOn('task')) {
    for (const tk of vault.tasks) {
      if (tk.completed || tk.date !== today || !tk.dueTime) continue;
      const tMin = parseMinutes(tk.dueTime);
      if (tMin !== null && nowMin >= tMin - lead && nowMin <= tMin + 5) {
        push({
          dedupeKey: `task:${today}:${tk.id}:${tk.dueTime}`,
          category: 'task',
          priority: tk.isTopThree || tk.priority === 'high' ? 'high' : 'normal',
          title: isAr ? `موعد مهمة: ${tk.title}` : `Task reminder: ${tk.title}`,
          body: `${tk.dueTime}`,
          actionTab: 'today',
        });
      }
    }
  }

  // 8. Football Subscribed Match Reminders
  if (prefs.matches && isCatOn('football') && football) {
    const subscribed = new Set(vault.settings.football.matchReminders ?? []);
    for (const m of football.matches) {
      if (!subscribed.has(m.id) && !m.isBigMatch) continue;
      if (!subscribed.has(m.id)) continue;
      if (!m.kickoffIso) continue;
      const koTs = new Date(m.kickoffIso).getTime();
      if (Number.isNaN(koTs)) continue;
      const diffMin = Math.round((koTs - nowTs) / 60_000);
      if (diffMin <= 30 && diffMin >= -5) {
        push({
          dedupeKey: `football:${m.id}:kickoff`,
          category: 'football',
          priority: 'normal',
          title: isAr
            ? `مباراة قريباً: ${m.homeTeam} ضد ${m.awayTeam}`
            : `Kickoff soon: ${m.homeTeam} vs ${m.awayTeam}`,
          body: m.leagueName,
          actionTab: 'football',
        });
      }
    }
  }

  // 9. Periodic Automatic Quran Verse & Azkar Reminders (Every 1h, 2h, 3h, 4h, or custom!)
  const dhikr = prefs.dhikr;
  if (dhikr?.enabled && (dhikr.includeQuranVerses || dhikr.includeAzkar)) {
    const intervalMin = Math.max(15, dhikr.intervalMinutes || 120);
    const bucket = Math.floor(nowTs / (intervalMin * 60_000));
    const useQuran =
      dhikr.includeQuranVerses && (!dhikr.includeAzkar || bucket % 2 === 0);

    if (useQuran && isCatOn('quran')) {
      const verse = VERIFIED_QURAN_REMINDERS[bucket % VERIFIED_QURAN_REMINDERS.length];
      push({
        dedupeKey: `dhikr-quran:bucket:${bucket}`,
        category: 'quran',
        priority: 'low',
        title: isAr ? `${verse.surahAr} (${verse.ayahRef})` : `Quran Reminder · ${verse.surahEn} (${verse.ayahRef})`,
        body: isAr ? verse.arabic : `${verse.arabic} — ${verse.english}`,
        actionTab: 'quran',
      });
    } else if (dhikr.includeAzkar && isCatOn('azkar')) {
      const pool = VERIFIED_AZKAR.filter(
        (a) => a.category === 'daily' || a.category === 'tasbeeh' || a.category === 'istighfar'
      );
      const zikr = pool[bucket % pool.length] ?? VERIFIED_AZKAR[0];
      push({
        dedupeKey: `dhikr-azkar:bucket:${bucket}`,
        category: 'azkar',
        priority: 'low',
        title: isAr ? `تذكير بالذكر · ${zikr.referenceAr}` : `Dhikr Reminder · ${zikr.referenceEn}`,
        body: isAr ? zikr.arabic : `${zikr.arabic} — ${zikr.translationEn}`,
        actionTab: 'quran',
      });
    }
  }

  // 10. Gym Workout Reminder (if scheduled workout day and not yet logged by 18:00)
  if (prefs.gym && isCatOn('gym') && now.getHours() >= 18) {
    const split = vault.workoutSplits.find((s) => s.dayOfWeek === dow);
    const done = vault.workoutSessions.some((s) => s.date === today && s.completed);
    if (split && !split.isRest && split.exercises.length > 0 && !done) {
      push({
        dedupeKey: `gym:${today}:${split.id}`,
        category: 'gym',
        priority: 'low',
        title: isAr ? `تمرين اليوم: ${split.nameAr || split.name}` : `Today's workout: ${split.name}`,
        body: split.focus || (isAr ? 'جاهز لتسجيل جلسة اليوم؟' : 'Ready to log your training session?'),
        actionTab: 'health',
      });
    }
  }

  return fresh;
}
