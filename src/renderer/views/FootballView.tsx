import React, { useEffect, useState } from 'react';
import {
  Trophy,
  RefreshCw,
  Star,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { FootballResponse, VaultData } from '@shared/types';
import { LEAGUE_CATALOG } from '@shared/themes';
import { getT } from '@shared/i18n';
import { offsetDateKey, todayKey } from '@shared/defaults';

interface FootballViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
  initialData: FootballResponse | null;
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
  const [teamInput, setTeamInput] = useState('');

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

  const addTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const name = teamInput.trim();
    if (!name) return;
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        football: {
          ...prev.settings.football,
          favoriteTeams: prev.settings.football.favoriteTeams.includes(name)
            ? prev.settings.football.favoriteTeams
            : [...prev.settings.football.favoriteTeams, name],
        },
      },
    }));
    setTeamInput('');
  };

  const matches = (data?.matches ?? []).filter((m) => {
    if (bigOnly && !m.isBigMatch) return false;
    if (leagueFilter !== 'all' && m.leagueSlug !== leagueFilter) return false;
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
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-5 h-5 text-amber-500" />
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t.football.title}</h1>
          {data && (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]">
              {data.source === 'espn' ? t.common.live : t.common.offline}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => shiftDate(-1)} className="w-8 h-8 rounded-full bg-[var(--surface-subtle)] flex items-center justify-center">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setDateKey(offsetDateKey(-1))} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${dateKey === offsetDateKey(-1) ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-subtle)]'}`}>
            {t.common.yesterday}
          </button>
          <button onClick={() => setDateKey(today)} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${dateKey === today ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-subtle)]'}`}>
            {t.common.today}
          </button>
          <button onClick={() => setDateKey(offsetDateKey(1))} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${dateKey === offsetDateKey(1) ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-subtle)]'}`}>
            {t.common.tomorrow}
          </button>
          <button onClick={() => shiftDate(1)} className="w-8 h-8 rounded-full bg-[var(--surface-subtle)] flex items-center justify-center">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => fetchMatches(dateKey, true)}
            className="h-8 px-3 rounded-full text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setBigOnly((b) => !b)}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition ${
            bigOnly ? 'bg-amber-500 text-white border-transparent' : 'glass-pill'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          {t.football.bigOnly}
        </button>
        <button
          onClick={() => setLeagueFilter('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
            leagueFilter === 'all' ? 'bg-[var(--accent)] text-white' : 'glass-pill'
          }`}
        >
          {t.football.allLeagues}
        </button>
        {LEAGUE_CATALOG.filter((l) => vault.settings.football.enabledLeagues.includes(l.slug)).map((l) => (
          <button
            key={l.slug}
            onClick={() => setLeagueFilter(l.slug)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
              leagueFilter === l.slug ? 'bg-[var(--accent)] text-white' : 'glass-pill'
            }`}
          >
            {isAr ? l.nameAr : l.name}
          </button>
        ))}
      </div>

      {/* Matches Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 space-y-2.5">
          {loading && matches.length === 0 ? (
            <div className="glass-card p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>Loading fixtures...</div>
          ) : matches.length === 0 ? (
            <div className="glass-card p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              {t.today.noMatchesToday}
            </div>
          ) : (
            matches.map((m) => {
              const ko = m.kickoffIso
                ? new Date(m.kickoffIso).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: vault.profile.timeFormat === '12h',
                  })
                : '';
              return (
                <div
                  key={m.id}
                  className={`glass-card p-4 flex flex-col gap-2 ${m.isBigMatch ? 'border-amber-400/45' : ''}`}
                >
                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    <div className="flex items-center gap-2 font-semibold">
                      {m.isBigMatch && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                      <span>{isAr && m.leagueNameAr ? m.leagueNameAr : m.leagueName}</span>
                    </div>
                    <span
                      className={`tabular font-bold px-2 py-0.5 rounded-full ${
                        m.status === 'live'
                          ? 'bg-rose-500/20 text-rose-500 animate-pulse'
                          : m.status === 'finished'
                          ? 'bg-slate-400/20'
                          : 'bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {m.status === 'live'
                        ? `${t.football.liveNow} · ${m.statusText}`
                        : m.status === 'finished'
                        ? t.football.finished
                        : m.status === 'postponed'
                        ? t.football.postponed
                        : ko}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0 justify-end text-end">
                      <span className="font-bold text-sm truncate">{m.homeTeam}</span>
                      {m.homeLogo && <img src={m.homeLogo} alt="" className="w-6 h-6 object-contain shrink-0" />}
                    </div>
                    <div className="tabular font-bold text-base px-3.5 py-1 rounded-xl bg-[var(--surface-subtle)] min-w-[76px] text-center">
                      {m.homeScore !== null && m.awayScore !== null ? `${m.homeScore} : ${m.awayScore}` : 'VS'}
                    </div>
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      {m.awayLogo && <img src={m.awayLogo} alt="" className="w-6 h-6 object-contain shrink-0" />}
                      <span className="font-bold text-sm truncate">{m.awayTeam}</span>
                    </div>
                  </div>
                  {m.venue && (
                    <div className="text-[10px] text-center" style={{ color: 'var(--ink-muted)' }}>{m.venue}</div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Favorites & League Preferences */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {t.football.favoriteTeams}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {vault.settings.football.favoriteTeams.map((team) => (
                <span key={team} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/18 text-amber-800 dark:text-amber-300">
                  {team}
                  <button
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          football: {
                            ...prev.settings.football,
                            favoriteTeams: prev.settings.football.favoriteTeams.filter((x) => x !== team),
                          },
                        },
                      }))
                    }
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <form onSubmit={addTeam} className="flex gap-2">
              <input
                type="text"
                className="glass-input flex-1 px-3 py-1.5 text-xs"
                placeholder={t.football.addTeam}
                value={teamInput}
                onChange={(e) => setTeamInput(e.target.value)}
              />
              <button type="submit" className="w-8 h-8 rounded-xl text-white flex items-center justify-center" style={{ background: 'var(--accent)' }}>
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="glass-card p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {t.football.leaguesSettings}
            </h2>
            <div className="space-y-1">
              {LEAGUE_CATALOG.map((l) => {
                const on = vault.settings.football.enabledLeagues.includes(l.slug);
                return (
                  <label key={l.slug} className="flex items-center justify-between p-2 rounded-xl hover:bg-[var(--surface-subtle)] cursor-pointer text-xs">
                    <span className="font-medium">{isAr ? l.nameAr : l.name}</span>
                    <input type="checkbox" checked={on} onChange={() => toggleLeague(l.slug)} />
                  </label>
                );
              })}
            </div>
            <button
              onClick={() => fetchMatches(dateKey, true)}
              className="w-full py-2 rounded-xl text-xs font-semibold text-white"
              style={{ background: 'var(--accent)' }}
            >
              {t.common.refresh}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
