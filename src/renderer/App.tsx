import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { BellRing, X } from 'lucide-react';
import type {
  AppNotificationItem,
  AuthStatus,
  FootballResponse,
  Language,
  NavTab,
  PrayerTimesData,
  ThemeMode,
  VaultData,
  WeatherData,
} from '@shared/types';
import { ACCENT_PALETTES, DEFAULT_MODULES, SEASON_THEMES, resolveSeason } from '@shared/themes';
import { todayKey } from '@shared/defaults';
import { getWallpaperUrl } from './utils/wallpapers';
import {
  dispatchPwaNotification,
  evaluateDueNotifications,
  playNotificationSound,
} from './utils/notificationsEngine';
import { AmbientCanvas } from './components/AmbientCanvas';
import { Sidebar } from './components/Sidebar';
import { AuthScreen } from './components/AuthScreen';
import { CloudAuthScreen } from './components/CloudAuthScreen';
import { WelcomeOnboarding } from './components/WelcomeOnboarding';
import { ProfileManagerModal } from './components/ProfileManagerModal';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { FocusModeModal } from './components/FocusModeModal';
import {
  enterGuestMode,
  exitDemoWorkspace,
  resetDemoWorkspace,
  signInCloud,
  signUpCloud,
} from './webAdapter';
import { CommandPalette } from './components/CommandPalette';
import { CustomizeModal } from './components/CustomizeModal';
import { MobileBottomBar } from './components/MobileBottomBar';
import { MobileQRModal } from './components/MobileQRModal';
import { TodayView } from './views/TodayView';
import { AnalyticsView } from './views/AnalyticsView';
import { WeekCalendarView } from './views/WeekCalendarView';
import { ExamsView } from './views/ExamsView';
import { HealthView } from './views/HealthView';
import { CoursesExamsView } from './views/CoursesExamsView';
import { QuranHifzView } from './views/QuranHifzView';
import { FootballView } from './views/FootballView';
import { NotesView } from './views/NotesView';
import { SettingsVaultView } from './views/SettingsVaultView';

