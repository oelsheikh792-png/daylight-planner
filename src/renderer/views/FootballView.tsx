import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  Bell,
  BellRing,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Trophy,
  Tv,
  UserCheck,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { FootballMatch, FootballResponse, VaultData } from '@shared/types';
import { LEAGUE_CATALOG, PRIORITY_CLUBS } from '@shared/themes';
import { getT } from '@shared/i18n';
import { offsetDateKey, todayKey } from '@shared/defaults';

interface FootballViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
  initialData: FootballResponse | null;
}

function formatEgyptKickoff(iso: string, use12h: boolean): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: use12h,
    });
  } catch {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: use12h,
    });
  }
}

export const FootballView: React.FC<FootballViewProps> = ({
  vault,
  onUpdate,
  initialData,
}) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [dateKey, setDateKey] = useState(today);
  const [data, setData] = useState<FootballResponse | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [bigOnly, setBigOnly] = useState(false);
  const [leagueFilter, setLeagueFilter] = useState('all');
  const [clubFilter, setClubFilter] = useState<string>('');
  const [teamInput, setTeamInput] = useState('');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  const enabledLeagues = vault.settings.football.enabledLeagues;
  const favoriteTeams = vault.settings.football.favoriteTeams;
  const matchReminders = vault.settings.football.matchReminders ?? [];

  const fetchMatches = async (dk: string, force = false) => {
    setLoading(true);
    try {
      const res = await window.daylight.services.football(
        dk,
        vault.settings.football.enabledLeagues,
        vault.settings.football.favoriteTeams,
        force
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (dateKey === today && initialData) {
      setData(initialData);
      return;
    }
    fetchMatches(dateKey);
  }, [dateKey]);

  // Re-fetch when enabled leagues change
  useEffect(() => {
    fetchMatches(dateKey, false);
  }, [enabledLeagues.join(',')]);

  const toggleLeague = (slug: string) => {
    onUpdate((prev) => {
      const enabled = prev.settings.football.enabledLeagues;
      const next = enabled.includes(slug)
        ? enabled.filter((s) => s !== slug)
        : [...enabled, slug];
      return {
        ...prev,
        settings: {
          ...prev.settings,
          football: { ...prev.settings.football, enabledLeagues: next },
        },
      };
    });
  };

  const toggleFavoriteClub = (clubName: string) => {
    onUpdate((prev) => {
      const favs = prev.settings.football.favoriteTeams;
      const exists = favs.some(
        (f) => f.toLowerCase() === clubName.toLowerCase()
      );
      const next = exists
        ? favs.filter((f) => f.toLowerCase() !== clubName.toLowerCase())
        : [...favs, clubName];
      return {
        ...prev,
        settings: {
          ...prev.settings,
          football: { ...prev.settings.football, favoriteTeams: next },
        },
      };
    });
  };

  const addTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const name = teamInput.trim();
    if (!name) return;
    toggleFavoriteClub(name);
    setTeamInput('');
  };

  const toggleMatchReminder = (match: FootballMatch) => {
    onUpdate((prev) => {
      const cur = prev.settings.football.matchReminders ?? [];
      const exists = cur.includes(match.id);
      const next = exists
        ? cur.filter((id) => id !== match.id)
        : [...cur, match.id];
      return {
        ...prev,
        settings: {
          ...prev.settings,
          notifications: {
            ...prev.settings.notifications,
            matches: true,
          },
          football: {
            ...prev.settings.football,
            matchReminders: next,
          },
        },
      };
    });
  };

  const matches = (data?.matches ?? []).filter((m) => {
    if (bigOnly && !m.isBigMatch) return false;
    if (leagueFilter !== 'all' && m.leagueSlug !== leagueFilter) return false;
    if (clubFilter) {
      const q = clubFilter.toLowerCase();
      const hay = `${m.homeTeam} ${m.awayTeam}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const shiftDate = (delta: number) => {
    const d = new Date(`${dateKey}T00:00:00`);
    d.setDate(d.getDate() + delta);
    setDateKey(todayKey(d));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      {/* Header & Date Switcher */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold">
                {t.football.title}
              </h1>
              {data && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                  {data.source === 'espn' ? t.common.live : t.common.offline}
                </span>
              )}
            </div>
            <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--ink-muted)' }}>
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                {isAr
                  ? 'جميع المواعيد معروضة بتوقيت مصر المحلي (Africa/Cairo)'
                  : 'All kickoffs displayed in Egyptian local time (Africa/Cairo)'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Previous day"
            className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDateKey(offsetDateKey(-1))}
            className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
              dateKey === offsetDateKey(-1)
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-subtle)]'
            }`}
          >
            {t.common.yesterday}
          </button>
          <button
            type="button"
            onClick={() => setDateKey(today)}
            className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
              dateKey === today
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-subtle)]'
            }`}
          >
            {t.common.today}
          </button>
          <button
            type="button"
            onClick={() => setDateKey(offsetDateKey(1))}
            className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
              dateKey === offsetDateKey(1)
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-subtle)]'
            }`}
          >
            {t.common.tomorrow}
          </button>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Next day"
            className="w-9 h-9 rounded-full bg-[var(--surface-subtle)] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={dateKey}
            onChange={(e) => e.target.value && setDateKey(e.target.value)}
            className="glass-input px-2.5 py-1.5 text-xs tabular min-h-[36px]"
            aria-label="Select match date"
          />
          <button
            type="button"
            onClick={() => fetchMatches(dateKey, true)}
            className="min-h-[36px] px-3.5 rounded-full text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.common.refresh}</span>
          </button>
        </div>
      </div>

      {/* Competition Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setBigOnly((b) => !b)}
          className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
            bigOnly ? 'bg-amber-500 text-white border-transparent' : 'glass-pill'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          <span>{t.football.bigOnly}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setLeagueFilter('all');
            setClubFilter('');
          }}
          className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
            leagueFilter === 'all' && !clubFilter
              ? 'bg-[var(--accent)] text-white'
              : 'glass-pill'
          }`}
        >
          {t.football.allLeagues}
        </button>
        {LEAGUE_CATALOG.filter((l) => enabledLeagues.includes(l.slug)).map((l) => (
          <button
            key={l.slug}
            type="button"
            onClick={() => setLeagueFilter(l.slug)}
            className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              leagueFilter === l.slug ? 'bg-[var(--accent)] text-white' : 'glass-pill'
            }`}
          >
            {isAr ? l.nameAr : l.name}
          </button>
        ))}
      </div>

      {/* Priority Clubs Quick Filter & Follow Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold me-1" style={{ color: 'var(--ink-muted)' }}>
          {isAr ? 'الأندية ذات الأولوية:' : 'Priority clubs:'}
        </span>
        {PRIORITY_CLUBS.map((club) => {
          const activeFilter = clubFilter.toLowerCase() === club.toLowerCase();
          const isFav = favoriteTeams.some(
            (f) => f.toLowerCase() === club.toLowerCase()
          );
          return (
            <button
              key={club}
              type="button"
              onClick={() =>
                setClubFilter((prev) =>
                  prev.toLowerCase() === club.toLowerCase() ? '' : club
                )
              }
              className={`min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-semibold border transition flex items-center gap-1 cursor-pointer ${
                activeFilter
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[var(--surface-subtle)] border-[var(--glass-border)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {isFav && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
              <span>{club}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Fixtures & Live Scores */}
        <div className="lg:col-span-8 space-y-2.5">
          {loading && matches.length === 0 ? (
            <div
              className="glass-card p-8 text-center text-sm"
              style={{ color: 'var(--ink-muted)' }}
            >
              {isAr ? 'جاري تحميل جدول المباريات...' : 'Loading verified fixtures...'}
            </div>
          ) : matches.length === 0 ? (
            <div
              className="glass-card p-8 text-center space-y-2"
              style={{ color: 'var(--ink-muted)' }}
            >
              <div className="text-sm font-semibold">{t.today.noMatchesToday}</div>
              <div className="text-xs">
                {isAr
                  ? 'جرّب تغيير التاريخ (أمس / غداً) أو تفعيل دوريات إضافية من القائمة الجانبية.'
                  : 'Try switching to Yesterday / Tomorrow or enabling more competitions on the right.'}
              </div>
            </div>
          ) : (
            matches.map((m) => {
              const koCairo = formatEgyptKickoff(
                m.kickoffIso,
                vault.profile.timeFormat === '12h'
              );
              const reminderOn = matchReminders.includes(m.id);
              const expanded = expandedMatchId === m.id;
              const hasStats = Boolean(m.stats && m.stats.length > 0);

              return (
                <div
                  key={m.id}
                  className={`glass-card p-4 space-y-2.5 border transition ${
                    m.isBigMatch
                      ? 'border-amber-400/45'
                      : 'border-[var(--glass-border)]'
                  }`}
                >
                  {/* Top Bar: League + Status + Kickoff (Cairo) + Reminder Bell */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {m.isBigMatch && (
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      )}
                      <span>
                        {isAr && m.leagueNameAr ? m.leagueNameAr : m.leagueName}
                      </span>
                      {m.provider && (
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-black/15 opacity-75">
                          {m.provider}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`tabular font-bold px-2.5 py-0.5 rounded-full ${
                          m.status === 'live'
                            ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                            : m.status === 'finished'
                            ? 'bg-slate-400/20'
                            : 'bg-[var(--surface-subtle)]'
                        }`}
                      >
                        {m.status === 'live'
                          ? `${t.football.liveNow} · ${m.statusText}`
                          : m.status === 'finished'
                          ? `${t.football.finished}${koCairo ? ` · ${koCairo}` : ''}`
                          : m.status === 'postponed'
                          ? t.football.postponed
                          : `${koCairo} (${isAr ? 'توقيت مصر' : 'Cairo'})`}
                      </span>

                      {m.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => toggleMatchReminder(m)}
                          aria-label={
                            reminderOn
                              ? `Remove reminder for ${m.homeTeam} vs ${m.awayTeam}`
                              : `Remind me before ${m.homeTeam} vs ${m.awayTeam}`
                          }
                          title={
                            reminderOn
                              ? isAr
                                ? 'إلغاء تذكير المباراة'
                                : 'Cancel match reminder'
                              : isAr
                              ? 'تذكير قبل بداية المباراة'
                              : 'Remind me before kickoff'
                          }
                          className={`min-h-[30px] min-w-[30px] px-2 py-1 rounded-lg flex items-center gap-1 text-[10px] font-semibold transition cursor-pointer ${
                            reminderOn
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          {reminderOn ? (
                            <BellRing className="w-3.5 h-3.5" />
                          ) : (
                            <Bell className="w-3.5 h-3.5" />
                          )}
                          <span>{reminderOn ? (isAr ? 'مفعّل' : 'Alert on') : isAr ? 'تذكير' : 'Remind'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Teams & Scoreline */}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0 justify-end text-end">
                      <span className="font-bold text-sm sm:text-base leading-snug break-words">
                        {m.homeTeam}
                      </span>
                      {m.homeLogo && (
                        <img
                          src={m.homeLogo}
                          alt=""
                          loading="lazy"
                          className="w-7 h-7 object-contain shrink-0"
                        />
                      )}
                    </div>

                    <div className="tabular font-bold text-base sm:text-lg px-3.5 py-1.5 rounded-xl bg-[var(--surface-subtle)] min-w-[82px] text-center shrink-0">
                      {m.homeScore !== null && m.awayScore !== null
                        ? `${m.homeScore} : ${m.awayScore}`
                        : 'VS'}
                    </div>

                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      {m.awayLogo && (
                        <img
                          src={m.awayLogo}
                          alt=""
                          loading="lazy"
                          className="w-7 h-7 object-contain shrink-0"
                        />
                      )}
                      <span className="font-bold text-sm sm:text-base leading-snug break-words">
                        {m.awayTeam}
                      </span>
                    </div>
                  </div>

                  {/* Metadata Strip + Details Toggle */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--glass-border)] text-[11px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      {m.venue && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald-500" />
                          <span>{m.venue}</span>
                        </span>
                      )}
                      {m.broadcastChannels && m.broadcastChannels.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Tv className="w-3 h-3 text-sky-400" />
                          <span>{m.broadcastChannels.join(', ')}</span>
                        </span>
                      )}
                      {m.referee && (
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3 h-3 text-amber-400" />
                          <span>{m.referee}</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMatchId(expanded ? null : m.id)
                      }
                      className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      <BarChart2 className="w-3.5 h-3.5" />
                      <span>
                        {expanded
                          ? isAr
                            ? 'إخفاء التفاصيل'
                            : 'Hide details'
                          : hasStats
                          ? isAr
                            ? 'الإحصاءات والتفاصيل'
                            : 'Match stats & info'
                          : isAr
                          ? 'معلومات البث والملعب'
                          : 'Match details'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Expanded Verified Match Info & Statistics */}
                  {expanded && (
                    <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span style={{ color: 'var(--ink-muted)' }}>
                            {isAr ? 'الملعب:' : 'Stadium:'}
                          </span>{' '}
                          <strong>
                            {m.venue ||
                              (isAr ? 'غير معلن من المصدر' : 'Not listed by provider')}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--ink-muted)' }}>
                            {isAr ? 'الحكم:' : 'Referee:'}
                          </span>{' '}
                          <strong>
                            {m.referee ||
                              (isAr ? 'غير معلن من المصدر' : 'Not listed by provider')}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--ink-muted)' }}>
                            {isAr ? 'القناة الناقلة:' : 'Broadcast channel:'}
                          </span>{' '}
                          <strong>
                            {m.broadcastChannels && m.broadcastChannels.length > 0
                              ? m.broadcastChannels.join(', ')
                              : isAr
                              ? 'غير مدرجة في المصدر المجاني'
                              : 'Not listed by public feed'}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--ink-muted)' }}>
                            {isAr ? 'المعلق:' : 'Commentator:'}
                          </span>{' '}
                          <strong>
                            {m.commentator ||
                              (isAr
                                ? 'غير مدرج في المصدر المجاني'
                                : 'Not listed by public feed')}
                          </strong>
                        </div>
                      </div>

                      {hasStats && m.stats ? (
                        <div className="space-y-2 pt-2 border-t border-[var(--glass-border)]">
                          <div className="text-[11px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
                            {isAr ? 'إحصاءات المباراة الموثقة' : 'Verified Match Statistics'}
                          </div>
                          {m.stats.map((st) => {
                            const hNum = parseFloat(st.home) || 0;
                            const aNum = parseFloat(st.away) || 0;
                            const sum = hNum + aNum;
                            const hPct = sum > 0 ? Math.round((hNum / sum) * 100) : 50;
                            return (
                              <div key={st.label} className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] tabular">
                                  <span className="font-bold">{st.home}</span>
                                  <span style={{ color: 'var(--ink-muted)' }}>{st.label}</span>
                                  <span className="font-bold">{st.away}</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-black/25 overflow-hidden flex">
                                  <div
                                    className="h-full bg-emerald-500"
                                    style={{ width: `${hPct}%` }}
                                  />
                                  <div
                                    className="h-full bg-sky-500"
                                    style={{ width: `${100 - hPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          {isAr
                            ? 'تظهر إحصاءات الاستحواذ والتسديدات فور انطلاق المباراة وتوفرها من المصدر.'
                            : 'Live team statistics (possession, shots, corners) appear once kickoff stats are published by the data feed.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Favorite Teams, Active Competitions & Data Source Integrity */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-4 space-y-3">
            <h2
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {t.football.favoriteTeams}
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {favoriteTeams.map((team) => (
                <span
                  key={team}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/18 text-amber-800 dark:text-amber-300"
                >
                  {team}
                  <button
                    type="button"
                    onClick={() => toggleFavoriteClub(team)}
                    aria-label={`Remove ${team}`}
                    className="cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 pt-1">
              {PRIORITY_CLUBS.filter(
                (club) =>
                  !favoriteTeams.some(
                    (f) => f.toLowerCase() === club.toLowerCase()
                  )
              ).map((club) => (
                <button
                  key={club}
                  type="button"
                  onClick={() => toggleFavoriteClub(club)}
                  className="px-2 py-1 rounded-lg text-[11px] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  + {club}
                </button>
              ))}
            </div>

            <form onSubmit={addTeam} className="flex gap-2">
              <input
                type="text"
                className="glass-input flex-1 px-3 py-1.5 text-xs min-h-[38px]"
                placeholder={t.football.addTeam}
                value={teamInput}
                onChange={(e) => setTeamInput(e.target.value)}
              />
              <button
                type="submit"
                aria-label="Add favorite club"
                className="w-9 h-9 rounded-xl text-white flex items-center justify-center cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="glass-card p-4 space-y-2.5">
            <h2
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {t.football.leaguesSettings}
            </h2>
            <div className="space-y-1 max-h-[280px] scroll-area">
              {LEAGUE_CATALOG.map((l) => {
                const on = enabledLeagues.includes(l.slug);
                return (
                  <label
                    key={l.slug}
                    className="flex items-center justify-between p-2 rounded-xl hover:bg-[var(--surface-subtle)] cursor-pointer text-xs"
                  >
                    <span className="font-medium">
                      {isAr ? l.nameAr : l.name}
                    </span>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleLeague(l.slug)}
                    />
                  </label>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => fetchMatches(dateKey, true)}
              className="min-h-[38px] w-full py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {t.common.refresh}
            </button>
          </div>

          {/* Transparent Data Provider & Free-Tier Disclosure */}
          <div className="glass-card p-4 space-y-2 text-xs">
            <div className="font-bold flex items-center gap-1.5 text-emerald-500">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isAr ? 'مصادر البيانات الموثقة' : 'Verified Data Sources'}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {isAr
                ? 'تُجلب المباريات والإحصاءات مباشرة بدون مفاتيح سرية مكشوفة من ESPN Scoreboard API (الدوري الإنجليزي، الإسباني، دوري أبطال أوروبا، الدوري الأوروبي، بطولات إفريقيا) و TheSportsDB العام (الدوري المصري الممتاز). لا يتم اختلاق أسماء القنوات أو المعلقين عند عدم توفرها من المصدر.'
                : 'Fixtures, scores, venues, and live stats are fetched directly without exposed private API keys from the public ESPN Scoreboard feed (EPL, La Liga, UCL, Europa League, CAF) and TheSportsDB public feed (Egyptian Premier League). Broadcasters and commentators are shown only when reported by the feed and never fabricated.'}
            </p>
            <div className="text-[10px] flex items-start gap-1.5" style={{ color: 'var(--ink-muted)' }}>
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? 'ملاحظة الباقة المجانية: تغطي الواجهة العامة لـ TheSportsDB أحدث وأقرب مباريات الدوري المصري في اليوم المحدد.'
                  : 'Free-tier note: TheSportsDB public endpoint returns up to 5 scheduled/recent Egyptian Premier League fixtures per request window.'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
