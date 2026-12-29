import React from 'react';
import {
  CalendarDays,
  Dumbbell,
  BookOpen,
  GraduationCap,
  Trophy,
  StickyNote,
  Settings,
  Sun,
  Moon,
  Lock,
  Languages,
  Sparkles,
  Home,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { Language, NavTab, ThemeMode } from '@shared/types';
import { getT } from '@shared/i18n';

interface TopNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  language: Language;
  onToggleLanguage: () => void;
  onOpenQuickNote: () => void;
  onLock: () => void;
  seasonBadge: string;
}

const TABS: { id: NavTab; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', icon: Home },
  { id: 'week', icon: CalendarDays },
  { id: 'health', icon: Dumbbell },
  { id: 'courses', icon: GraduationCap },
  { id: 'quran', icon: BookOpen },
  { id: 'football', icon: Trophy },
  { id: 'notes', icon: StickyNote },
  { id: 'settings', icon: Settings },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelect,
  themeMode,
  onToggleTheme,
  language,
  onToggleLanguage,
  onOpenQuickNote,
  onLock,
  seasonBadge,
}) => {
  const t = getT(language);

  return (
    <header className="relative z-20 px-4 pt-3.5 pb-2 flex items-center justify-between gap-3 flex-wrap">
      {/* Brand mark */}
      <div className="flex items-center gap-2.5 glass-pill rounded-full ps-2 pe-3.5 py-1.5">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center shadow-sm"
          style={{
            background: 'linear-gradient(135deg, #3b82f6 0%, #f59e0b 100%)',
          }}
        >
          <Sun className="w-4 h-4 text-white" strokeWidth={2.4} />
        </div>
        <div className="leading-none">
          <div className="text-sm font-bold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            {t.appName}
          </div>
          <div className="text-[10px] font-medium flex items-center gap-1 mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            <Sparkles className="w-2.5 h-2.5" style={{ color: 'var(--accent)' }} />
            <span>{seasonBadge}</span>
          </div>
        </div>
      </div>

      {/* Center pill nav (Reels 1 & 3 aesthetic) */}
      <nav
        className="glass-pill rounded-full p-1 flex items-center gap-0.5 overflow-x-auto max-w-full"
        aria-label="Primary navigation"
      >
        {TABS.map(({ id, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onSelect(id)}
              className={`relative px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                active ? 'text-white' : 'hover:bg-[var(--surface-subtle)]'
              }`}
              style={{ color: active ? '#fff' : 'var(--ink-secondary)' }}
            >
              {active && (
                <motion.span
                  layoutId="topNavActivePill"
                  className="absolute inset-0 rounded-full shadow-sm"
                  style={{ background: 'var(--accent)' }}
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <Icon className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden sm:inline">{t.nav[id]}</span>
            </button>
          );
        })}
      </nav>

      {/* Right quick controls: Pop-up Note, EN/AR, Light/Dark, Lock */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onOpenQuickNote}
          className="glass-pill h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold hover:scale-[1.02] active:scale-95 transition"
          title="Ctrl+Alt+N"
        >
          <StickyNote className="w-3.5 h-3.5 text-amber-500" />
          <span className="hidden xl:inline">{t.common.quickNote}</span>
        </button>

        <button
          onClick={onToggleLanguage}
          className="glass-pill h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-bold hover:scale-[1.02] active:scale-95 transition"
          title={language === 'en' ? 'Switch to Arabic (RTL)' : 'Switch to English (LTR)'}
        >
          <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>{language === 'en' ? 'AR' : 'EN'}</span>
        </button>

        <button
          onClick={onToggleTheme}
          className="glass-pill h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold hover:scale-[1.02] active:scale-95 transition"
          title={themeMode === 'light' ? t.common.darkMode : t.common.lightMode}
        >
          {themeMode === 'light' ? (
            <Moon className="w-3.5 h-3.5 text-indigo-500" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="hidden lg:inline">
            {themeMode === 'light' ? t.common.darkMode : t.common.lightMode}
          </span>
        </button>

        <button
          onClick={onLock}
          className="glass-pill h-9 w-9 rounded-full flex items-center justify-center hover:scale-[1.04] active:scale-95 transition"
          title={t.common.lock}
          aria-label={t.common.lock}
        >
          <Lock className="w-3.5 h-3.5" style={{ color: 'var(--ink-secondary)' }} />
        </button>
      </div>
    </header>
  );
};
