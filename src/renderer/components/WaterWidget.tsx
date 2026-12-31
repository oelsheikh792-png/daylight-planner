import React, { useState } from 'react';
import { Minus, Plus, Droplets, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import type { WaterUnit } from '@shared/types';

interface WaterWidgetProps {
  currentMl: number;
  goalMl: number;
  cupMl: number;
  unit?: WaterUnit;
  title: string;
  isAr?: boolean;
  weeklyTotalMl?: number;
  onChange: (nextMl: number) => void;
  onUnitChange?: (unit: WaterUnit) => void;
  onGoalChange?: (goalMl: number) => void;
  compact?: boolean;
}

const ML_PER_OZ = 29.5735;

export function formatWaterAmount(ml: number, unit: WaterUnit, cupMl = 250): string {
  const safeMl = Math.max(0, Number.isFinite(ml) ? ml : 0);
  switch (unit) {
    case 'L':
      return `${(safeMl / 1000).toFixed(2).replace(/\.00$/, '')} L`;
    case 'oz':
      return `${Math.round(safeMl / ML_PER_OZ)} oz`;
    case 'cups':
      return `${(safeMl / Math.max(50, cupMl)).toFixed(1).replace(/\.0$/, '')} cups`;
    case 'ml':
    default:
      return `${Math.round(safeMl)} ml`;
  }
}

export const WaterWidget: React.FC<WaterWidgetProps> = ({
  currentMl,
  goalMl,
  cupMl,
  unit = 'ml',
  title,
  isAr = false,
  weeklyTotalMl,
  onChange,
  onUnitChange,
  onGoalChange,
  compact = false,
}) => {
  const safeCurrent = Math.max(0, Number.isFinite(currentMl) ? currentMl : 0);
  const safeGoal = Math.max(250, Number.isFinite(goalMl) ? goalMl : 3000);
  const safeCup = Math.max(50, Number.isFinite(cupMl) ? cupMl : 250);

  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(safeGoal));

  const cupsDone = Math.round(safeCurrent / safeCup);
  const cupsGoal = Math.max(1, Math.round(safeGoal / safeCup));
  const pct = Math.max(0, Math.min(100, (safeCurrent / safeGoal) * 100));

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customInput);
    if (!Number.isFinite(val) || val <= 0) return;
    const addMl =
      unit === 'L'
        ? Math.round(val * 1000)
        : unit === 'oz'
        ? Math.round(val * ML_PER_OZ)
        : unit === 'cups'
        ? Math.round(val * safeCup)
        : Math.round(val);
    onChange(Math.min(12000, safeCurrent + addMl));
    setCustomInput('');
    setCustomOpen(false);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(goalInput);
    if (!Number.isFinite(val) || val <= 0 || !onGoalChange) return;
    const nextGoalMl =
      unit === 'L'
        ? Math.round(val * 1000)
        : unit === 'oz'
        ? Math.round(val * ML_PER_OZ)
        : unit === 'cups'
        ? Math.round(val * safeCup)
        : Math.round(val);
    onGoalChange(Math.max(500, Math.min(10000, nextGoalMl)));
    setEditingGoal(false);
  };

  return (
    <div className="glass-card p-4 flex flex-col justify-between gap-3 h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          <Droplets className="w-4 h-4 text-sky-400" strokeWidth={1.9} />
          <span>{title}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {onUnitChange && (
            <select
              aria-label={isAr ? 'وحدة قياس الماء' : 'Water unit'}
              value={unit}
              onChange={(e) => onUnitChange(e.target.value as WaterUnit)}
              className="glass-input px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer"
            >
              <option value="ml">ml</option>
              <option value="L">L</option>
              <option value="cups">{isAr ? 'أكواب' : 'cups'}</option>
              <option value="oz">oz</option>
            </select>
          )}
          <span className="tabular text-xs font-bold text-sky-500 dark:text-sky-400">
            {Math.round(pct)}%
          </span>
        </div>
      </div>

      <div className={`flex items-center ${compact ? 'gap-3' : 'gap-4'} my-auto`}>
        {/* Animated liquid-fill glass */}
        <div
          className="relative shrink-0 overflow-hidden border-2 border-sky-400/45 bg-slate-900/45"
          style={{
            width: compact ? 52 : 62,
            height: compact ? 74 : 92,
            borderRadius: '10px 10px 18px 18px',
          }}
        >
          <motion.div
            className="absolute inset-x-0 bottom-0"
            initial={false}
            animate={{ height: `${Math.max(pct, safeCurrent > 0 ? 8 : 0)}%` }}
            transition={{ type: 'spring', stiffness: 100, damping: 18 }}
          >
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
            <span className="tabular text-[11px] font-bold text-white drop-shadow">
              {cupsDone}/{cupsGoal}
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="tabular font-bold text-xl sm:text-2xl leading-none" style={{ color: 'var(--ink-primary)' }}>
              {formatWaterAmount(safeCurrent, unit, safeCup)}
            </span>
            <button
              type="button"
              onClick={() => {
                if (!onGoalChange) return;
                setGoalInput(
                  unit === 'L'
                    ? String(Number((safeGoal / 1000).toFixed(2)))
                    : unit === 'oz'
                    ? String(Math.round(safeGoal / ML_PER_OZ))
                    : unit === 'cups'
                    ? String(Math.round(safeGoal / safeCup))
                    : String(safeGoal)
                );
                setEditingGoal((v) => !v);
              }}
              className={`tabular text-xs ${onGoalChange ? 'hover:underline cursor-pointer' : ''}`}
              style={{ color: 'var(--ink-muted)' }}
              title={onGoalChange ? (isAr ? 'اضغط لتعديل الهدف اليومي' : 'Click to edit daily goal') : undefined}
            >
              / {formatWaterAmount(safeGoal, unit, safeCup)}
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {Array.from({ length: Math.min(cupsGoal, 12) }).map((_, i) => (
              <span
                key={i}
                className={`w-2 h-2 rounded-full transition-colors ${
                  i < cupsDone ? 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.6)]' : 'bg-slate-400/25'
                }`}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => onChange(Math.max(0, safeCurrent - safeCup))}
              aria-label={isAr ? 'إنقاص كوب ماء' : 'Remove water intake'}
              className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 hover:bg-white/10 active:scale-95 transition cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => onChange(Math.min(12000, safeCurrent + safeCup))}
              className="px-3 h-8 rounded-full flex items-center gap-1 text-xs font-semibold bg-sky-500 hover:bg-sky-600 text-white active:scale-95 transition shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              <span className="tabular">{formatWaterAmount(safeCup, unit, safeCup)}</span>
            </button>
            {!compact && (
              <>
                <button
                  type="button"
                  onClick={() => setCustomOpen((v) => !v)}
                  className="px-2.5 h-8 rounded-full text-[11px] font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] cursor-pointer"
                >
                  {isAr ? '+ كمية' : '+ Custom'}
                </button>
                {safeCurrent > 0 && (
                  <button
                    type="button"
                    onClick={() => onChange(0)}
                    aria-label={isAr ? 'تصفير ماء اليوم' : 'Reset today water'}
                    title={isAr ? 'تصفير اليوم' : 'Reset today'}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.9} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {customOpen && (
        <form onSubmit={handleAddCustom} className="flex items-center gap-1.5 pt-1 border-t border-[var(--glass-border)]">
          <input
            type="number"
            step="any"
            min="0.1"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder={isAr ? `الكمية بـ (${unit})` : `Amount in ${unit}`}
            className="glass-input flex-1 px-2.5 py-1.5 text-xs tabular"
            autoFocus
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500 text-white cursor-pointer"
          >
            {isAr ? 'إضافة' : 'Add'}
          </button>
        </form>
      )}

      {editingGoal && onGoalChange && (
        <form onSubmit={handleSaveGoal} className="flex items-center gap-1.5 pt-1 border-t border-[var(--glass-border)]">
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {isAr ? 'الهدف:' : 'Goal:'}
          </span>
          <input
            type="number"
            step="any"
            min="0.25"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            className="glass-input flex-1 px-2.5 py-1.5 text-xs tabular"
            autoFocus
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {isAr ? 'حفظ' : 'Save'}
          </button>
        </form>
      )}

      {weeklyTotalMl !== undefined && (
        <div className="pt-2 border-t border-[var(--glass-border)] flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          <span>{isAr ? 'ملخص آخر 7 أيام' : '7-day summary'}</span>
          <span className="tabular font-semibold" style={{ color: 'var(--ink-secondary)' }}>
            {formatWaterAmount(weeklyTotalMl, unit === 'ml' ? 'L' : unit, safeCup)} ·{' '}
            {isAr ? 'متوسط' : 'avg'} {formatWaterAmount(weeklyTotalMl / 7, unit, safeCup)}/{isAr ? 'يوم' : 'd'}
          </span>
        </div>
      )}
    </div>
  );
};
