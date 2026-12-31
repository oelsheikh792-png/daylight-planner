import React, { useState } from 'react';
import {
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
  Sun,
  Moon,
  Lock,
  Languages,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Search,
  SlidersHorizontal,
  Smartphone,
  Users,
  Bell,
  Timer,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { EnabledModules, Language, NavTab, ThemeMode } from '@shared/types';
import { DEFAULT_MODULES } from '@shared/themes';
import { getT } from '@shared/i18n';

interface SidebarProps {
  profileName: string;
  city: string;
  activeTab: NavTab;
  modules?: EnabledModules;
  onSelect: (tab: NavTab) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  language: Language;
  onToggleLanguage: () => void;
  onOpenQuickNote: () => void;
  onOpenCommand: () => void;
  onOpenCustomize: () => void;
  onOpenMobile: () => void;
  onOpenProfiles: () => void;
  onOpenNotifications: () => void;
  onOpenFocusMode: () => void;
  onLock: () => void;
  seasonBadge: string;
  upcomingExamsCount: number;
  hifzDueCount: number;
  unreadNotifications: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  profileName,
  city,
  activeTab,
  modules: modulesProp,
  onSelect,
  themeMode,
  onToggleTheme,
  language,
  onToggleLanguage,
  onOpenQuickNote,
  onOpenCommand,
  onOpenCustomize,
  onOpenMobile,
  onOpenProfiles,
  onOpenNotifications,
  onOpenFocusMode,
  onLock,
  seasonBadge,
  upcomingExamsCount,
  hifzDueCount,
  unreadNotifications,
}) => {
  const t = getT(language);
  const isAr = language === 'ar';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const m: EnabledModules = { ...DEFAULT_MODULES, ...(modulesProp ?? {}) };

  const cleanName = profileName.trim();
  const displayProfileLabel = cleanName || (isAr ? 'ملف محلي' : 'Local profile');
  const initials = cleanName
    ? cleanName
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() ?? '')
        .join('') || 'D'
    : 'D';

  const groups: {
    groupKey: 'daily' | 'study' | 'wellness' | 'workspace';
    items: { id: NavTab; icon: React.ComponentType<{ className?: string }>; badge?: number }[];
  }[] = (
    [
      {
        groupKey: 'daily' as const,
        items: [
          { id: 'today' as NavTab, icon: Home },
          ...(m.analytics !== false ? [{ id: 'analytics' as NavTab, icon: BarChart3 }] : []),
          ...(m.week ? [{ id: 'week' as NavTab, icon: CalendarDays }] : []),
        ],
      },
      {
        groupKey: 'study' as const,
        items: [
          ...(m.exams
            ? [{ id: 'exams' as NavTab, icon: FileCheck2, badge: upcomingExamsCount > 0 ? upcomingExamsCount : undefined }]
            : []),
          ...(m.courses ? [{ id: 'courses' as NavTab, icon: GraduationCap }] : []),
        ],
      },
      {
        groupKey: 'wellness' as const,
        items: [
          ...(m.gym || m.hydrationSleep || m.supplements ? [{ id: 'health' as NavTab, icon: Dumbbell }] : []),
          ...(m.quran
            ? [{ id: 'quran' as NavTab, icon: BookOpen, badge: hifzDueCount > 0 ? hifzDueCount : undefined }]
            : []),
          ...(m.football ? [{ id: 'football' as NavTab, icon: Trophy }] : []),
        ],
      },
      {
        groupKey: 'workspace' as const,
        items: [
          ...(m.notes ? [{ id: 'notes' as NavTab, icon: StickyNote }] : []),
          { id: 'settings' as NavTab, icon: Settings },
        ],
      },
    ]
  ).filter((g) => g.items.length > 0);

  const handleNav = (id: NavTab) => {
    onSelect(id);
    setMobileOpen(false);
  };

  // Disciplined dark-first studio sidebar (deep charcoal/emerald tint + crisp active pill)
  const sidebarSurfaceStyle: React.CSSProperties = {
    background: 'var(--sidebar-tint)',
    backdropFilter: 'blur(20px) saturate(135%)',
    WebkitBackdropFilter: 'blur(20px) saturate(135%)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    boxShadow: '0 18px 44px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  };

  const sidebarContent = (isMobileDrawer = false) => {
    const slim = collapsed && !isMobileDrawer;
    return (
      <div className="h-full flex flex-col justify-between p-3 gap-2.5 select-none text-white">
        {/* Top Personal Identity */}
        <div className="space-y-2.5">
          <div className={`flex items-center ${slim ? 'justify-center' : 'justify-between'} gap-2`}>
            <button
              type="button"
              onClick={() => {
                onOpenProfiles();
                setMobileOpen(false);
              }}
              className={`flex items-center gap-2.5 min-w-0 text-start rounded-xl p-1 -m-1 hover:bg-white/8 transition cursor-pointer ${slim ? 'justify-center' : 'flex-1'}`}
              title={isAr ? 'الملفات الشخصية والنسخ الاحتياطي' : 'Switch profile & backups'}
            >
              <motion.div
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shadow-sm shrink-0 border"
                style={{
                  background: 'var(--accent-soft)',
                  borderColor: 'color-mix(in srgb, var(--accent) 34%, transparent)',
                  color: 'var(--accent)',
                }}
              >
                {initials}
              </motion.div>
              {!slim && (
                <div className="min-w-0 leading-tight flex-1">
                  <div className="text-[13px] font-bold truncate text-white tracking-tight">{t.appName}</div>
                  <div className="text-[11px] font-medium truncate mt-0.5 flex items-center gap-1 text-white/70">
                    <Users className="w-2.5 h-2.5 shrink-0 text-emerald-400" />
                    <span className="truncate">{displayProfileLabel}</span>
                  </div>
                </div>
              )}
            </button>

            {isMobileDrawer ? (
              <button
                onClick={() => setMobileOpen(false)}
                className="w-7 h-7 rounded-xl flex items-center justify-center hover:bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              !slim && (
                <button
                  onClick={() => setCollapsed(true)}
                  className="w-7 h-7 rounded-xl flex items-center justify-center hover:bg-white/15 text-white/75 hover:text-white transition shrink-0"
                  title={isAr ? 'تصغير القائمة' : 'Collapse sidebar'}
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              )
            )}
          </div>

          {slim && !isMobileDrawer ? (
            <button
              onClick={() => setCollapsed(false)}
              className="w-full h-7 rounded-xl flex items-center justify-center hover:bg-white/15 text-white/80 transition"
              title={isAr ? 'توسيع القائمة' : 'Expand sidebar'}
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            /* Command Search Trigger (⌘K) like Dashboard V63 */
            <button
              onClick={() => { onOpenCommand(); setMobileOpen(false); }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/12 hover:bg-white/18 border border-white/12 text-xs text-white/80 transition"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? 'بحث أو إجراء سريع...' : 'Ask or search...'}</span>
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/15 shrink-0">⌘K</span>
            </button>
          )}
        </div>

        {/* Grouped Navigation Sections */}
        <nav className="flex-1 scroll-area space-y-3.5 pe-0.5" aria-label="Sidebar navigation">
          {groups.map((grp) => (
            <div key={grp.groupKey} className="space-y-1">
              {!slim && (
                <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-white/50">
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
                    className={`relative z-0 w-full flex items-center ${
                      slim ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2'
                    } rounded-xl text-[13px] font-medium transition-colors ${
                      active ? 'font-semibold' : 'text-white/72 hover:bg-white/8 hover:text-white'
                    }`}
                    style={active ? { color: 'var(--accent)' } : undefined}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobileDrawer ? 'sidebarMobileActive' : 'sidebarActivePill'}
                        className="absolute inset-0 rounded-xl shadow-sm"
                        style={{
                          background: 'var(--accent-soft)',
                          border: '1px solid color-mix(in srgb, var(--accent) 36%, transparent)',
                        }}
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <motion.span
                        animate={active ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                        transition={{ duration: 0.28 }}
                        className="inline-flex shrink-0"
                      >
                        <Icon className="w-4 h-4" />
                      </motion.span>
                      {!slim && <span className="truncate">{t.nav[id]}</span>}
                    </span>

                    {!slim && badge !== undefined && (
                      <span
                        className={`relative z-10 tabular text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          active ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/12 text-white/85'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                    {slim && badge !== undefined && (
                      <span className="absolute top-1.5 end-1.5 z-10 w-2 h-2 rounded-full bg-amber-300" />
                    )}
                  </motion.button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Dock: Alerts + Pomodoro + Customize + Mobile Sync + Quick Note + AR/EN/Dark/Lock */}
        <div className="pt-2 border-t border-white/15 space-y-1.5">
          <div className={`grid ${slim ? 'grid-cols-1 gap-1' : 'grid-cols-2 gap-1.5'}`}>
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => { onOpenNotifications(); setMobileOpen(false); }}
              className="relative rounded-xl py-2 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 bg-white/14 hover:bg-white/22 text-white transition cursor-pointer"
              title={isAr ? 'مركز التنبيهات' : 'Notification Center'}
            >
              <Bell className="w-3.5 h-3.5" strokeWidth={1.9} />
              {!slim && <span>{isAr ? 'التنبيهات' : 'Alerts'}</span>}
              {unreadNotifications > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold tabular">
                  {unreadNotifications}
                </span>
              )}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => { onOpenFocusMode(); setMobileOpen(false); }}
              className="rounded-xl py-2 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 bg-white/14 hover:bg-white/22 text-white transition cursor-pointer"
              title={isAr ? 'مؤقت التركيز (بومودورو)' : 'Pomodoro Focus Mode'}
            >
              <Timer className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.9} />
              {!slim && <span>{isAr ? 'بومودورو' : 'Focus'}</span>}
            </motion.button>
          </div>

          <div className={`grid ${slim ? 'grid-cols-1 gap-1' : 'grid-cols-2 gap-1.5'}`}>
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => { onOpenCustomize(); setMobileOpen(false); }}
              className="rounded-xl py-2 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 bg-white/14 hover:bg-white/22 text-white transition"
              title={isAr ? 'تخصيص الأقسام' : 'Customize modules'}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {!slim && <span>{isAr ? 'تخصيص' : 'Customize'}</span>}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => { onOpenMobile(); setMobileOpen(false); }}
              className="rounded-xl py-2 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 bg-white/14 hover:bg-white/22 text-white transition"
              title={isAr ? 'نسخة الموبايل والمزامنة' : 'Mobile & Sync'}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {!slim && <span>{isAr ? 'الموبايل' : 'Mobile'}</span>}
            </motion.button>
          </div>

          {m.notes && (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => { onOpenQuickNote(); setMobileOpen(false); }}
              className="w-full rounded-xl py-2 px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 bg-amber-300/22 hover:bg-amber-300/32 text-amber-100 transition"
              title="Ctrl+Alt+N"
            >
              <StickyNote className="w-3.5 h-3.5" />
              {!slim && <span>{t.common.quickNote}</span>}
            </motion.button>
          )}

          <div className={`grid ${slim ? 'grid-cols-1 gap-1' : 'grid-cols-3 gap-1.5'}`}>
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleLanguage}
              className="h-8 rounded-xl bg-white/12 hover:bg-white/22 text-xs font-bold flex items-center justify-center gap-1 text-white transition"
              title={language === 'en' ? 'Arabic (RTL)' : 'English (LTR)'}
            >
              <Languages className="w-3.5 h-3.5" />
              {!slim && <span>{language === 'en' ? 'AR' : 'EN'}</span>}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleTheme}
              className="h-8 rounded-xl bg-white/12 hover:bg-white/22 flex items-center justify-center text-white transition"
              title={themeMode === 'light' ? t.common.darkMode : t.common.lightMode}
            >
              {themeMode === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onLock}
              className="h-8 rounded-xl bg-white/12 hover:bg-white/22 flex items-center justify-center text-white transition"
              title={t.common.lock}
            >
              <Lock className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Tinted Frosted Sidebar (auto-collapses to drawer below lg for spacious tablet view) */}
      <aside
        style={sidebarSurfaceStyle}
        className={`hidden lg:block relative z-20 h-[calc(100vh-24px)] my-3 ms-3 shrink-0 rounded-2xl transition-[width] duration-300 ease-out ${
          collapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Tablet & Mobile Compact Header Trigger */}
      <div className="lg:hidden relative z-20 flex items-center justify-between px-3 pt-3 pb-1">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label={isAr ? 'فتح القائمة' : 'Open navigation menu'}
            className="glass-pill h-10 px-3 rounded-full flex items-center gap-2 text-xs font-bold cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            <span className="truncate max-w-[140px]">{cleanName || t.appName}</span>
          </button>
          <button
            onClick={onOpenProfiles}
            aria-label={isAr ? 'الملفات الشخصية والنسخ الاحتياطي' : 'Profiles and backups'}
            className="glass-pill h-10 w-10 rounded-full flex items-center justify-center cursor-pointer"
            title={isAr ? 'تبديل الملف أو النسخ الاحتياطي' : 'Switch profile & backups'}
          >
            <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenNotifications}
            aria-label={isAr ? 'مركز التنبيهات' : 'Notification Center'}
            className="relative glass-pill h-10 w-10 rounded-full flex items-center justify-center cursor-pointer"
            title={isAr ? 'مركز التنبيهات' : 'Notifications'}
          >
            <Bell className="w-4 h-4" strokeWidth={1.9} />
            {unreadNotifications > 0 && (
              <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center justify-center tabular">
                {unreadNotifications}
              </span>
            )}
          </button>
          <button
            onClick={onOpenCustomize}
            aria-label={isAr ? 'تخصيص الأقسام' : 'Customize modules'}
            className="glass-pill h-10 w-10 rounded-full flex items-center justify-center cursor-pointer"
            title="Customize"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.9} />
          </button>
          <button
            onClick={onToggleLanguage}
            aria-label={language === 'en' ? 'Switch to Arabic' : 'Switch to English'}
            className="glass-pill h-10 px-3 rounded-full text-xs font-bold cursor-pointer"
          >
            {language === 'en' ? 'AR' : 'EN'}
          </button>
          <button
            onClick={onToggleTheme}
            aria-label={themeMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="glass-pill h-10 w-10 rounded-full flex items-center justify-center cursor-pointer"
          >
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
            className="lg:hidden fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              style={sidebarSurfaceStyle}
              initial={{ x: isAr ? 280 : -280 }}
              animate={{ x: 0 }}
              exit={{ x: isAr ? 280 : -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="w-[268px] h-full"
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
