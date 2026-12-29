import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Bookmark,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { HifzItem, HifzStage, SurahReaderData, VaultData } from '@shared/types';
import { getT } from '@shared/i18n';
import { SURAHS, getJuzForPage, getSurah } from '@shared/surahs';
import { offsetDateKey, todayKey, uid } from '@shared/defaults';
import { ProgressRing } from '../components/ProgressRing';
import { Modal } from '../components/Modal';

interface QuranHifzViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

export const QuranHifzView: React.FC<QuranHifzViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [tab, setTab] = useState<'wird' | 'hifz' | 'reader'>('wird');
  const [modalOpen, setModalOpen] = useState(false);
  const [surahNum, setSurahNum] = useState(67);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(10);
  const [stage, setStage] = useState<HifzStage>('sabaq');
  const [targetReps, setTargetReps] = useState(10);
  const [notes, setNotes] = useState('');

  // Reader state
  const [readerSurah, setReaderSurah] = useState(67);
  const [readerData, setReaderData] = useState<SurahReaderData | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);

  const quran = vault.quran;
  const pagesToday = quran.wirdLogs[today] ?? 0;
  const khatmahPct = (quran.currentPage / 604) * 100;
  const currentJuz = getJuzForPage(quran.currentPage);
  const dueItems = quran.hifzItems.filter((h) => h.dueDate <= today);

  useEffect(() => {
    if (tab !== 'reader') return;
    let active = true;
    setReaderLoading(true);
    window.daylight.services
      .surah(readerSurah)
      .then((res) => {
        if (active) setReaderData(res);
      })
      .finally(() => {
        if (active) setReaderLoading(false);
      });
    return () => { active = false; };
  }, [tab, readerSurah]);

  const handleAddHifz = (e: React.FormEvent) => {
    e.preventDefault();
    const meta = getSurah(surahNum);
    const clampedFrom = Math.max(1, Math.min(meta.ayahs, fromAyah));
    const clampedTo = Math.max(clampedFrom, Math.min(meta.ayahs, toAyah));
    const item: HifzItem = {
      id: uid('hfz'),
      surahNumber: surahNum,
      fromAyah: clampedFrom,
      toAyah: clampedTo,
      stage,
      repetitions: 0,
      targetRepetitions: targetReps,
      intervalDays: stage === 'sabaq' ? 1 : stage === 'sabqi' ? 2 : 7,
      easeFactor: 2.5,
      dueDate: today,
      confidence: 2,
      notes: notes.trim() || undefined,
    };
    onUpdate((prev) => ({
      ...prev,
      quran: { ...prev.quran, hifzItems: [item, ...prev.quran.hifzItems] },
    }));
    setModalOpen(false);
    setNotes('');
  };

  // Spaced repetition grading (SM-2 inspired) for memorization retention
  const gradeReview = (item: HifzItem, rating: 1 | 2 | 3) => {
    let nextInterval = 1;
    let nextEase = item.easeFactor;
    let nextStage: HifzStage = item.stage;

    if (rating === 1) {
      nextInterval = 1;
      nextEase = Math.max(1.3, item.easeFactor - 0.2);
    } else if (rating === 2) {
      nextInterval = Math.max(2, Math.round(item.intervalDays * 1.4));
      if (item.stage === 'sabaq' && item.repetitions >= item.targetRepetitions) {
        nextStage = 'sabqi';
      }
    } else {
      nextInterval = Math.max(3, Math.round(item.intervalDays * item.easeFactor));
      nextEase = Math.min(3.0, item.easeFactor + 0.12);
      if (item.stage === 'sabaq') nextStage = 'sabqi';
      else if (item.stage === 'sabqi' && nextInterval >= 7) nextStage = 'manzil';
    }

    onUpdate((prev) => ({
      ...prev,
      quran: {
        ...prev.quran,
        lastReviewDate: today,
        hifzItems: prev.quran.hifzItems.map((h) =>
          h.id === item.id
            ? {
                ...h,
                stage: nextStage,
                easeFactor: nextEase,
                intervalDays: nextInterval,
                dueDate: offsetDateKey(nextInterval),
                lastReviewed: today,
                confidence: rating,
              }
            : h
        ),
      },
    }));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-emerald-600" />
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t.quran.title}</h1>
        </div>
        <div className="flex p-1 rounded-full bg-[var(--surface-subtle)] gap-1">
          {[
            { id: 'wird' as const, label: t.quran.wirdTab },
            { id: 'hifz' as const, label: `${t.quran.hifzTab} (${dueItems.length})` },
            { id: 'reader' as const, label: t.quran.readerTab },
          ].map((x) => (
            <button
              key={x.id}
              onClick={() => setTab(x.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                tab === x.id ? 'bg-emerald-600 text-white shadow-sm' : ''
              }`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'wird' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 glass-card p-6 flex flex-col items-center text-center gap-4">
            <ProgressRing
              percent={khatmahPct}
              size={148}
              strokeWidth={12}
              color="#059669"
              label={`Juz ${currentJuz}`}
            />
            <div>
              <div className="tabular text-2xl font-bold">
                {t.quran.currentPage}: {quran.currentPage} / 604
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                {t.quran.khatmah}: {quran.khatmahCount}
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {[1, 2, 4, 10, 20].map((n) => (
                <button
                  key={n}
                  onClick={() =>
                    onUpdate((prev) => {
                      let nextPage = prev.quran.currentPage + n;
                      let khatmahs = prev.quran.khatmahCount;
                      if (nextPage > 604) {
                        nextPage = nextPage - 604;
                        khatmahs += 1;
                      }
                      return {
                        ...prev,
                        quran: {
                          ...prev.quran,
                          currentPage: nextPage,
                          khatmahCount: khatmahs,
                          wirdLogs: {
                            ...prev.quran.wirdLogs,
                            [today]: (prev.quran.wirdLogs[today] ?? 0) + n,
                          },
                        },
                      };
                    })
                  }
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 transition"
                >
                  +{n} {t.quran.pages}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 glass-card p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[var(--surface-subtle)]">
                <div className="text-xs font-semibold uppercase" style={{ color: 'var(--ink-muted)' }}>
                  {t.common.today}
                </div>
                <div className="tabular text-3xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                  {pagesToday} / {quran.dailyPageGoal}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>{t.quran.pages}</div>
              </div>
              <div className="p-4 rounded-2xl bg-[var(--surface-subtle)] space-y-2">
                <label className="text-xs font-semibold block" style={{ color: 'var(--ink-muted)' }}>
                  {t.quran.dailyGoal} ({t.quran.pages})
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  className="glass-input w-full px-3 py-2 text-sm tabular"
                  value={quran.dailyPageGoal}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      quran: { ...prev.quran, dailyPageGoal: Math.max(1, Number(e.target.value)) },
                    }))
                  }
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--surface-subtle)] space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Jump to page / Juz</span>
                <span className="tabular text-emerald-600 dark:text-emerald-400">
                  {t.quran.juz} {currentJuz}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={604}
                value={quran.currentPage}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    quran: { ...prev.quran, currentPage: Number(e.target.value) },
                  }))
                }
                className="w-full accent-emerald-600"
              />
            </div>

            <div className="p-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 text-xs leading-relaxed">
              <div className="font-bold flex items-center gap-1.5 mb-1 text-emerald-700 dark:text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                {isAr ? 'طريقة تنظيم الحفظ والمراجعة (Sabaq / Sabqi / Manzil)' : 'How to use the Hifz & Spaced Review tracker'}
              </div>
              <p style={{ color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'أضف ورد الحفظ الجديد في (سبق) وكرره بالعداد، ثم قيّم ثبات حفظك بعد المراجعة: "يحتاج تثبيت" يعيدها غداً، و"جيد" أو "متقن" يباعد الموعد تلقائياً وينقلها من سبقي إلى منزل حتى لا تنسى القديم أبداً.'
                  : 'Keep your active new lines in Sabaq and tap the repetition counter as you recite. After reviewing, rate your retention — "Needs work" brings it back tomorrow, while "Good" and "Solid" automatically space out the next due date and promote it through Sabqi to Manzil.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'hifz' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs font-semibold px-3 py-1.5 rounded-full glass-pill">
              {t.quran.dueToday}: <span className="tabular font-bold text-emerald-600">{dueItems.length}</span>
            </div>
            <button
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 rounded-full text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {t.quran.addHifz}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['sabaq', 'sabqi', 'manzil'] as HifzStage[]).map((st) => {
              const items = quran.hifzItems.filter((h) => h.stage === st);
              return (
                <div key={st} className="glass-card p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {t.quran[st]}
                    </h2>
                    <span className="tabular text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                      {items.length}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>{t.common.noItems}</p>
                  ) : (
                    items.map((item) => {
                      const surah = getSurah(item.surahNumber);
                      const isDue = item.dueDate <= today;
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-2xl border space-y-2.5 ${
                            isDue ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-[var(--surface-subtle)] border-transparent'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm">
                                {surah.nameEn} <span className="font-quran text-base ms-1">{surah.nameAr}</span>
                              </div>
                              <div className="tabular text-xs" style={{ color: 'var(--ink-secondary)' }}>
                                Ayah {item.fromAyah}–{item.toAyah} · Due {item.dueDate}
                              </div>
                              {item.notes && (
                                <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>{item.notes}</div>
                              )}
                            </div>
                            <button
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  quran: {
                                    ...prev.quran,
                                    hifzItems: prev.quran.hifzItems.filter((x) => x.id !== item.id),
                                  },
                                }))
                              }
                              className="p-1 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Tactile repetition bead counter */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold tabular">
                              {t.quran.reps}: {item.repetitions} / {item.targetRepetitions}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    quran: {
                                      ...prev.quran,
                                      hifzItems: prev.quran.hifzItems.map((x) =>
                                        x.id === item.id ? { ...x, repetitions: 0 } : x
                                      ),
                                    },
                                  }))
                                }
                                className="p-1.5 rounded-lg bg-white/50 dark:bg-black/20"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    quran: {
                                      ...prev.quran,
                                      hifzItems: prev.quran.hifzItems.map((x) =>
                                        x.id === item.id ? { ...x, repetitions: x.repetitions + 1 } : x
                                      ),
                                    },
                                  }))
                                }
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold active:scale-95 transition"
                              >
                                +1
                              </button>
                              <button
                                onClick={() => { setReaderSurah(item.surahNumber); setTab('reader'); }}
                                className="px-2 py-1 rounded-lg bg-white/50 dark:bg-black/20 text-xs"
                                title={t.quran.openSurah}
                              >
                                <Bookmark className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Spaced-repetition grading */}
                          <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[var(--glass-border)]">
                            <button
                              onClick={() => gradeReview(item, 1)}
                              className="py-1 rounded-lg text-[10px] font-bold bg-rose-500/18 text-rose-700 dark:text-rose-300 hover:bg-rose-500/28"
                            >
                              {t.quran.needsWork}
                            </button>
                            <button
                              onClick={() => gradeReview(item, 2)}
                              className="py-1 rounded-lg text-[10px] font-bold bg-amber-500/18 text-amber-700 dark:text-amber-300 hover:bg-amber-500/28"
                            >
                              {t.quran.good}
                            </button>
                            <button
                              onClick={() => gradeReview(item, 3)}
                              className="py-1 rounded-lg text-[10px] font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/30 flex items-center justify-center gap-0.5"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {t.quran.solid}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'reader' && (
        <div className="glass-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              className="glass-input px-3 py-2 text-sm min-w-[240px]"
              value={readerSurah}
              onChange={(e) => setReaderSurah(Number(e.target.value))}
            >
              {SURAHS.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameEn} — {s.nameAr} ({s.ayahs} ayahs)
                </option>
              ))}
            </select>
            {readerData && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--surface-subtle)]">
                {readerData.source === 'cached' ? t.common.offline : t.common.live}
              </span>
            )}
          </div>

          {readerLoading ? (
            <p className="text-sm py-8 text-center" style={{ color: 'var(--ink-muted)' }}>{t.quran.loadingSurah}</p>
          ) : !readerData ? (
            <p className="text-sm py-8 text-center" style={{ color: 'var(--ink-muted)' }}>{t.quran.offlineSurah}</p>
          ) : (
            <div className="space-y-4 max-h-[62vh] scroll-area pe-2">
              {readerData.ayahs.map((a) => (
                <div key={a.numberInSurah} className="p-4 rounded-2xl bg-[var(--surface-subtle)] space-y-2">
                  <div dir="rtl" className="font-quran text-2xl sm:text-3xl text-end leading-loose">
                    {a.arabic}{' '}
                    <span className="text-sm font-sans px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 tabular">
                      {a.numberInSurah}
                    </span>
                  </div>
                  <div dir="ltr" className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    {a.english}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={modalOpen} title={t.quran.addHifz} onClose={() => setModalOpen(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleAddHifz} className="space-y-3">
          <select className="glass-input w-full px-3 py-2 text-sm" value={surahNum} onChange={(e) => setSurahNum(Number(e.target.value))}>
            {SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.nameEn} — {s.nameAr} ({s.ayahs} ayahs)
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs">
              From Ayah
              <input type="number" min={1} className="glass-input w-full px-2 py-1.5 mt-1 tabular" value={fromAyah} onChange={(e) => setFromAyah(Number(e.target.value))} />
            </label>
            <label className="text-xs">
              To Ayah
              <input type="number" min={1} className="glass-input w-full px-2 py-1.5 mt-1 tabular" value={toAyah} onChange={(e) => setToAyah(Number(e.target.value))} />
            </label>
            <label className="text-xs">
              Target Reps
              <input type="number" min={1} max={100} className="glass-input w-full px-2 py-1.5 mt-1 tabular" value={targetReps} onChange={(e) => setTargetReps(Number(e.target.value))} />
            </label>
          </div>
          <select className="glass-input w-full px-3 py-2 text-xs" value={stage} onChange={(e) => setStage(e.target.value as HifzStage)}>
            <option value="sabaq">{t.quran.sabaq}</option>
            <option value="sabqi">{t.quran.sabqi}</option>
            <option value="manzil">{t.quran.manzil}</option>
          </select>
          <input type="text" className="glass-input w-full px-3 py-2 text-xs" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button type="submit" className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700">
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
