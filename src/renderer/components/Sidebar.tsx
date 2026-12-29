import React, { useState } from 'react';
import {
  Home,
  CalendarDays,
  FileCheck2,
  GraduationCap,
  Dumbbell,
  BookOpen,
  Trophy,
  StickyNote,
  Settings,
  Sun,
  Moon,
  Lock,
  Languages,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Language, NavTab, ThemeMode } from '@shared/types';
import { getT } from '@shared/i18n';

interface SidebarProps {
  profileName: string;
  city: string;
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  language: Language;
  onToggleLanguage: () => void;
  onOpenQuickNote: () => void;
  onLock: () => void;
  seasonBadge: string;
  upcomingExamsCount: number;
  hifzDueCount: number;
}

interface NavGroup {
  groupKey: 'daily' | 'study' | 'wellness' | 'workspace';
  items: { id: NavTab; icon: React.ComponentType<{ className?: string }>; badge?: number }[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  profileName,
  city,
  activeTab,
  onSelect,
  themeMode,
  onToggleTheme,
  language,
  onToggleLanguage,
  onOpenQuickNote,
  onLock,
  seasonBadge,
  upcomingExamsCount,
  hifzDueCount,
}) => {
  const t = getT(language);
  const isAr = language === 'ar';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (profileName || 'Q')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('') || 'Q';

  const groups: NavGroup[] = [
    {
      groupKey: 'daily',
      items: [
        { id: 'today', icon: Home },
        { id: 'week', icon: CalendarDays },
      ],
    },
    {
      groupKey: 'study',
      items: [
        { id: 'exams', icon: FileCheck2, badge: upcomingExamsCount > 0 ? upcomingExamsCount : undefined },
        { id: 'courses', icon: GraduationCap },
      ],
    },
    {
      groupKey: 'wellness',
      items: [
        { id: 'health', icon: Dumbbell },
        { id: 'quran', icon: BookOpen, badge: hifzDueCount > 0 ? hifzDueCount : undefined },
        { id: 'football', icon: Trophy },
      ],
    },
    {
      groupKey: 'workspace',
      items: [
        { id: 'notes', icon: StickyNote },
        { id: 'settings', icon: Settings },
      ],
    },
  ];

  const handleNav = (id: NavTab) => {
    onSelect(id);
    setMobileOpen(false);
  };

  const sidebarContent = (isMobileDrawer = false) => {
    const slim = collapsed && !isMobileDrawer;
    return (
      <div className="h-full flex flex-col justify-between p-3 gap-3 select-none">
        {/* Top Personal Identity Header */}
        <div className="space-y-2.5">
          <div className={`flex items-center ${slim ? 'justify-center' : 'justify-between'} gap-2`}>
            <div className={`flex items-center gap-2.5 min-w-0 ${slim ? 'justify-center' : ''}`}>
              <motion.div
                whileHover={{ rotate: 10, scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                className="w-9 h-9 rounded-2xl flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, var(--accent) 0%, #f59e0b 100%)',
                }}
                onClick={() => handleNav('today')}
                title={profileName}
              >
                {initials}
              </motion.div>
              {!slim && (
                <div className="min-w-0 leading-tight">
                  <div className="text-sm font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                    {profileName}
                  </div>
                  <div className="text-[10px] font-medium truncate mt-0.5 flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                    <Sparkles className="w-2.5 h-2.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span className="truncate">{seasonBadge} · {city}</span>
                  </div>
                </div>
              )}
            </div>

            {isMobileDrawer ? (
              <button
                onClick={() => setMobileOpen(false)}
                className="w-7 h-7 rounded-xl flex items-center justify-center hover:bg-[var(--surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              !slim && (
                <button
                  onClick={() => setCollapsed(true)}
                  className="w-7 h-7 rounded-xl flex items-center justify-center hover:bg-[var(--surface-hover)] opacity-70 hover:opacity-100 transition shrink-0"
                  title={isAr ? 'تصغير القائمة' : 'Collapse sidebar'}
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              )
            )}
          </div>

          {slim && !isMobileDrawer && (
            <button
              onClick={() => setCollapsed(false)}
              className="w-full h-7 rounded-xl flex items-center justify-center hover:bg-[var(--surface-hover)] opacity-70 hover:opacity-100 transition"
              title={isAr ? 'توسيع القائمة' : 'Expand sidebar'}
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation Sections */}
        <nav className="flex-1 scroll-area space-y-4 pe-0.5" aria-label="Sidebar navigation">
          {groups.map((grp) => (
            <div key={grp.groupKey} className="space-y-1">
              {!slim && (
                <div
                  className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {t.navGroups[grp.groupKey]}
                </div>
              )}
              {grp.items.map(({ id, icon: Icon, badge }) => {
                const active = activeTab === id;
                return (
                  <motion.button
                    key={id}
                    onClick={() => handleNav(id)}
                    whileHover={{ x: slim ? 0 : isAr ? -3 : 3 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    title={slim ? t.nav[id] : undefined}
                    className={`relative w-full flex items-center ${
                      slim ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5'
                    } rounded-2xl text-[13px] font-semibold transition-colors ${
                      active ? 'text-white' : 'hover:bg-[var(--surface-subtle)]'
                    }`}
                    style={{ color: active ? '#ffffff' : 'var(--ink-secondary)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobileDrawer ? 'sidebarMobileActive' : 'sidebarActivePill'}
                        className="absolute inset-0 rounded-2xl shadow-md"
                        style={{
                          background: 'linear-gradient(135deg, var(--accent) 0%, color-mix(in srgb, var(--accent) 82%, #0ea5e9) 100%)',
                          boxShadow: '0 8px 22px var(--accent-soft)',
                        }}
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <motion.span
                        animate={active ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                        transition={{ duration: 0.3 }}
                        className="inline-flex shrink-0"
                      >
                        <Icon className="w-4 h-4" />
                      </motion.span>
                      {!slim && <span className="truncate">{t.nav[id]}</span>}
                    </span>

                    {!slim && badge !== undefined && (
                      <span
                        className={`relative z-10 tabular text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          active
                            ? 'bg-white/25 text-white'
                            : id === 'exams'
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                    {slim && badge !== undefined && (
                      <span className="absolute top-1.5 end-1.5 z-10 w-2 h-2 rounded-full bg-amber-500" />
                    )}
                  </motion.button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Dock: Quick Note + AR/EN + Light/Dark + Lock */}
        <div className="pt-2 border-t border-[var(--glass-border)] space-y-1.5">
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => { onOpenQuickNote(); setMobileOpen(false); }}
            className={`w-full rounded-xl py-2 px-2.5 text-xs font-semibold flex items-center ${
              slim ? 'justify-center' : 'justify-center gap-1.5'
            } bg-amber-500/16 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 transition`}
            title="Ctrl+Alt+N"
          >
            <StickyNote className="w-3.5 h-3.5" />
            {!slim && <span>{t.common.quickNote}</span>}
          </motion.button>

          <div className={`grid ${slim ? 'grid-cols-1 gap-1' : 'grid-cols-3 gap-1.5'}`}>
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleLanguage}
              className="h-9 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-bold flex items-center justify-center gap-1 transition"
              title={language === 'en' ? 'Arabic (RTL)' : 'English (LTR)'}
            >
              <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              {!slim && <span>{language === 'en' ? 'AR' : 'EN'}</span>}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleTheme}
              className="h-9 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold flex items-center justify-center gap-1 transition"
              title={themeMode === 'light' ? t.common.darkMode : t.common.lightMode}
            >
              {themeMode === 'light' ? (
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onLock}
              className="h-9 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition"
              title={t.common.lock}
            >
              <Lock className="w-3.5 h-3.5" style={{ color: 'var(--ink-secondary)' }} />
            </motion.button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Frosted Vertical Sidebar */}
      <aside
        className={`hidden md:block relative z-20 h-[calc(100vh-24px)] my-3 ms-3 shrink-0 glass-card transition-[width] duration-300 ease-out ${
          collapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Compact Header Trigger */}
      <div className="md:hidden relative z-20 flex items-center justify-between px-3 pt-3 pb-1">
        <button
          onClick={() => setMobileOpen(true)}
          className="glass-pill h-10 px-3 rounded-full flex items-center gap-2 text-xs font-bold"
        >
          <Menu className="w-4 h-4" />
          <span className="truncate max-w-[160px]">{profileName}</span>
        </button>
        <div className="flex items-center gap-1.5">
          <button onClick={onToggleLanguage} className="glass-pill h-9 px-3 rounded-full text-xs font-bold">
            {language === 'en' ? 'AR' : 'EN'}
          </button>
          <button onClick={onToggleTheme} className="glass-pill h-9 w-9 rounded-full flex items-center justify-center">
            {themeMode === 'light' ? <Moon className="w-4 h-4 text-indigo-500" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      </div>

      {/* Mobile Slide-In Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: isAr ? 280 : -280 }}
              animate={{ x: 0 }}
              exit={{ x: isAr ? 280 : -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="w-[264px] h-full glass-card-strong rounded-none"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
