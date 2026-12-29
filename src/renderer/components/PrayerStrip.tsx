import React from 'react';
import { Check, Compass } from 'lucide-react';
import type { Language, PrayerName, PrayerTimesData } from '@shared/types';
import { getT } from '@shared/i18n';

interface PrayerStripProps {
  prayers: PrayerTimesData | null;
  logs: Partial<Record<PrayerName, boolean>>;
  onToggle: (name: PrayerName) => void;
  language: Language;
  timeFormat: '12h' | '24h';
}

export function formatClock(hhmm: string, mode: '12h' | '24h'): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = String(Number(mStr ?? 0)).padStart(2, '0');
  if (mode === '24h') return `${String(h).padStart(2, '0')}:${m}`;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${period}`;
}

const ORDERED: PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

export function getNextPrayer(prayers: PrayerTimesData | null): {
  name: PrayerName;
  time: string;
  minsLeft: number;
} | null {
  if (!prayers) return null;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (const name of ORDERED) {
    const [h, m] = prayers.timings[name].split(':').map(Number);
    const pMin = h * 60 + m;
    if (pMin > nowMin) {
      return { name, time: prayers.timings[name], minsLeft: pMin - nowMin };
    }
  }
  // Wrap to Fajr tomorrow
  const [h, m] = prayers.timings.Fajr.split(':').map(Number);
  return { name: 'Fajr', time: prayers.timings.Fajr, minsLeft: 24 * 60 - nowMin + h * 60 + m };
}

export const PrayerStrip: React.FC<PrayerStripProps> = ({
  prayers,
  logs,
  onToggle,
  language,
  timeFormat,
}) => {
  const t = getT(language);
  const next = getNextPrayer(prayers);

  const fmtRemaining = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (language === 'ar') return h > 0 ? `${h}س ${m}د` : `${m} د`;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  return (
    <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-[160px]">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Compass className="w-4.5 h-4.5" />
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            {t.today.prayersTitle}
          </div>
          {next ? (
            <div className="text-sm font-semibold tabular" style={{ color: 'var(--ink-primary)' }}>
              {t.today.nextPrayer}: {t.prayers[next.name]} · {fmtRemaining(next.minsLeft)}
            </div>
          ) : (
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>—</div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
        {ORDERED.map((name) => {
          const done = Boolean(logs[name]);
          const isNext = next?.name === name;
          const time = prayers?.timings[name] ?? '--:--';
          return (
            <button
              key={name}
              onClick={() => onToggle(name)}
              className={`px-3 py-1.5 rounded-xl border text-center transition active:scale-95 flex items-center gap-2 ${
                done
                  ? 'bg-emerald-500/18 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : isNext
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-transparent bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                  done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-400/50'
                }`}
              >
                {done && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
              </span>
              <div className="leading-tight text-start">
                <div className="text-[11px] font-semibold">{t.prayers[name]}</div>
                <div className="tabular text-[10px]" style={{ color: done ? undefined : 'var(--ink-muted)' }}>
                  {prayers ? formatClock(time, timeFormat) : '--:--'}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
