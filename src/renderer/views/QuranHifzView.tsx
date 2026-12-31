import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  HifzItem,
  HifzStage,
  QuranBookmark,
  SurahReaderData,
  VaultData,
} from '@shared/types';
import { getT } from '@shared/i18n';
import { SURAHS, getJuzForPage, getSurah } from '@shared/surahs';
import {
  AZKAR_CATEGORIES,
  OFFLINE_VERIFIED_SURAHS,
  VERIFIED_AZKAR,
  VERIFIED_QURAN_REMINDERS,
  getFirstSurahForHizb,
  getFirstSurahForJuz,
  getHizbForPage,
  normalizeArabicText,
  type AzkarCategory,
} from '@shared/azkar';
import { offsetDateKey, todayKey, uid } from '@shared/defaults';
import { listAllCachedSurahsFromIdb } from '../utils/idbStorage';
import {
  dispatchPwaNotification,
  playNotificationSound,
} from '../utils/notificationsEngine';
import { ProgressRing } from '../components/ProgressRing';
import { Modal } from '../components/Modal';

interface QuranHifzViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

type CompanionTab = 'wird' | 'reader' | 'hifz' | 'azkar' | 'reminders';

interface VerseSearchMatch {
  surahNumber: number;
  surahNameEn: string;
  surahNameAr: string;
  ayahNumber: number;
  arabic: string;
  english: string;
}

