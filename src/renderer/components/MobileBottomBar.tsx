import React, { useEffect, useState } from 'react';
import {
  Home,
  CalendarDays,
  FileCheck2,
  Dumbbell,
  Plus,
  Droplets,
  BookOpen,
  StickyNote,
  CheckSquare,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { EnabledModules, NavTab, VaultData } from '@shared/types';
import { DEFAULT_MODULES } from '@shared/themes';

interface MobileBottomBarProps {
  vault: VaultData;
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  onQuickWater: () => void;
  onQuickQuran: () => void;
  onQuickTask: (title: string) => void;
  onOpenNote: () => void;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  vault,
  activeTab,
  onSelect,
  onQuickWater,
  onQuickQuran,
  onQuickTask,
  onOpenNote,
}) => {
  const isAr = vault.settings.language === 'ar';
  const modules: EnabledModules = { ...DEFAULT_MODULES, ...(vault.settings.modules ?? {}) };
  const [sheetOpen, setSheetOpen] = useState(false);
  const [taskText, setTaskText] = useState('');

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  const items: { id: NavTab; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { id: 'today', icon: Home, label: isAr ? 'اليوم' : 'Today' },
    modules.week
      ? { id: 'week', icon: CalendarDays, label: isAr ? 'الأسبوع' : 'Week' }
      : { id: 'notes', icon: StickyNote, label: isAr ? 'ملاحظات' : 'Notes' },
    modules.exams
      ? { id: 'exams', icon: FileCheck2, label: isAr ? 'فاينال' : 'Exams' }
      : { id: 'courses', icon: FileCheck2, label: isAr ? 'مواد' : 'Study' },
    modules.gym || modules.hydrationSleep || modules.supplements
      ? { id: 'health', icon: Dumbbell, label: isAr ? 'الصحة' : 'Health' }
      : { id: 'quran', icon: BookOpen, label: isAr ? 'قرآن' : 'Quran' },
  ];

  return (
    <>
      {/* Floating frosted-glass bottom dock on mobile screens */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 glass-card-strong rounded-3xl px-2 py-1.5 flex items-center justify-around shadow-xl"
      >
        {items.slice(0, 2).map(({ id, icon: Icon, label }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onSelect(id)}
              className="relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl transition"
              style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              {active && (
                <motion.span
                  layoutId="mobileDockActive"
                  className="absolute inset-0 rounded-2xl"
                  style={{ background: 'var(--accent-soft)' }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                />
              )}
              <Icon className="relative z-10 w-5 h-5" />
              <span className="relative z-10 text-[10px] font-bold">{label}</span>
            </button>
          );
        })}

        {/* Central elevated "+" Quick Log FAB */}
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={() => setSheetOpen(true)}
          className="w-12 h-12 -mt-6 rounded-2xl text-white flex items-center justify-center shadow-lg border-2 border-white/70"
          style={{ background: 'var(--accent)' }}
          aria-label="Quick log"
        >
          <Plus className="w-6 h-6" strokeWidth={2.6} />
        </motion.button>

        {items.slice(2).map(({ id, icon: Icon, label }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onSelect(id)}
              className="relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl transition"
              style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              {active && (
                <motion.span
                  layoutId="mobileDockActive"
                  className="absolute inset-0 rounded-2xl"
                  style={{ background: 'var(--accent-soft)' }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                />
              )}
              <Icon className="relative z-10 w-5 h-5" />
              <span className="relative z-10 text-[10px] font-bold">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Quick Log Bottom Sheet */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSheetOpen(false)}
            className="md:hidden fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-end"
          >
            <motion.div
              initial={{ y: 320 }}
              animate={{ y: 0 }}
              exit={{ y: 320 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-strong w-full rounded-b-none rounded-t-3xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {isAr ? 'تسجيل سريع من الموبايل' : 'Quick Mobile Log'}
                </h3>
                <button onClick={() => setSheetOpen(false)} className="p-1.5 rounded-full bg-[var(--surface-subtle)]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {modules.hydrationSleep && (
                  <button
                    onClick={() => { onQuickWater(); setSheetOpen(false); }}
                    className="p-3 rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300 flex flex-col items-center gap-1 text-xs font-bold active:scale-95 transition"
                  >
                    <Droplets className="w-5 h-5" />
                    +{vault.settings.waterCupMl}ml
                  </button>
                )}
                {modules.quran && (
                  <button
                    onClick={() => { onQuickQuran(); setSheetOpen(false); }}
                    className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex flex-col items-center gap-1 text-xs font-bold active:scale-95 transition"
                  >
                    <BookOpen className="w-5 h-5" />
                    {isAr ? '+1 صفحة' : '+1 Page'}
                  </button>
                )}
                {modules.notes && (
                  <button
                    onClick={() => { onOpenNote(); setSheetOpen(false); }}
                    className="p-3 rounded-2xl bg-amber-500/18 text-amber-800 dark:text-amber-300 flex flex-col items-center gap-1 text-xs font-bold active:scale-95 transition"
                  >
                    <StickyNote className="w-5 h-5" />
                    {isAr ? 'ملاحظة' : 'Note'}
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!taskText.trim()) return;
                  onQuickTask(taskText.trim());
                  setTaskText('');
                  setSheetOpen(false);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  className="glass-input flex-1 px-3 py-2.5 text-sm"
                  placeholder={isAr ? 'أضف مهمة سريعة...' : 'Quick add a task...'}
                  value={taskText}
                  onChange={(e) => setTaskText(e.target.value)}
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-2xl text-white text-xs font-bold flex items-center gap-1"
                  style={{ background: 'var(--accent)' }}
                >
                  <CheckSquare className="w-4 h-4" />
                  {isAr ? 'أضف' : 'Add'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