export const App: React.FC = () => {
  const isCloudMode =
    typeof window !== 'undefined' && window.location.protocol.startsWith('http');

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [vault, setVault] = useState<VaultData | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [preAuthTheme, setPreAuthTheme] = useState<ThemeMode>('dark');
  const [preAuthLang, setPreAuthLang] = useState<Language>('en');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<AppNotificationItem | null>(null);
  const [showOptionalCloudAuth, setShowOptionalCloudAuth] = useState(false);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [prayers, setPrayers] = useState<PrayerTimesData | null>(null);
  const [football, setFootball] = useState<FootballResponse | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestVaultRef = useRef<VaultData | null>(null);

  const themeMode: ThemeMode = vault?.settings.themeMode ?? preAuthTheme;
  const language: Language = vault?.settings.language ?? preAuthLang;
  const isDark = themeMode === 'dark';

  // Apply root dark class, dir (RTL/LTR), lang, and accent CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    root.lang = language;
    const accentKey = vault?.settings.accentColor ?? 'emerald';
    const pal = ACCENT_PALETTES[accentKey] ?? ACCENT_PALETTES.emerald;
    root.style.setProperty('--accent', isDark ? pal.dark : pal.light);
    root.style.setProperty('--accent-soft', pal.soft);
    root.style.setProperty('--sidebar-tint', pal.sidebarTint);
  }, [isDark, language, vault?.settings.accentColor]);

  // Initial auth bootstrap & IPC subscriptions
  useEffect(() => {
    window.daylight.auth.status().then(async (status) => {
      setAuthStatus(status);
      if (status.unlocked) {
        const v = await window.daylight.vault.get();
        setVault(v);
        latestVaultRef.current = v;
      }
    });

    const unsubUpdate = window.daylight.vault.onUpdated((updated) => {
      setVault(updated);
      latestVaultRef.current = updated;
    });
    const unsubLocked = window.daylight.vault.onLocked((status) => {
      setAuthStatus(status);
      setVault(null);
      latestVaultRef.current = null;
    });

    // Quick keyboard shortcuts: Ctrl+L lock, Ctrl+K command palette
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        window.daylight.auth.lock();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      unsubUpdate();
      unsubLocked();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Immediate-safe vault persistence with beforeunload/pagehide flush (zero data loss on instant refresh)
  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      if (latestVaultRef.current) {
        window.daylight.vault.save(latestVaultRef.current).catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    window.addEventListener('beforeunload', flushPendingSave);
    window.addEventListener('pagehide', flushPendingSave);
    return () => {
      window.removeEventListener('beforeunload', flushPendingSave);
      window.removeEventListener('pagehide', flushPendingSave);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  const persistVault = useCallback((next: VaultData) => {
    latestVaultRef.current = next;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      window.daylight.vault.save(next).catch(() => {});
    }, 60);
  }, []);

  const updateVault = useCallback(
    (updater: (prev: VaultData) => VaultData) => {
      setVault((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        persistVault(next);
        return next;
      });
    },
    [persistVault]
  );

  // Fetch live Weather, Prayer Times & Football Fixtures in background
  const refreshLiveData = useCallback(async (v: VaultData, force = false) => {
    const today = todayKey();
    const { latitude, longitude, prayerMethod } = v.profile;
    const { enabledLeagues, favoriteTeams } = v.settings.football;

    const [wRes, pRes, fRes] = await Promise.allSettled([
      window.daylight.services.weather(latitude, longitude, force),
      window.daylight.services.prayers(today, latitude, longitude, prayerMethod, force),
      window.daylight.services.football(today, enabledLeagues, favoriteTeams, force),
    ]);

    if (wRes.status === 'fulfilled' && wRes.value) setWeather(wRes.value);
    if (pRes.status === 'fulfilled') setPrayers(pRes.value);
    if (fRes.status === 'fulfilled') setFootball(fRes.value);
  }, []);

  useEffect(() => {
    if (!vault) return;
    refreshLiveData(vault, false);
    const interval = setInterval(() => {
      if (latestVaultRef.current) refreshLiveData(latestVaultRef.current, false);
    }, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, [
    Boolean(vault),
    vault?.profile.latitude,
    vault?.profile.longitude,
    vault?.profile.prayerMethod,
  ]);

  // Unified Smart Notification Scheduler (runs every 30s without duplicate alerts)
  useEffect(() => {
    if (!vault) return;
    const checkDue = () => {
      const current = latestVaultRef.current;
      if (!current) return;
      const due = evaluateDueNotifications(current, prayers, football, new Date());
      if (due.length === 0) return;

      updateVault((prev) => {
        const existingKeys = new Set(
          (prev.notificationHistory ?? []).map((n) => n.dedupeKey)
        );
        const fresh = due.filter((d) => !existingKeys.has(d.dedupeKey));
        if (fresh.length === 0) return prev;
        return {
          ...prev,
          notificationHistory: [
            ...fresh,
            ...(prev.notificationHistory ?? []),
          ].slice(0, 150),
        };
      });

      const top = due[0];
      setLiveToast(top);
      playNotificationSound(current.settings.notifications.soundPreset ?? 'gentle');
      if (current.settings.notifications.browserPushEnabled) {
        for (const item of due.slice(0, 3)) {
          dispatchPwaNotification(item.title, item.body, item.dedupeKey);
        }
      }
    };

    const timer = setInterval(checkDue, 30_000);
    return () => clearInterval(timer);
  }, [Boolean(vault), prayers, football, updateVault]);

  const unreadNotifications = useMemo(() => {
    if (!vault?.notificationHistory) return 0;
    const now = Date.now();
    return vault.notificationHistory.filter(
      (n) => !n.dismissed && !n.read && (!n.snoozedUntil || n.snoozedUntil <= now)
    ).length;
  }, [vault?.notificationHistory]);

  const resolvedSeasonInfo = useMemo(
    () =>
      resolveSeason(
        vault?.settings.wallpaperPreset ?? 'auto',
        new Date(),
        prayers?.hijri,
        vault?.settings.customOccasions,
        vault?.settings.hijriOffsetDays ?? 0
      ),
    [
      vault?.settings.wallpaperPreset,
      prayers?.hijri,
      vault?.settings.customOccasions,
      vault?.settings.hijriOffsetDays,
    ]
  );
  const season = resolvedSeasonInfo.season;
  const seasonMeta = SEASON_THEMES[season];
  const seasonBadge =
    language === 'ar'
      ? resolvedSeasonInfo.customGreetingAr ?? seasonMeta.badgeAr
      : resolvedSeasonInfo.customGreetingEn ?? seasonMeta.badgeEn;
  const wallpaperUrl = getWallpaperUrl(season, isDark);

  const toggleTheme = () => {
    if (!vault) {
      setPreAuthTheme((m) => (m === 'light' ? 'dark' : 'light'));
    } else {
      updateVault((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          themeMode: prev.settings.themeMode === 'light' ? 'dark' : 'light',
        },
      }));
    }
  };

  const toggleLanguage = () => {
    if (!vault) {
      setPreAuthLang((l) => (l === 'en' ? 'ar' : 'en'));
    } else {
      updateVault((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          language: prev.settings.language === 'en' ? 'ar' : 'en',
        },
      }));
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-screen w-screen overflow-hidden flex flex-col">
        {/* Dynamic Seasonal / Occasion / Day-Night Wallpaper */}
        <div
          className="fixed inset-0 z-0 bg-cover bg-center transition-all duration-700"
          style={{ backgroundImage: `url(${wallpaperUrl})` }}
          aria-hidden="true"
        />
        <div
          className="fixed inset-0 z-0 transition-colors duration-500"
          style={{
            background: isDark ? seasonMeta.tintDark : seasonMeta.tintLight,
          }}
          aria-hidden="true"
        />

        {/* Ambient GPU-light Particle Animation Layer */}
        <AmbientCanvas
          season={season}
          isDark={isDark}
          animationLevel={vault?.settings.animationLevel ?? 'full'}
          weatherCode={weather?.weatherCode}
        />

        {!authStatus ? (
          <div className="relative z-20 flex-1 flex items-center justify-center text-sm font-medium">
            Loading Daylight Planner...
          </div>
        ) : !authStatus.unlocked || !vault ? (
          isCloudMode ? (
            showOptionalCloudAuth ? (
              <CloudAuthScreen
                language={language}
                themeMode={themeMode}
                onToggleLanguage={toggleLanguage}
                onToggleTheme={toggleTheme}
                onBackToLocal={() => setShowOptionalCloudAuth(false)}
                onSignIn={async (email, password) => {
                  const v = await signInCloud(email, password);
                  const status = await window.daylight.auth.status();
                  setAuthStatus(status);
                  setVault(v);
                  latestVaultRef.current = v;
                  setShowOptionalCloudAuth(false);
                }}
                onSignUp={async (payload) => {
                  const res = await signUpCloud(payload);
                  if (!res.needsEmailConfirm && res.vault) {
                    const status = await window.daylight.auth.status();
                    setAuthStatus(status);
                    setVault(res.vault);
                    latestVaultRef.current = res.vault;
                    setShowOptionalCloudAuth(false);
                  }
                  return { needsEmailConfirm: res.needsEmailConfirm };
                }}
                onContinueGuest={async () => {
                  const v = await enterGuestMode();
                  const status = await window.daylight.auth.status();
                  setAuthStatus(status);
                  setVault(v);
                  latestVaultRef.current = v;
                  setShowOptionalCloudAuth(false);
                }}
              />
            ) : (
              <WelcomeOnboarding
                language={language}
                themeMode={themeMode}
                onToggleLanguage={toggleLanguage}
                onToggleTheme={toggleTheme}
                onStartVault={async (loadedVault) => {
                  const status = await window.daylight.auth.status();
                  setAuthStatus(status);
                  setVault(loadedVault);
                  latestVaultRef.current = loadedVault;
                }}
                onOpenCloudSync={() => setShowOptionalCloudAuth(true)}
              />
            )
          ) : (
            <AuthScreen
              status={authStatus}
              language={language}
              themeMode={themeMode}
              onToggleLanguage={toggleLanguage}
              onToggleTheme={toggleTheme}
              onAuthenticated={(status, loadedVault) => {
                setAuthStatus(status);
                setVault(loadedVault);
                latestVaultRef.current = loadedVault;
              }}
            />
          )
        ) : (
          <div className="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            <Sidebar
              profileName={vault.profile.name}
              city={vault.profile.city}
              activeTab={activeTab}
              modules={vault.settings.modules}
              onSelect={setActiveTab}
              themeMode={themeMode}
              onToggleTheme={toggleTheme}
              language={language}
              onToggleLanguage={toggleLanguage}
              seasonBadge={seasonBadge}
              upcomingExamsCount={
                vault.exams.filter((e) => !e.completed && e.date >= todayKey())
                  .length
              }
              hifzDueCount={
                vault.quran.hifzItems.filter((h) => h.dueDate <= todayKey())
                  .length
              }
              unreadNotifications={unreadNotifications}
              onOpenQuickNote={() => window.daylight.app.openQuickNote()}
              onOpenCommand={() => setCmdOpen(true)}
              onOpenCustomize={() => setCustomOpen(true)}
              onOpenMobile={() => setMobileOpen(true)}
              onOpenProfiles={() => setProfilesOpen(true)}
              onOpenNotifications={() => setNotifOpen(true)}
              onOpenFocusMode={() => setFocusOpen(true)}
              onLock={() => window.daylight.auth.lock()}
            />

            {/* Main scrollable content area with full safe-area clearance above MobileBottomBar */}
            <main className="relative z-10 flex-1 scroll-area min-w-0 pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] lg:pb-6">
              <AnimatePresence mode="wait">
                {activeTab === 'today' && (
                  <TodayView
                    key="today"
                    vault={vault}
                    onUpdate={updateVault}
                    weather={weather}
                    prayers={prayers}
                    football={football}
                    season={season}
                    unreadNotifications={unreadNotifications}
                    onRefreshLive={() => refreshLiveData(vault, true)}
                    onNavigate={setActiveTab}
                    onOpenQuickNote={() => window.daylight.app.openQuickNote()}
                    onOpenCustomize={() => setCustomOpen(true)}
                    onOpenProfiles={() => setProfilesOpen(true)}
                    onOpenNotifications={() => setNotifOpen(true)}
                    onOpenFocusMode={() => setFocusOpen(true)}
                    onExitDemo={async () => {
                      exitDemoWorkspace();
                      const locked = await window.daylight.auth.lock();
                      setAuthStatus(locked);
                      setVault(null);
                      latestVaultRef.current = null;
                    }}
                    onResetDemo={() => {
                      const fresh = resetDemoWorkspace();
                      setVault(fresh);
                      latestVaultRef.current = fresh;
                    }}
                  />
                )}
                {activeTab === 'analytics' && (
                  <AnalyticsView
                    key="analytics"
                    vault={vault}
                    prayers={prayers}
                    onNavigate={setActiveTab}
                  />
                )}
                {activeTab === 'week' && (
                  <WeekCalendarView
                    key="week"
                    vault={vault}
                    onUpdate={updateVault}
                  />
                )}
                {activeTab === 'exams' && (
                  <ExamsView key="exams" vault={vault} onUpdate={updateVault} />
                )}
                {activeTab === 'health' && (
                  <HealthView key="health" vault={vault} onUpdate={updateVault} />
                )}
                {activeTab === 'courses' && (
                  <CoursesExamsView
                    key="courses"
                    vault={vault}
                    onUpdate={updateVault}
                  />
                )}
                {activeTab === 'quran' && (
                  <QuranHifzView
                    key="quran"
                    vault={vault}
                    onUpdate={updateVault}
                  />
                )}
                {activeTab === 'football' && (
                  <FootballView
                    key="football"
                    vault={vault}
                    onUpdate={updateVault}
                    initialData={football}
                  />
                )}
                {activeTab === 'notes' && (
                  <NotesView key="notes" vault={vault} onUpdate={updateVault} />
                )}
                {activeTab === 'settings' && (
                  <SettingsVaultView
                    key="settings"
                    vault={vault}
                    authStatus={authStatus}
                    onUpdate={updateVault}
                    onReplaceVault={(next) => {
                      setVault(next);
                      latestVaultRef.current = next;
                    }}
                    onAuthStatusChange={setAuthStatus}
                    onOpenProfiles={() => setProfilesOpen(true)}
                  />
                )}
              </AnimatePresence>
            </main>

            {/* Non-intrusive Live Notification Toast */}
            <AnimatePresence>
              {liveToast && (
                <motion.div
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  className="fixed top-4 end-4 z-50 max-w-sm glass-card-strong p-3.5 border border-emerald-500/40 shadow-2xl flex items-start gap-3"
                >
                  <BellRing className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 text-xs space-y-1">
                    <div className="font-bold truncate">{liveToast.title}</div>
                    <div
                      className="line-clamp-2 leading-relaxed"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {liveToast.body}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(true);
                          setLiveToast(null);
                        }}
                        className="font-semibold text-emerald-400 hover:underline cursor-pointer"
                      >
                        {language === 'ar' ? 'فتح التنبيهات' : 'Open Inbox'}
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLiveToast(null)}
                    aria-label="Dismiss notification toast"
                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <MobileBottomBar
              vault={vault}
              activeTab={activeTab}
              unreadNotifications={unreadNotifications}
              onSelect={setActiveTab}
              onQuickWater={() =>
                updateVault((prev) => ({
                  ...prev,
                  waterLogs: {
                    ...prev.waterLogs,
                    [todayKey()]:
                      (prev.waterLogs[todayKey()] ?? 0) +
                      prev.settings.waterCupMl,
                  },
                }))
              }
              onOpenNotifications={() => setNotifOpen(true)}
              onOpenFocusMode={() => setFocusOpen(true)}
            />

            <CommandPalette
              open={cmdOpen}
              onClose={() => setCmdOpen(false)}
              vault={vault}
              onNavigate={setActiveTab}
              onToggleTheme={toggleTheme}
              onToggleLanguage={toggleLanguage}
              onAddWater={() =>
                updateVault((prev) => ({
                  ...prev,
                  waterLogs: {
                    ...prev.waterLogs,
                    [todayKey()]:
                      (prev.waterLogs[todayKey()] ?? 0) +
                      prev.settings.waterCupMl,
                  },
                }))
              }
              onOpenCustomize={() => setCustomOpen(true)}
              onOpenMobile={() => setMobileOpen(true)}
              onOpenNotifications={() => setNotifOpen(true)}
              onOpenFocusMode={() => setFocusOpen(true)}
            />

            <NotificationCenterModal
              open={notifOpen}
              onClose={() => setNotifOpen(false)}
              vault={vault}
              onUpdate={updateVault}
              onNavigate={setActiveTab}
            />

            <FocusModeModal
              open={focusOpen}
              onClose={() => setFocusOpen(false)}
              vault={vault}
              onUpdate={updateVault}
            />

            <CustomizeModal
              open={customOpen}
              onClose={() => setCustomOpen(false)}
              vault={vault}
              onUpdate={updateVault}
            />

            <ProfileManagerModal
              open={profilesOpen}
              onClose={() => setProfilesOpen(false)}
              vault={vault}
              onReplaceVault={(next) => {
                setVault(next);
                latestVaultRef.current = next;
              }}
              onUpdateVault={updateVault}
              onSwitchToCloudAuth={async () => {
                await window.daylight.auth.lock();
                setShowOptionalCloudAuth(true);
              }}
              onSwitchToWelcome={async () => {
                await window.daylight.auth.lock();
                setShowOptionalCloudAuth(false);
              }}
            />

            <MobileQRModal
              open={mobileOpen}
              onClose={() => setMobileOpen(false)}
              vault={vault}
              onImportSyncJson={(raw) => {
                try {
                  const parsed = JSON.parse(raw) as VaultData;
                  if (parsed && parsed.profile && parsed.settings) {
                    const merged: VaultData = {
                      ...parsed,
                      settings: {
                        ...parsed.settings,
                        modules: {
                          ...DEFAULT_MODULES,
                          ...(parsed.settings.modules ?? {}),
                        },
                      },
                    };
                    setVault(merged);
                    persistVault(merged);
                  }
                } catch {
                  alert('Invalid sync JSON.');
                }
              }}
            />
          </div>
        )}
      </div>
    </MotionConfig>
  );
};
