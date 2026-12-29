import React from 'react';
import { Minus, Plus, Droplets } from 'lucide-react';
import { motion } from 'framer-motion';

interface WaterWidgetProps {
  currentMl: number;
  goalMl: number;
  cupMl: number;
  title: string;
  onChange: (nextMl: number) => void;
  compact?: boolean;
}

export const WaterWidget: React.FC<WaterWidgetProps> = ({
  currentMl,
  goalMl,
  cupMl,
  title,
  onChange,
  compact = false,
}) => {
  const cupsDone = Math.round(currentMl / cupMl);
  const cupsGoal = Math.max(1, Math.round(goalMl / cupMl));
  const pct = Math.max(0, Math.min(100, (currentMl / Math.max(1, goalMl)) * 100));

  return (
    <div className="glass-card p-4 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          <Droplets className="w-3.5 h-3.5 text-sky-500" />
          <span>{title}</span>
        </div>
        <span className="tabular text-xs font-semibold text-sky-600 dark:text-sky-400">
          {Math.round(pct)}%
        </span>
      </div>

      <div className={`flex items-center ${compact ? 'gap-3' : 'gap-4'} my-auto`}>
        {/* Animated liquid-fill bottle/glass */}
        <div
          className="relative shrink-0 overflow-hidden border-2 border-sky-400/50 dark:border-sky-300/35 bg-sky-50/50 dark:bg-slate-900/50"
          style={{
            width: compact ? 52 : 62,
            height: compact ? 74 : 92,
            borderRadius: '10px 10px 18px 18px',
          }}
        >
          <motion.div
            className="absolute inset-x-0 bottom-0"
            initial={false}
            animate={{ height: `${Math.max(pct, currentMl > 0 ? 8 : 0)}%` }}
            transition={{ type: 'spring', stiffness: 100, damping: 18 }}
          >
            {/* Wave SVG */}
            <svg
              viewBox="0 0 240 16"
              preserveAspectRatio="none"
              className="w-[200%] h-3 -mt-2.5 water-wave opacity-90"
            >
              <path
                d="M0,8 C30,0 60,16 90,8 C120,0 150,16 180,8 C210,0 240,16 240,8 L240,16 L0,16 Z"
                fill="#38bdf8"
              />
            </svg>
            <div className="w-full h-full bg-gradient-to-b from-sky-400 to-blue-600" />
          </motion.div>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`tabular text-[11px] font-bold drop-shadow-sm ${pct > 52 ? 'text-white' : 'text-sky-900 dark:text-sky-100'}`}>
              {cupsDone}/{cupsGoal}
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1">
            <span className="tabular font-bold text-2xl leading-none" style={{ color: 'var(--ink-primary)' }}>
              {(currentMl / 1000).toFixed(2).replace(/\.00$/, '')}L
            </span>
            <span className="tabular text-xs" style={{ color: 'var(--ink-muted)' }}>
              / {(goalMl / 1000).toFixed(1)}L
            </span>
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            {Array.from({ length: Math.min(cupsGoal, 12) }).map((_, i) => (
              <span
                key={i}
                className={`w-2 h-2 rounded-full transition-colors ${
                  i < cupsDone ? 'bg-sky-500 shadow-[0_0_6px_rgba(14,165,233,0.6)]' : 'bg-slate-400/25'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={() => onChange(Math.max(0, currentMl - cupMl))}
              className="w-7 h-7 rounded-full flex items-center justify-center border border-slate-300/60 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition"
              title={`-${cupMl}ml`}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onChange(Math.min(8000, currentMl + cupMl))}
              className="px-2.5 h-7 rounded-full flex items-center gap-1 text-xs font-semibold bg-sky-500 hover:bg-sky-600 text-white active:scale-95 transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="tabular">{cupMl}ml</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