export const QuranHifzView: React.FC<QuranHifzViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [tab, setTab] = useState<CompanionTab>('wird');

  // Hifz form modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [surahNum, setSurahNum] = useState(67);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(10);
  const [stage, setStage] = useState<HifzStage>('sabaq');
  const [targetReps, setTargetReps] = useState(10);
  const [notes, setNotes] = useState('');

  // Complete 114-Surah Reader state
  const [readerSurah, setReaderSurah] = useState<number>(
    vault.quran.lastReadSurah || 1
  );
  const [readerData, setReaderData] = useState<SurahReaderData | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [selectedJuz, setSelectedJuz] = useState<number>(
    getSurah(vault.quran.lastReadSurah || 1).juz
  );
  const [selectedHizb, setSelectedHizb] = useState<number>(
    getHizbForPage(getSurah(vault.quran.lastReadSurah || 1).startPage)
  );
  const [ayahJumpInput, setAyahJumpInput] = useState<string>('');
  const [highlightedAyah, setHighlightedAyah] = useState<number | null>(
    vault.quran.lastReadAyah || null
  );
  const [fontScale, setFontScale] = useState<'md' | 'lg' | 'xl'>('lg');
  const [showTranslation, setShowTranslation] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [cachedSurahs, setCachedSurahs] = useState<SurahReaderData[]>([]);
  const pendingScrollAyahRef = useRef<number | null>(null);

  // Azkar state
  const [azkarCat, setAzkarCat] = useState<AzkarCategory>('morning');

  // Reminder preview state
  const [previewCard, setPreviewCard] = useState<{
    title: string;
    arabic: string;
    english: string;
    ref: string;
  } | null>(null);
  const [customReminderMin, setCustomReminderMin] = useState<number>(
    vault.settings.notifications.dhikr?.intervalMinutes ?? 90
  );

  const quran = vault.quran;
  const bookmarks = quran.bookmarks ?? [];
  const pagesToday = quran.wirdLogs[today] ?? 0;
  const khatmahPct = (quran.currentPage / 604) * 100;
  const currentJuz = getJuzForPage(quran.currentPage);
  const currentHizb = getHizbForPage(quran.currentPage);
  const dueItems = quran.hifzItems.filter((h) => h.dueDate <= today);
  const todayAzkarMap = vault.azkarLogs?.[today] ?? {};
  const tasbeehTotal = vault.tasbeehTotal ?? 0;

  // Load selected Surah and refresh IndexedDB cached Surahs for offline search
  useEffect(() => {
    if (tab !== 'reader') return;
    let active = true;
    setReaderLoading(true);
    window.daylight.services
      .surah(readerSurah)
      .then((res) => {
        if (!active) return;
        setReaderData(res);
        const meta = getSurah(readerSurah);
        setSelectedJuz(meta.juz);
        setSelectedHizb(getHizbForPage(meta.startPage));
      })
      .finally(() => {
        if (active) setReaderLoading(false);
      });

    listAllCachedSurahsFromIdb()
      .then((all) => {
        if (active) setCachedSurahs(all);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [tab, readerSurah]);

  // Scroll smoothly to target Ayah when jumping from bookmark, search, or Continue Reading
  useEffect(() => {
    if (!readerData || pendingScrollAyahRef.current === null) return;
    const target = pendingScrollAyahRef.current;
    pendingScrollAyahRef.current = null;
    setHighlightedAyah(target);
    setTimeout(() => {
      const el = document.getElementById(`quran-ayah-${target}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }, [readerData]);

  const jumpToSurahAndAyah = (sNum: number, ayahNum = 1) => {
    pendingScrollAyahRef.current = ayahNum;
    setHighlightedAyah(ayahNum);
    if (tab !== 'reader') setTab('reader');
    if (readerSurah === sNum && readerData) {
      setTimeout(() => {
        const el = document.getElementById(`quran-ayah-${ayahNum}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    } else {
      setReaderSurah(sNum);
    }
  };

  const saveLastRead = (sNum: number, ayahNum: number) => {
    const meta = getSurah(sNum);
    setHighlightedAyah(ayahNum);
    onUpdate((prev) => ({
      ...prev,
      quran: {
        ...prev.quran,
        lastReadSurah: sNum,
        lastReadAyah: ayahNum,
        currentPage: meta.startPage,
      },
    }));
  };

  const toggleBookmark = (sNum: number, ayahNum: number) => {
    onUpdate((prev) => {
      const existing = prev.quran.bookmarks ?? [];
      const found = existing.find(
        (b) => b.surahNumber === sNum && b.ayahNumber === ayahNum
      );
      const nextBookmarks: QuranBookmark[] = found
        ? existing.filter((b) => b.id !== found.id)
        : [
            {
              id: uid('qbm'),
              surahNumber: sNum,
              ayahNumber: ayahNum,
              createdAt: Date.now(),
            },
            ...existing,
          ];
      return {
        ...prev,
        quran: {
          ...prev.quran,
          bookmarks: nextBookmarks,
        },
      };
    });
  };

  // Search across Surah metadata (all 114 Surahs) + loaded/cached/bundled verse texts
  const searchResults = useMemo(() => {
    const qRaw = searchQuery.trim();
    if (qRaw.length < 2) return { surahMatches: [], verseMatches: [] as VerseSearchMatch[] };

    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicText(qRaw);

    const surahMatches = SURAHS.filter(
      (s) =>
        s.nameEn.toLowerCase().includes(qLower) ||
        s.translationEn.toLowerCase().includes(qLower) ||
        String(s.number) === qLower ||
        normalizeArabicText(s.nameAr).includes(qNormAr)
    ).slice(0, 12);

    // Combine current readerData + IndexedDB cached Surahs + bundled verified offline Surahs
    const pool = new Map<number, SurahReaderData>();
    Object.values(OFFLINE_VERIFIED_SURAHS).forEach((s) => pool.set(s.surahNumber, s));
    cachedSurahs.forEach((s) => pool.set(s.surahNumber, s));
    if (readerData) pool.set(readerData.surahNumber, readerData);

    const verseMatches: VerseSearchMatch[] = [];
    for (const sData of pool.values()) {
      const meta = getSurah(sData.surahNumber);
      for (const ay of sData.ayahs) {
        const matchAr = qNormAr.length >= 2 && normalizeArabicText(ay.arabic).includes(qNormAr);
        const matchEn = ay.english.toLowerCase().includes(qLower);
        if (matchAr || matchEn) {
          verseMatches.push({
            surahNumber: sData.surahNumber,
            surahNameEn: meta.nameEn,
            surahNameAr: meta.nameAr,
            ayahNumber: ay.numberInSurah,
            arabic: ay.arabic,
            english: ay.english,
          });
          if (verseMatches.length >= 25) break;
        }
      }
      if (verseMatches.length >= 25) break;
    }

    return { surahMatches, verseMatches };
  }, [searchQuery, cachedSurahs, readerData]);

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

  const incrementZikr = (id: string, targetCount: number) => {
    onUpdate((prev) => {
      const dayMap = prev.azkarLogs?.[today] ?? {};
      const cur = dayMap[id] ?? 0;
      const nextVal = cur >= targetCount ? targetCount : cur + 1;
      return {
        ...prev,
        tasbeehTotal: (prev.tasbeehTotal ?? 0) + 1,
        azkarLogs: {
          ...(prev.azkarLogs ?? {}),
          [today]: {
            ...dayMap,
            [id]: nextVal,
          },
        },
      };
    });
  };

  const resetZikrToday = (id: string) => {
    onUpdate((prev) => {
      const dayMap = { ...(prev.azkarLogs?.[today] ?? {}) };
      delete dayMap[id];
      return {
        ...prev,
        azkarLogs: {
          ...(prev.azkarLogs ?? {}),
          [today]: dayMap,
        },
      };
    });
  };

  const dhikrPrefs = vault.settings.notifications.dhikr ?? {
    enabled: false,
    intervalMinutes: 120,
    includeQuranVerses: true,
    includeAzkar: true,
  };

  const updateDhikrPrefs = (patch: Partial<typeof dhikrPrefs>) => {
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        notifications: {
          ...prev.settings.notifications,
          dhikr: {
            enabled: prev.settings.notifications.dhikr?.enabled ?? false,
            intervalMinutes: prev.settings.notifications.dhikr?.intervalMinutes ?? 120,
            includeQuranVerses: prev.settings.notifications.dhikr?.includeQuranVerses ?? true,
            includeAzkar: prev.settings.notifications.dhikr?.includeAzkar ?? true,
            ...patch,
          },
        },
      },
    }));
  };

  const triggerSampleReminder = () => {
    const useQuran =
      dhikrPrefs.includeQuranVerses &&
      (!dhikrPrefs.includeAzkar || Math.random() >= 0.5);
    if (useQuran) {
      const v =
        VERIFIED_QURAN_REMINDERS[
          Math.floor(Math.random() * VERIFIED_QURAN_REMINDERS.length)
        ];
      const title = isAr
        ? `تذكير قرآني — ${v.surahAr} (${v.ayahRef})`
        : `Quran Reminder — Surah ${v.surahEn} (${v.ayahRef})`;
      setPreviewCard({
        title,
        arabic: v.arabic,
        english: v.english,
        ref: `${v.surahEn} ${v.ayahRef}`,
      });
      playNotificationSound(vault.settings.notifications.soundPreset ?? 'gentle');
      if (vault.settings.notifications.browserPushEnabled) {
        dispatchPwaNotification(title, `${v.arabic} — ${v.english}`, 'dhikr-preview');
      }
    } else {
      const z = VERIFIED_AZKAR[Math.floor(Math.random() * VERIFIED_AZKAR.length)];
      const title = isAr ? 'تذكير بذكر الله' : 'Verified Dhikr Reminder';
      setPreviewCard({
        title,
        arabic: z.arabic,
        english: z.translationEn,
        ref: isAr ? z.referenceAr : z.referenceEn,
      });
      playNotificationSound(vault.settings.notifications.soundPreset ?? 'gentle');
      if (vault.settings.notifications.browserPushEnabled) {
        dispatchPwaNotification(title, z.arabic, 'dhikr-preview');
      }
    }
  };

  const categoryItems = VERIFIED_AZKAR.filter((item) => item.category === azkarCat);
  const categoryDoneCount = categoryItems.filter(
    (item) => (todayAzkarMap[item.id] ?? 0) >= item.targetCount
  ).length;

  const currentReaderMeta = getSurah(readerSurah);
  const lastReadMeta = quran.lastReadSurah ? getSurah(quran.lastReadSurah) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      {/* Header & 5-Tab Switcher */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">
              {isAr ? 'القرآن الكريم والأذكار' : 'Quran & Islamic Companion'}
            </h1>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {isAr
                ? 'المصحف الكامل (114 سورة) · الأجزاء والأحزاب · الحفظ · الأذكار الموثقة'
                : 'Complete 114 Surahs · Juz & Hizb navigation · Hifz · Verified Azkar & Reminders'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Quran and Azkar tabs"
          className="flex flex-wrap p-1 rounded-2xl bg-[var(--surface-subtle)] gap-1"
        >
          {[
            { id: 'wird' as const, label: t.quran.wirdTab },
            { id: 'reader' as const, label: isAr ? 'المصحف (114)' : 'Quran (114)' },
            { id: 'hifz' as const, label: `${t.quran.hifzTab} (${dueItems.length})` },
            { id: 'azkar' as const, label: isAr ? 'الأذكار الموثقة' : 'Azkar' },
            { id: 'reminders' as const, label: isAr ? 'التذكير التلقائي' : 'Reminders' },
          ].map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === x.id ? 'bg-emerald-600 text-white shadow-sm' : 'hover:bg-[var(--surface-hover)]'
              }`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {/* Continue Last Reading Banner */}
      {lastReadMeta && (
        <div className="glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 border border-emerald-500/25">
          <div className="flex items-center gap-2.5 text-xs">
            <BookMarked className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={1.9} />
            <span>
              <strong className="font-semibold">
                {isAr ? 'آخر موضع قراءة:' : 'Last reading position:'}
              </strong>{' '}
              {lastReadMeta.number}. {lastReadMeta.nameEn} ({lastReadMeta.nameAr}) ·{' '}
              {isAr ? `آية ${quran.lastReadAyah ?? 1}` : `Ayah ${quran.lastReadAyah ?? 1}`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {bookmarks.length > 0 && (
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] tabular">
                {bookmarks.length} {isAr ? 'علامة مرجعية' : 'bookmarks'}
              </span>
            )}
            <button
              type="button"
              onClick={() =>
                jumpToSurahAndAyah(
                  quran.lastReadSurah || 1,
                  quran.lastReadAyah || 1
                )
              }
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer"
            >
              {isAr ? 'متابعة القراءة' : 'Continue reading'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: DAILY WIRD & KHATMAH GOALS */}
      {tab === 'wird' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 glass-card p-6 flex flex-col items-center text-center gap-4">
            <ProgressRing
              percent={khatmahPct}
              size={152}
              strokeWidth={12}
              color="#059669"
              label={`${t.quran.juz} ${currentJuz}`}
            />
            <div>
              <div className="tabular text-2xl font-bold">
                {t.quran.currentPage}: {quran.currentPage} / 604
              </div>
              <div className="text-xs mt-1 tabular" style={{ color: 'var(--ink-muted)' }}>
                {t.quran.juz} {currentJuz} · {isAr ? `الحزب ${currentHizb}` : `Hizb ${currentHizb}`} ·{' '}
                {t.quran.khatmah}: {quran.khatmahCount}
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {[1, 2, 4, 10, 20].map((n) => (
                <button
                  key={n}
                  type="button"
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
                  className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 transition cursor-pointer"
                >
                  +{n} {t.quran.pages}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 glass-card p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[var(--surface-subtle)]">
                <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  {isAr ? 'ورد اليوم' : "Today's reading goal"}
                </div>
                <div className="tabular text-3xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                  {pagesToday} / {quran.dailyPageGoal}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  {t.quran.pages} ({Math.min(100, Math.round((pagesToday / Math.max(1, quran.dailyPageGoal)) * 100))}%)
                </div>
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
                      quran: {
                        ...prev.quran,
                        dailyPageGoal: Math.max(1, Math.min(604, Number(e.target.value) || 1)),
                      },
                    }))
                  }
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--surface-subtle)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span>{isAr ? 'الانتقال إلى صفحة / جزء / حزب' : 'Jump to Page, Juz, or Hizb'}</span>
                <span className="tabular text-emerald-600 dark:text-emerald-400">
                  {t.quran.juz} {currentJuz} · {isAr ? `الحزب ${currentHizb}` : `Hizb ${currentHizb}`}
                </span>
              </div>
              <div className="flex items-center gap-3">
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
                  className="flex-1 accent-emerald-600"
                  aria-label="Current Mushaf page"
                />
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={quran.currentPage}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      quran: {
                        ...prev.quran,
                        currentPage: Math.max(1, Math.min(604, Number(e.target.value) || 1)),
                      },
                    }))
                  }
                  className="glass-input w-20 px-2.5 py-1.5 text-xs tabular text-center"
                  aria-label="Page number"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 text-xs leading-relaxed">
              <div className="font-bold flex items-center gap-1.5 mb-1 text-emerald-700 dark:text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                {isAr
                  ? 'طريقة تنظيم الحفظ والمراجعة (سبق / سبقي / منزل)'
                  : 'Spaced Hifz & Revision Workflow (Sabaq / Sabqi / Manzil)'}
              </div>
              <p style={{ color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'أضف ورد الحفظ الجديد في (سبق) وكرره بالعداد، ثم قيّم ثبات حفظك بعد المراجعة: "يحتاج تثبيت" يعيدها غداً، و"جيد" أو "متقن" يباعد الموعد تلقائياً وينقلها من سبقي إلى منزل.'
                  : 'Keep active new verses in Sabaq and tap the repetition counter as you recite. Rating your recall automatically schedules the next revision date and promotes portions through Sabqi to Manzil.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPLETE 114-SURAH READER WITH JUZ, HIZB, VERSE JUMP, SEARCH & BOOKMARKS */}
      {tab === 'reader' && (
        <div className="glass-card p-4 sm:p-5 space-y-4">
          {/* Navigation Controls: Surah (1-114), Juz (1-30), Hizb (1-60), Ayah Jump, Font Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <label className="lg:col-span-4 text-xs space-y-1">
              <span className="font-semibold block" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'السورة (1–114)' : 'Surah (1–114)'}
              </span>
              <select
                aria-label="Select Surah"
                className="glass-input w-full px-3 py-2 text-xs sm:text-sm min-h-[40px]"
                value={readerSurah}
                onChange={(e) => {
                  setHighlightedAyah(null);
                  setReaderSurah(Number(e.target.value));
                }}
              >
                {SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.nameEn} — {s.nameAr} ({s.ayahs} {isAr ? 'آية' : 'ayahs'})
                  </option>
                ))}
              </select>
            </label>

            <label className="lg:col-span-2 text-xs space-y-1">
              <span className="font-semibold block" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'الجزء (1–30)' : 'Juz (1–30)'}
              </span>
              <select
                aria-label="Jump to Juz"
                className="glass-input w-full px-2.5 py-2 text-xs min-h-[40px] tabular"
                value={selectedJuz}
                onChange={(e) => {
                  const j = Number(e.target.value);
                  setSelectedJuz(j);
                  setReaderSurah(getFirstSurahForJuz(j));
                }}
              >
                {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                  <option key={j} value={j}>
                    {isAr ? `الجزء ${j}` : `Juz ${j}`}
                  </option>
                ))}
              </select>
            </label>

            <label className="lg:col-span-2 text-xs space-y-1">
              <span className="font-semibold block" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'الحزب (1–60)' : 'Hizb (1–60)'}
              </span>
              <select
                aria-label="Jump to Hizb"
                className="glass-input w-full px-2.5 py-2 text-xs min-h-[40px] tabular"
                value={selectedHizb}
                onChange={(e) => {
                  const h = Number(e.target.value);
                  setSelectedHizb(h);
                  setReaderSurah(getFirstSurahForHizb(h));
                }}
              >
                {Array.from({ length: 60 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>
                    {isAr ? `الحزب ${h}` : `Hizb ${h}`}
                  </option>
                ))}
              </select>
            </label>

            <form
              className="lg:col-span-2 text-xs space-y-1"
              onSubmit={(e) => {
                e.preventDefault();
                const target = Math.max(
                  1,
                  Math.min(currentReaderMeta.ayahs, Number(ayahJumpInput) || 1)
                );
                jumpToSurahAndAyah(readerSurah, target);
              }}
            >
              <span className="font-semibold block" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? `انتقال لآية (1–${currentReaderMeta.ayahs})` : `Verse (1–${currentReaderMeta.ayahs})`}
              </span>
              <div className="flex gap-1">
                <input
                  type="number"
                  min={1}
                  max={currentReaderMeta.ayahs}
                  placeholder="#"
                  value={ayahJumpInput}
                  onChange={(e) => setAyahJumpInput(e.target.value)}
                  className="glass-input w-full px-2.5 py-2 text-xs min-h-[40px] tabular"
                  aria-label="Verse number"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'اذهب' : 'Go'}
                </button>
              </div>
            </form>

            <div className="lg:col-span-2 text-xs space-y-1">
              <span className="font-semibold block" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'حجم الخط والترجمة' : 'Display'}
              </span>
              <div className="flex items-center gap-1">
                {(['md', 'lg', 'xl'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontScale(sz)}
                    className={`min-h-[40px] flex-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      fontScale === sz
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                    }`}
                  >
                    {sz === 'md' ? 'A' : sz === 'lg' ? 'A+' : 'A++'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className={`min-h-[40px] px-2.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                    showTranslation
                      ? 'bg-emerald-500/18 text-emerald-400 border-emerald-500/40'
                      : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                  }`}
                  title="Toggle English translation"
                >
                  EN
                </button>
              </div>
            </div>
          </div>

          {/* Arabic & English Search Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3.5 opacity-55" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'ابحث باسم السورة أو بكلمة من الآية (بالعربية بدون تشكيل أو بالإنجليزية)...'
                    : 'Search any Surah name or verse text in Arabic (with or without diacritics) or English...'
                }
                className="glass-input w-full ps-10 pe-4 py-2.5 text-xs sm:text-sm min-h-[42px]"
              />
            </div>

            {searchQuery.trim().length >= 2 && (
              <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>
                    {isAr ? 'نتائج البحث' : 'Search results'} (
                    {searchResults.surahMatches.length + searchResults.verseMatches.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-emerald-500 hover:underline cursor-pointer"
                  >
                    {t.common.close}
                  </button>
                </div>

                {searchResults.surahMatches.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {searchResults.surahMatches.map((s) => (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => {
                          setReaderSurah(s.number);
                          setSearchQuery('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold cursor-pointer"
                      >
                        {s.number}. {s.nameEn} ({s.nameAr})
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.verseMatches.length > 0 ? (
                  <div className="space-y-1.5 max-h-[220px] scroll-area">
                    {searchResults.verseMatches.map((m) => (
                      <button
                        key={`${m.surahNumber}:${m.ayahNumber}`}
                        type="button"
                        onClick={() => {
                          jumpToSurahAndAyah(m.surahNumber, m.ayahNumber);
                          setSearchQuery('');
                        }}
                        className="w-full p-2.5 rounded-xl bg-black/10 hover:bg-emerald-500/15 text-start space-y-1 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-500">
                          <span>
                            {m.surahNumber}. {m.surahNameEn} ({m.surahNameAr})
                          </span>
                          <span className="tabular">Ayah {m.ayahNumber}</span>
                        </div>
                        <div dir="rtl" className="font-quran text-lg text-end leading-relaxed">
                          {m.arabic}
                        </div>
                        <div className="text-[11px] line-clamp-1" style={{ color: 'var(--ink-secondary)' }}>
                          {m.english}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : searchResults.surahMatches.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {isAr
                      ? 'لا توجد نتائج مطابقة في السور المحملة حالياً.'
                      : 'No matching Surah or cached verse found.'}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          {/* Saved Bookmarks Bar */}
          {bookmarks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold inline-flex items-center gap-1 me-1" style={{ color: 'var(--ink-muted)' }}>
                <Bookmark className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                {isAr ? 'العلامات المرجعية:' : 'Bookmarks:'}
              </span>
              {bookmarks.map((bm) => {
                const s = getSurah(bm.surahNumber);
                return (
                  <span
                    key={bm.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToSurahAndAyah(bm.surahNumber, bm.ayahNumber)}
                      className="hover:underline cursor-pointer tabular"
                    >
                      {s.nameEn} {bm.surahNumber}:{bm.ayahNumber}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(bm.surahNumber, bm.ayahNumber)}
                      aria-label={`Remove bookmark ${s.nameEn} ${bm.ayahNumber}`}
                      className="hover:text-rose-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Surah Metadata Header */}
          <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">
                  {currentReaderMeta.number}. {currentReaderMeta.nameEn}
                </span>
                <span className="font-quran text-xl text-emerald-500">
                  {currentReaderMeta.nameAr}
                </span>
              </div>
              <div className="text-xs tabular" style={{ color: 'var(--ink-muted)' }}>
                {currentReaderMeta.translationEn} · {currentReaderMeta.revelationType} ·{' '}
                {currentReaderMeta.ayahs} {isAr ? 'آية' : 'ayahs'} · {t.quran.juz}{' '}
                {currentReaderMeta.juz} · {isAr ? 'صفحة' : 'Page'} {currentReaderMeta.startPage}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {readerData && (
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  {readerData.source === 'alquran-cloud'
                    ? isAr
                      ? 'نص عثماني موثق (متصل + محفوظ)'
                      : 'Verified Uthmani (Synced & Cached)'
                    : readerData.source === 'offline-verified'
                    ? isAr
                      ? 'نص عثماني موثق (مدمج بدون إنترنت)'
                      : 'Verified Uthmani (Bundled Offline)'
                    : t.common.offline}
                </span>
              )}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={readerSurah <= 1}
                  onClick={() => setReaderSurah((n) => Math.max(1, n - 1))}
                  className="px-2.5 py-1 rounded-lg bg-black/10 disabled:opacity-35 text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'السابقة' : 'Prev'}
                </button>
                <button
                  type="button"
                  disabled={readerSurah >= 114}
                  onClick={() => setReaderSurah((n) => Math.min(114, n + 1))}
                  className="px-2.5 py-1 rounded-lg bg-black/10 disabled:opacity-35 text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'التالية' : 'Next'}
                </button>
              </div>
            </div>
          </div>

          {/* Verses Stream */}
          {readerLoading ? (
            <p className="text-sm py-10 text-center" style={{ color: 'var(--ink-muted)' }}>
              {t.quran.loadingSurah}
            </p>
          ) : !readerData ? (
            <p className="text-sm py-10 text-center" style={{ color: 'var(--ink-muted)' }}>
              {t.quran.offlineSurah}
            </p>
          ) : (
            <div className="space-y-3">
              {readerData.ayahs.map((a) => {
                const isBookmarked = bookmarks.some(
                  (b) =>
                    b.surahNumber === readerSurah && b.ayahNumber === a.numberInSurah
                );
                const isLastRead =
                  quran.lastReadSurah === readerSurah &&
                  quran.lastReadAyah === a.numberInSurah;
                const isHighlighted = highlightedAyah === a.numberInSurah;

                const arabicSizeCls =
                  fontScale === 'xl'
                    ? 'text-3xl sm:text-4xl'
                    : fontScale === 'lg'
                    ? 'text-2xl sm:text-3xl'
                    : 'text-xl sm:text-2xl';

                return (
                  <div
                    key={a.numberInSurah}
                    id={`quran-ayah-${a.numberInSurah}`}
                    className={`p-4 rounded-2xl border transition space-y-2.5 ${
                      isHighlighted || isLastRead
                        ? 'bg-emerald-500/10 border-emerald-500/45'
                        : 'bg-[var(--surface-subtle)] border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 tabular" style={{ color: 'var(--ink-muted)' }}>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 font-bold">
                          {readerSurah}:{a.numberInSurah}
                        </span>
                        {a.juz && <span>Juz {a.juz}</span>}
                        {a.page && <span>· p.{a.page}</span>}
                        {isLastRead && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-semibold">
                            {isAr ? 'آخر قراءة' : 'Last read'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => saveLastRead(readerSurah, a.numberInSurah)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-black/10 hover:bg-emerald-500/20 text-[11px] font-semibold cursor-pointer"
                          title={isAr ? 'حفظ كآخر موضع قراءة' : 'Save as last reading position'}
                        >
                          {isAr ? 'حفظ الموضع' : 'Mark read'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(readerSurah, a.numberInSurah)}
                          aria-label={
                            isBookmarked
                              ? `Remove bookmark ${readerSurah}:${a.numberInSurah}`
                              : `Bookmark ${readerSurah}:${a.numberInSurah}`
                          }
                          className={`min-h-[32px] min-w-[32px] p-1.5 rounded-lg transition cursor-pointer ${
                            isBookmarked
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-black/10 hover:bg-white/10'
                          }`}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-400' : ''}`}
                          />
                        </button>
                      </div>
                    </div>

                    <div
                      dir="rtl"
                      className={`font-quran ${arabicSizeCls} text-end leading-[2.15] tracking-wide`}
                    >
                      {a.arabic}
                    </div>

                    {showTranslation && (
                      <div
                        dir="ltr"
                        className="text-xs sm:text-sm leading-relaxed pt-1 border-t border-[var(--glass-border)]"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {a.english}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HIFZ & SPACED REVISION */}
      {tab === 'hifz' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs font-semibold px-3 py-1.5 rounded-full glass-pill">
              {t.quran.dueToday}:{' '}
              <span className="tabular font-bold text-emerald-500">{dueItems.length}</span>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1.5 shadow-sm cursor-pointer"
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
                    <h2 className="text-xs font-bold tracking-wide text-emerald-600 dark:text-emerald-300">
                      {t.quran[st]}
                    </h2>
                    <span className="tabular text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                      {items.length}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs py-3" style={{ color: 'var(--ink-muted)' }}>
                      {t.common.noItems}
                    </p>
                  ) : (
                    items.map((item) => {
                      const surah = getSurah(item.surahNumber);
                      const isDue = item.dueDate <= today;
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-2xl border space-y-2.5 ${
                            isDue
                              ? 'bg-emerald-500/10 border-emerald-500/35'
                              : 'bg-[var(--surface-subtle)] border-transparent'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm">
                                {surah.nameEn}{' '}
                                <span className="font-quran text-base ms-1">{surah.nameAr}</span>
                              </div>
                              <div className="tabular text-xs" style={{ color: 'var(--ink-secondary)' }}>
                                Ayah {item.fromAyah}–{item.toAyah} · Due {item.dueDate}
                              </div>
                              {item.notes && (
                                <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                                  {item.notes}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  quran: {
                                    ...prev.quran,
                                    hifzItems: prev.quran.hifzItems.filter((x) => x.id !== item.id),
                                  },
                                }))
                              }
                              aria-label="Delete Hifz portion"
                              className="p-1.5 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold tabular">
                              {t.quran.reps}: {item.repetitions} / {item.targetRepetitions}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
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
                                aria-label="Reset repetitions"
                                className="p-1.5 rounded-lg bg-white/50 dark:bg-black/20 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    quran: {
                                      ...prev.quran,
                                      hifzItems: prev.quran.hifzItems.map((x) =>
                                        x.id === item.id
                                          ? { ...x, repetitions: x.repetitions + 1 }
                                          : x
                                      ),
                                    },
                                  }))
                                }
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold active:scale-95 transition cursor-pointer"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  jumpToSurahAndAyah(item.surahNumber, item.fromAyah)
                                }
                                className="px-2 py-1 rounded-lg bg-white/50 dark:bg-black/20 text-xs cursor-pointer"
                                title={t.quran.openSurah}
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[var(--glass-border)]">
                            <button
                              type="button"
                              onClick={() => gradeReview(item, 1)}
                              className="py-1.5 rounded-lg text-[10px] font-bold bg-rose-500/18 text-rose-700 dark:text-rose-300 hover:bg-rose-500/28 cursor-pointer"
                            >
                              {t.quran.needsWork}
                            </button>
                            <button
                              type="button"
                              onClick={() => gradeReview(item, 2)}
                              className="py-1.5 rounded-lg text-[10px] font-bold bg-amber-500/18 text-amber-700 dark:text-amber-300 hover:bg-amber-500/28 cursor-pointer"
                            >
                              {t.quran.good}
                            </button>
                            <button
                              type="button"
                              onClick={() => gradeReview(item, 3)}
                              className="py-1.5 rounded-lg text-[10px] font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/30 flex items-center justify-center gap-0.5 cursor-pointer"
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

      {/* TAB 4: VERIFIED AZKAR & DIGITAL TASBEEH */}
      {tab === 'azkar' && (
        <div className="space-y-4">
          {/* Digital Tasbeeh Counter & Category Summary */}
          <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <div>
                <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  {isAr ? 'مجموع التسبيح والذكر' : 'Cumulative Tasbeeh & Dhikr Count'}
                </div>
                <div className="text-2xl font-bold tabular text-emerald-500">{tasbeehTotal}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    tasbeehTotal: (prev.tasbeehTotal ?? 0) + 1,
                  }))
                }
                className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 transition cursor-pointer"
              >
                {isAr ? '+1 تسبيح' : '+1 Tasbeeh'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    tasbeehTotal: 0,
                  }))
                }
                aria-label="Reset cumulative Tasbeeh counter"
                className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 10 Verified Azkar Categories */}
          <div className="flex flex-wrap gap-1.5">
            {AZKAR_CATEGORIES.map((cat) => {
              const items = VERIFIED_AZKAR.filter((z) => z.category === cat.id);
              const done = items.filter(
                (z) => (todayAzkarMap[z.id] ?? 0) >= z.targetCount
              ).length;
              const active = azkarCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setAzkarCat(cat.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'glass-pill hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span>{isAr ? cat.labelAr : cat.labelEn}</span>
                  <span
                    className={`tabular text-[10px] px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-black/10'
                    }`}
                  >
                    {done}/{items.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Category Progress Header */}
          <div className="flex items-center justify-between text-xs px-1" style={{ color: 'var(--ink-secondary)' }}>
            <span>
              {isAr
                ? 'جميع الأذكار موثقة بالمصدر الصحيح وعدد التكرار المسنون.'
                : 'All supplications include verified scriptural references and authentic repetition counts.'}
            </span>
            <span className="tabular font-semibold text-emerald-500">
              {categoryDoneCount} / {categoryItems.length} {t.common.done}
            </span>
          </div>

          {/* Azkar Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {categoryItems.map((item) => {
              const count = todayAzkarMap[item.id] ?? 0;
              const completed = count >= item.targetCount;
              const pct = Math.min(100, Math.round((count / item.targetCount) * 100));
              return (
                <div
                  key={item.id}
                  className={`glass-card p-5 flex flex-col justify-between gap-3.5 border transition ${
                    completed ? 'border-emerald-500/45 bg-emerald-500/8' : 'border-[var(--glass-border)]'
                  }`}
                >
                  <div className="space-y-3">
                    <div
                      dir="rtl"
                      className="font-quran text-2xl leading-[2.05] text-end"
                    >
                      {item.arabic}
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                      {item.translationEn}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-[var(--glass-border)]">
                    <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Compass className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        {isAr ? item.referenceAr : item.referenceEn}
                      </span>
                      <span className="tabular font-bold text-emerald-500">
                        {count} / {item.targetCount}
                      </span>
                    </div>

                    <div className="h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => incrementZikr(item.id, item.targetCount)}
                        className={`min-h-[42px] flex-1 py-2 px-4 rounded-xl text-xs font-bold transition active:scale-[0.99] cursor-pointer ${
                          completed
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/35'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {completed
                          ? isAr
                            ? '✓ اكتمل العدد اليوم'
                            : '✓ Completed today'
                          : isAr
                          ? `اضغط للتكرار (${count}/${item.targetCount})`
                          : `Tap to recite (${count}/${item.targetCount})`}
                      </button>
                      {count > 0 && (
                        <button
                          type="button"
                          onClick={() => resetZikrToday(item.id)}
                          aria-label="Reset Zikr count"
                          className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: AUTOMATIC QURAN & DHIKR REMINDERS */}
      {tab === 'reminders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 glass-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-emerald-500" strokeWidth={1.9} />
                <div>
                  <h2 className="text-base font-bold">
                    {isAr ? 'التذكير التلقائي بالقرآن والذكر' : 'Automatic Quran & Dhikr Reminders'}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {isAr
                      ? 'اعرض آيات قرآنية وأذكاراً موثقة تلقائياً حسب الفترة التي تختارها.'
                      : 'Receive verified Quran verses and authentic Dhikr at your chosen interval.'}
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={dhikrPrefs.enabled}
                  onChange={(e) => updateDhikrPrefs({ enabled: e.target.checked })}
                />
                <span>{dhikrPrefs.enabled ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'متوقف' : 'Disabled'}</span>
              </label>
            </div>

            {/* Interval Presets: 1h, 2h, 3h, 4h, Custom */}
            <div className="space-y-2">
              <span className="text-xs font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? 'التكرار الزمني' : 'Reminder frequency'}
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { min: 60, labelEn: 'Every 1 hour', labelAr: 'كل ساعة' },
                  { min: 120, labelEn: 'Every 2 hours', labelAr: 'كل ساعتين' },
                  { min: 180, labelEn: 'Every 3 hours', labelAr: 'كل 3 ساعات' },
                  { min: 240, labelEn: 'Every 4 hours', labelAr: 'كل 4 ساعات' },
                ].map((opt) => (
                  <button
                    key={opt.min}
                    type="button"
                    onClick={() => {
                      setCustomReminderMin(opt.min);
                      updateDhikrPrefs({ intervalMinutes: opt.min, enabled: true });
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      dhikrPrefs.intervalMinutes === opt.min
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                    }`}
                  >
                    {isAr ? opt.labelAr : opt.labelEn}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'فترة مخصصة (بالدقائق):' : 'Custom interval (minutes):'}
                </label>
                <input
                  type="number"
                  min={15}
                  max={720}
                  value={customReminderMin}
                  onChange={(e) => setCustomReminderMin(Math.max(15, Math.min(720, Number(e.target.value) || 60)))}
                  className="glass-input w-24 px-2.5 py-1.5 text-xs tabular"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateDhikrPrefs({
                      intervalMinutes: Math.max(15, Math.min(720, customReminderMin)),
                      enabled: true,
                    })
                  }
                  className="min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] cursor-pointer"
                >
                  {isAr ? 'تطبيق الفترة المخصصة' : 'Apply custom'}
                </button>
              </div>
            </div>

            {/* Content Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-subtle)] cursor-pointer">
                <span>{isAr ? 'تضمين آيات قرآنية موثقة' : 'Include verified Quran verses'}</span>
                <input
                  type="checkbox"
                  checked={dhikrPrefs.includeQuranVerses}
                  onChange={(e) => updateDhikrPrefs({ includeQuranVerses: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-subtle)] cursor-pointer">
                <span>{isAr ? 'تضمين الأذكار والتسبيح' : 'Include verified Azkar & Dhikr'}</span>
                <input
                  type="checkbox"
                  checked={dhikrPrefs.includeAzkar}
                  onChange={(e) => updateDhikrPrefs({ includeAzkar: e.target.checked })}
                />
              </label>
            </div>

            {/* Quiet Hours Integration */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5 text-xs">
              <label className="flex items-center justify-between font-semibold cursor-pointer">
                <span>
                  {isAr ? 'احترام ساعات الهدوء (عدم الإزعاج أثناء النوم)' : 'Quiet hours (pause reminders while sleeping)'}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(vault.settings.notifications.quietHoursEnabled)}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        notifications: {
                          ...prev.settings.notifications,
                          quietHoursEnabled: e.target.checked,
                        },
                      },
                    }))
                  }
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span style={{ color: 'var(--ink-muted)' }}>{isAr ? 'من' : 'Quiet start'}</span>
                  <input
                    type="time"
                    value={vault.settings.notifications.quietStart ?? '23:00'}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          notifications: {
                            ...prev.settings.notifications,
                            quietStart: e.target.value,
                          },
                        },
                      }))
                    }
                    className="glass-input w-full px-2.5 py-1.5 text-xs tabular"
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--ink-muted)' }}>{isAr ? 'إلى' : 'Quiet end'}</span>
                  <input
                    type="time"
                    value={vault.settings.notifications.quietEnd ?? '06:00'}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          notifications: {
                            ...prev.settings.notifications,
                            quietEnd: e.target.value,
                          },
                        },
                      }))
                    }
                    className="glass-input w-full px-2.5 py-1.5 text-xs tabular"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={triggerSampleReminder}
              className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            >
              {isAr ? 'معاينة تذكير الآن' : 'Preview a verified reminder now'}
            </button>
          </div>

          <div className="lg:col-span-5 glass-card p-5 space-y-3">
            <div className="text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
              {isAr ? 'معاينة آيات التذكير الموثقة' : 'Verified Reminder Pool'}
            </div>

            {previewCard ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 space-y-2.5">
                <div className="text-xs font-bold text-emerald-500">{previewCard.title}</div>
                <div dir="rtl" className="font-quran text-2xl leading-loose text-end">
                  {previewCard.arabic}
                </div>
                <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {previewCard.english}
                </div>
                <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                  {previewCard.ref}
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              {VERIFIED_QURAN_REMINDERS.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl bg-[var(--surface-subtle)] space-y-1"
                >
                  <div dir="rtl" className="font-quran text-xl text-end leading-relaxed">
                    {v.arabic}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    {v.english}
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-500">
                    Surah {v.surahEn} ({v.ayahRef})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Hifz Portion Modal */}
      <Modal
        open={modalOpen}
        title={t.quran.addHifz}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddHifz} className="space-y-3">
          <select
            className="glass-input w-full px-3 py-2 text-sm"
            value={surahNum}
            onChange={(e) => setSurahNum(Number(e.target.value))}
          >
            {SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.nameEn} — {s.nameAr} ({s.ayahs} ayahs)
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs">
              From Ayah
              <input
                type="number"
                min={1}
                className="glass-input w-full px-2 py-1.5 mt-1 tabular"
                value={fromAyah}
                onChange={(e) => setFromAyah(Number(e.target.value))}
              />
            </label>
            <label className="text-xs">
              To Ayah
              <input
                type="number"
                min={1}
                className="glass-input w-full px-2 py-1.5 mt-1 tabular"
                value={toAyah}
                onChange={(e) => setToAyah(Number(e.target.value))}
              />
            </label>
            <label className="text-xs">
              Target Reps
              <input
                type="number"
                min={1}
                max={100}
                className="glass-input w-full px-2 py-1.5 mt-1 tabular"
                value={targetReps}
                onChange={(e) => setTargetReps(Number(e.target.value))}
              />
            </label>
          </div>
          <select
            className="glass-input w-full px-3 py-2 text-xs"
            value={stage}
            onChange={(e) => setStage(e.target.value as HifzStage)}
          >
            <option value="sabaq">{t.quran.sabaq}</option>
            <option value="sabqi">{t.quran.sabqi}</option>
            <option value="manzil">{t.quran.manzil}</option>
          </select>
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-xs"
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
          >
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
