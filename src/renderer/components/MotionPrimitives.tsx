import React, { useEffect, useState } from 'react';
import { motion, useSpring, useTransform, AnimatePresence } from 'framer-motion';
import { Check } from 'lucide-react';

/**
 * Smooth rolling numeric counter (animates when Daily Score %, water, or days update).
 */
export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}> = ({ value, decimals = 0, suffix = '', className = '' }) => {
  const spring = useSpring(value, { stiffness: 120, damping: 20, mass: 0.6 });
  const rounded = useTransform(spring, (latest) =>
    decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toString()
  );
  const [display, setDisplay] = useState(
    decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString()
  );

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    return rounded.on('change', (v) => setDisplay(v));
  }, [rounded]);

  return (
    <span className={`tabular ${className}`}>
      {display}
      {suffix}
    </span>
  );
};

/**
 * Tactile checkbox with a radial spark/confetti burst when checked!
 */
export const BurstCheck: React.FC<{
  checked: boolean;
  onToggle: () => void;
  size?: 'sm' | 'md';
  color?: string;
  ariaLabel?: string;
}> = ({ checked, onToggle, size = 'md', color = 'var(--accent)', ariaLabel }) => {
  const [burstId, setBurstId] = useState(0);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!checked) {
      setBurstId((n) => n + 1);
    }
    onToggle();
  };

  const dims = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const iconDims = size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3';
  const sparks = Array.from({ length: 8 }, (_, i) => i * 45);
  const sparkColors = ['#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#0ea5e9', '#fbbf24', '#34d399'];

  return (
    <span className="relative inline-flex items-center justify-center shrink-0">
      <AnimatePresence>
        {burstId > 0 &&
          sparks.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const dist = size === 'sm' ? 16 : 22;
            return (
              <motion.span
                key={`${burstId}-${deg}`}
                className="pointer-events-none absolute rounded-full"
                style={{
                  width: 4,
                  height: 4,
                  background: sparkColors[idx % sparkColors.length],
                }}
                initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                animate={{
                  opacity: 0,
                  x: Math.cos(rad) * dist,
                  y: Math.sin(rad) * dist,
                  scale: 0.3,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.48, ease: 'easeOut' }}
              />
            );
          })}
      </AnimatePresence>

      <motion.span
        role="checkbox"
        aria-checked={checked}
        aria-label={ariaLabel}
        onClick={handleClick}
        whileTap={{ scale: 0.78 }}
        animate={{ scale: checked ? [1, 1.24, 1] : 1 }}
        transition={{ duration: 0.28 }}
        className={`${dims} rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
          checked ? 'border-transparent text-white shadow-sm' : 'border-slate-400/55 bg-white/40 dark:bg-white/5'
        }`}
        style={checked ? { background: color } : undefined}
      >
        <AnimatePresence>
          {checked && (
            <motion.span
              initial={{ scale: 0, rotate: -35 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 450, damping: 22 }}
              className="flex items-center justify-center"
            >
              <Check className={iconDims} strokeWidth={3.2} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </span>
  );
};

/**
 * Staggered entrance container for lively bento card cascades.
 */
export const StaggerPage: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    initial="hidden"
    animate="show"
    exit="exit"
    variants={{
      hidden: { opacity: 0, y: 14, filter: 'blur(4px)' },
      show: {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.045 },
      },
      exit: {
        opacity: 0,
        y: -10,
        filter: 'blur(3px)',
        transition: { duration: 0.16, ease: 'easeIn' },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 14, scale: 0.985 },
      show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { type: 'spring', stiffness: 260, damping: 24 },
      },
    }}
    whileHover={{ y: -2, transition: { duration: 0.18 } }}
    className={className}
  >
    {children}
  </motion.div>
);

/**
 * Primary action button with crisp spring press + animated light-shimmer sweep.
 */
export const ShimmerButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { accentBg?: string }
> = ({ children, className = '', accentBg = 'var(--accent)', style, ...rest }) => (
  <motion.button
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.94 }}
    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
    className={`relative overflow-hidden btn-shimmer ${className}`}
    style={{ background: accentBg, ...style }}
    {...(rest as any)}
  >
    <span className="relative z-10 inline-flex items-center justify-center gap-1.5">{children}</span>
  </motion.button>
);
