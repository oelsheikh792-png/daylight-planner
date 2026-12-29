import React from 'react';
import { motion } from 'framer-motion';
import { AnimatedNumber } from './MotionPrimitives';

interface ProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  color?: string;
  trackColor?: string;
  textColor?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  percent,
  size = 92,
  strokeWidth = 8,
  label,
  color = 'var(--accent)',
  trackColor = 'var(--ring-track)',
  textColor = 'var(--ink-primary)',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped / 100);

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={false}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-bold text-xl leading-none" style={{ color: textColor }}>
          <AnimatedNumber value={clamped} suffix="%" />
        </span>
        {label && (
          <span className="text-[10px] font-medium mt-1 uppercase tracking-wide" style={{ color: textColor, opacity: 0.78 }}>
            {label}
          </span>
        )}
      </div>
    </div>
  );
};
