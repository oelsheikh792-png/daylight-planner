import React, { useEffect, useState } from 'react';
import {
  Home,
  CalendarDays,
  GraduationCap,
  BookOpen,
  LayoutGrid,
  Dumbbell,
  FileCheck2,
  Trophy,
  BarChart3,
  StickyNote,
  Settings,
  Bell,
  Timer,
  Droplets,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { EnabledModules, NavTab, VaultData } from '@shared/types';
import { DEFAULT_MODULES } from '@shared/themes';

interface MobileBottomBarProps {
  vault: VaultData;
  activeTab: NavTab;
  unreadNotifications: number;
  onSelect: (tab: NavTab) => void;
  onQuickWater: () => void;
  onOpenNotifications: () => void;
  onOpenFocusMode: () => void;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  vault,
  activeTab,
  unreadNotifications,
  onSelect,
  onQuickWater,
  onOpenNotifications,
  onOpenFocusMode,
}) => {
  const isAr = vault.settings.language === 'ar';
  const modules: EnabledModules = { ...DEFAULT_MODULES, ...(vault.settings.modules ?? {}) };
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const primaryTabs: {
    id: NavTab;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    label: string;
  }[] = [
    { id: 'today', icon: Home, label: isAr ? 'اليوم' : 'Today' },
    modules.week
      ? { id: 'week', icon: CalendarDays, label: isAr ? 'التقويم' : 'Calendar' }
      : { id: 'notes', icon: StickyNote, label: isAr ? 'ملاحظات' : 'Notes' },
    modules.courses || modules.exams
      ? { id: 'courses', icon: GraduationCap, label: isAr ? 'الجامعة' : 'Academic' }
      : { id: 'analytics', icon: BarChart3, label: isAr ? 'تحليلات' : 'Analytics' },
    modules.quran
      ? { id: 'quran', icon: BookOpen, label: isAr ? 'القرآن' : 'Islamic' }
      : { id: 'health', icon: Dumbbell, label: isAr ? 'الصحة' : 'Health' },
  ];

  const isPrimaryActive = primaryTabs.some((t) => t.id === activeTab);

  const moreDestinations: {
    id: NavTab;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    label: string;
    enabled: boolean;
  }[] = [
    { id: 'exams', icon: FileCheck2, label: isAr ? 'الامتحانات والعد التنازلي' : 'Exams & Countdowns', enabled: Boolean(modules.exams) },
    { id: 'health', icon: Dumbbell, label: isAr ? 'الصحة والجيم والماء' : 'Health, Gym & Sleep', enabled: Boolean(modules.gym || modules.hydrationSleep || modules.supplements) },
    { id: 'football', icon: Trophy, label: isAr ? 'مركز كرة القدم' : 'Football Center', enabled: Boolean(modules.football) },
    { id: 'analytics', icon: BarChart3, label: isAr ? 'التحليلات والإحصاءات' : 'Life Analytics', enabled: modules.analytics !== false },
    { id: 'notes', icon: StickyNote, label: isAr ? 'الملاحظات واليوميات' : 'Notes & Journal', enabled: Boolean(modules.notes) },
    { id: 'settings', icon: Settings, label: isAr ? 'الإعدادات والأمان' : 'Settings & Security', enabled: true },
  ];

  return (
    <>
      {/* Clean docked mobile & tablet bottom bar — safe-area padded, zero content-overlapping protruding buttons */}
      <nav
        aria-label={isAr ? 'التنقل السفلي' : 'Bottom navigation'}
        style={{
          paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom, 0px))',
        }}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--glass-bg-strong)] backdrop-blur-xl border-t border-[var(--glass-border)] px-2 pt-1.5"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {primaryTabs.map(({ id, icon: Icon, label }) => {
            const active = activeTab === id && !moreOpen;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelect(id);
                }}
                aria-current={active ? 'page' : undefined}
                className="relative min-h-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--ink-secondary)' }}
              >
                {active && (
                  <motion.span
                    layoutId="mobileNavPill"
                    className="absolute inset-0 rounded-xl"
                    style={{ background: 'var(--accent-soft)' }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon className="relative z-10 w-5 h-5" strokeWidth={active ? 2.2 : 1.85} />
                <span className="relative z-10 text-[11px] font-semibold leading-tight truncate max-w-full">
                  {label}
                </span>
              </button>
            );
          })}

          {/* 5th Tab: More & Quick Actions */}
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className="relative min-h-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer"
            style={{
              color: moreOpen || !isPrimaryActive ? 'var(--accent)' : 'var(--ink-secondary)',
            }}
          >
            {(moreOpen || !isPrimaryActive) && (
              <span
                className="absolute inset-0 rounded-xl"
                style={{ background: 'var(--accent-soft)' }}
              />
            )}
            <span className="relative z-10 inline-flex">
              <LayoutGrid className="w-5 h-5" strokeWidth={moreOpen || !isPrimaryActive ? 2.2 : 1.85} />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -end-1.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950" />
              )}
            </span>
            <span className="relative z-10 text-[11px] font-semibold leading-tight">
              {isAr ? 'المزيد' : 'More'}
            </span>
          </button>
        </div>
      </nav>

      {/* Progressive Disclosure "More & Quick Actions" Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMoreOpen(false)}
            className="lg:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-end"
          >
            <motion.div
              initial={{ y: 320 }}
              animate={{ y: 0 }}
              exit={{ y: 320 }}
              transition={{ type: 'spring', stiffness: 330, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              }}
              className="glass-card-strong w-full rounded-b-none rounded-t-3xl p-5 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {isAr ? 'كل الأقسام والإجراءات السريعة' : 'All Modules & Quick Actions'}
                </h3>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Close menu'}
                  className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.9} />
                </button>
              </div>

              {/* Quick Actions Strip */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenFocusMode();
                    setMoreOpen(false);
                  }}
                  className="min-h-[56px] p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer"
                >
                  <Timer className="w-4 h-4" strokeWidth={1.9} />
                  <span>{isAr ? 'بومودورو' : 'Pomodoro'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenNotifications();
                    setMoreOpen(false);
                  }}
                  className="min-h-[56px] p-2.5 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-300 flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.9} />
                  <span>
                    {isAr ? 'التنبيهات' : 'Alerts'}
                    {unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
                  </span>
                </button>

                {modules.hydrationSleep && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuickWater();
                      setMoreOpen(false);
                    }}
                    className="min-h-[56px] p-2.5 rounded-xl bg-sky-500/12 border border-sky-500/25 text-sky-300 flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer"
                  >
                    <Droplets className="w-4 h-4" strokeWidth={1.9} />
                    <span>+{vault.settings.waterCupMl}ml</span>
                  </button>
                )}
              </div>

              {/* Remaining Modules Grid */}
              <div className="grid grid-cols-2 gap-2">
                {moreDestinations
                  .filter((d) => d.enabled)
                  .map(({ id, icon: Icon, label }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onSelect(id);
                          setMoreOpen(false);
                        }}
                        className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-start flex items-center gap-2.5 text-xs font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                            : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" strokeWidth={1.9} />
                        <span className="leading-snug">{label}</span>
                      </button>
                    );
                  })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
