import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Home,
  BarChart3,
  CalendarDays,
  FileCheck2,
  GraduationCap,
  Dumbbell,
  BookOpen,
  Trophy,
  StickyNote,
  Settings,
  Droplets,
  Moon,
  Languages,
  SlidersHorizontal,
  Smartphone,
  Bell,
  Timer,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { NavTab, VaultData } from '@shared/types';
import { getT } from '@shared/i18n';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  vault: VaultData;
  onNavigate: (tab: NavTab) => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onAddWater: () => void;
  onOpenCustomize: () => void;
  onOpenMobile: () => void;
  onOpenNotifications: () => void;
  onOpenFocusMode: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  vault,
  onNavigate,
  onToggleTheme,
  onToggleLanguage,
  onAddWater,
  onOpenCustomize,
  onOpenMobile,
  onOpenNotifications,
  onOpenFocusMode,
}) => {
  const [query, setQuery] = useState('');
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const actions = useMemo(
    () => [
      { id: 'go-today', label: t.nav.today, hint: 'Page', icon: Home, run: () => onNavigate('today') },
      { id: 'go-analytics', label: t.nav.analytics, hint: 'Page', icon: BarChart3, run: () => onNavigate('analytics') },
      { id: 'go-week', label: t.nav.week, hint: 'Page', icon: CalendarDays, run: () => onNavigate('week') },
      { id: 'go-exams', label: t.nav.exams, hint: 'Page', icon: FileCheck2, run: () => onNavigate('exams') },
      { id: 'go-courses', label: t.nav.courses, hint: 'Page', icon: GraduationCap, run: () => onNavigate('courses') },
      { id: 'go-health', label: t.nav.health, hint: 'Page', icon: Dumbbell, run: () => onNavigate('health') },
      { id: 'go-quran', label: t.nav.quran, hint: 'Page', icon: BookOpen, run: () => onNavigate('quran') },
      { id: 'go-football', label: t.nav.football, hint: 'Page', icon: Trophy, run: () => onNavigate('football') },
      { id: 'go-notes', label: t.nav.notes, hint: 'Page', icon: StickyNote, run: () => onNavigate('notes') },
      { id: 'go-settings', label: t.nav.settings, hint: 'Page', icon: Settings, run: () => onNavigate('settings') },
      { id: 'act-focus', label: isAr ? 'فتح مؤقت التركيز (بومودورو)' : 'Start Pomodoro Focus Timer', hint: 'Focus', icon: Timer, run: onOpenFocusMode },
      { id: 'act-alerts', label: isAr ? 'فتح مركز التنبيهات' : 'Open Smart Notification Center', hint: 'Alerts', icon: Bell, run: onOpenNotifications },
      { id: 'act-water', label: isAr ? `تسجيل كوب ماء (+${vault.settings.waterCupMl}مل)` : `Log water (+${vault.settings.waterCupMl}ml)`, hint: 'Quick log', icon: Droplets, run: onAddWater },
      { id: 'act-theme', label: isAr ? 'تبديل الليلي / النهاري' : 'Toggle Dark / Light theme', hint: 'Action', icon: Moon, run: onToggleTheme },
      { id: 'act-lang', label: isAr ? 'Switch to English (LTR)' : 'التحويل إلى العربية (RTL)', hint: 'Action', icon: Languages, run: onToggleLanguage },
      { id: 'act-custom', label: isAr ? 'تخصيص الأقسام والألوان' : 'Customize Modules & Theme', hint: 'Action', icon: SlidersHorizontal, run: onOpenCustomize },
      { id: 'act-mobile', label: isAr ? 'نسخة الموبايل والربط' : 'Open Mobile App & Sync Guide', hint: 'Action', icon: Smartphone, run: onOpenMobile },
    ],
    [t, isAr, vault.settings.waterCupMl, onNavigate, onAddWater, onToggleTheme, onToggleLanguage, onOpenCustomize, onOpenMobile]
  );

  const filtered = actions.filter((a) =>
    a.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/38 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="glass-card-strong w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[var(--glass-border)]">
              <Search className="w-4 h-4 opacity-60 shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? 'ابحث عن قسم أو إجراء سريع...' : 'Ask, jump to a page, or log something...'}
                className="flex-1 bg-transparent outline-none text-sm font-medium"
              />
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] opacity-70">ESC</span>
            </div>
            <div className="max-h-[320px] scroll-area p-2 space-y-0.5">
              {filtered.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.id}
                    onClick={() => { a.run(); onClose(); }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-[var(--accent-soft)] text-start transition group"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold">
                      <Icon className="w-4 h-4 opacity-70 group-hover:text-[var(--accent)]" />
                      {a.label}
                    </span>
                    <span className="text-[10px] font-semibold opacity-50">{a.hint}</span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <div className="p-6 text-center text-xs opacity-60">No matching actions.</div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
