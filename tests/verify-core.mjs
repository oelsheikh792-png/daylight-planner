// Self-contained verification suite for MY LIFE OS core security, clean defaults,
// unified scoring, Azkar/Quran integrity, rollback, prayer fallback & seasonal theming.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { SecurityManager } = require('../dist-main/main/security.js');
const { VaultStore } = require('../dist-main/main/store.js');
const { calculateOfflinePrayers } = require('../dist-main/main/prayerFallback.js');
const { resolveSeason } = require('../dist-main/shared/themes.js');
const { SURAHS, getJuzForPage } = require('../dist-main/shared/surahs.js');
const { createDefaultVault, createDemoVault, todayKey } = require('../dist-main/shared/defaults.js');
const { detectScheduleConflicts } = require('../dist-main/shared/conflicts.js');
const { computeDailyScore } = require('../dist-main/shared/scoring.js');
const {
  AZKAR_CATEGORIES,
  VERIFIED_AZKAR,
  OFFLINE_VERIFIED_SURAHS,
  normalizeArabicText,
  getHizbForPage,
  getFirstSurahForJuz,
  getFirstSurahForHizb,
} = require('../dist-main/shared/azkar.js');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daylight-test-'));

try {
  // 1. Auth setup, lock, wrong password rate limit, PIN unlock
  const sec = new SecurityManager(tmpDir);
  assert.equal(sec.isInitialized(), false);
  sec.setup('StrongPass123!', '2468');
  assert.equal(sec.isInitialized(), true);
  assert.equal(sec.isUnlocked(), true);

  const store = new VaultStore(tmpDir, sec);
  const v0 = store.initializeNewVault('Alex', {
    city: 'Cairo',
    country: 'Egypt',
    lat: 30.0444,
    lon: 31.2357,
    method: 5,
  });
  assert.equal(v0.profile.name, 'Alex');

  // Verify vault.enc is encrypted at rest (no plaintext "Alex")
  const rawEnc = fs.readFileSync(path.join(tmpDir, 'vault.enc'), 'utf8');
  assert.equal(rawEnc.includes('Alex'), false, 'vault.enc must NOT contain plaintext data');

  // Lock & unlock with wrong PIN fails
  sec.lock();
  store.unload();
  assert.equal(sec.isUnlocked(), false);
  assert.throws(() => sec.unlockWithPin('9999'));
  assert.equal(sec.isUnlocked(), false);

  // Unlock with valid PIN works & decrypts vault
  assert.equal(sec.unlockWithPin('2468'), true);
  const reloaded = store.load();
  assert.equal(reloaded.profile.name, 'Alex');

  // 2. Snapshot & rollback (including automatic pre-restore safety snapshot)
  const snap1 = store.createSnapshot('Before edits', 'manual');
  const edited = store.save({
    ...reloaded,
    profile: { ...reloaded.profile, name: 'ChangedName' },
  });
  assert.equal(edited.profile.name, 'ChangedName');
  const restored = store.restoreSnapshot(snap1.id);
  assert.equal(restored.profile.name, 'Alex', 'Rollback must restore original profile name');
  const snaps = store.listSnapshots();
  assert.ok(
    snaps.some((s) => s.reason === 'pre-restore'),
    'Rollback must auto-create pre-restore safety backup'
  );

  // 3. Export & Import encrypted backup bundle
  const exported = sec.exportWithPassphrase(restored, 'BackupPass99!');
  assert.equal(exported.includes('Alex'), false, 'Encrypted backup must not contain plaintext');
  const imported = sec.importWithPassphrase(exported, 'BackupPass99!');
  assert.equal(imported.profile.name, 'Alex');
  assert.throws(() => sec.importWithPassphrase(exported, 'WrongPass'));

  // 4. Offline prayer times sanity check (Cairo)
  const prayers = calculateOfflinePrayers(new Date(2026, 11, 30), 30.0444, 31.2357, 5);
  assert.match(prayers.timings.Fajr, /^\d{2}:\d{2}$/);
  assert.match(prayers.timings.Maghrib, /^\d{2}:\d{2}$/);
  assert.equal(prayers.source, 'offline-calc');

  // 5. Seasonal, Hijri occasion (Ramadan, Eid al-Fitr, Eid al-Adha, Hijri offset) & custom occasion detection
  assert.equal(resolveSeason('auto', new Date(2026, 3, 10)).season, 'spring');
  assert.equal(resolveSeason('auto', new Date(2026, 6, 10)).season, 'summer');
  assert.equal(resolveSeason('auto', new Date(2026, 9, 10)).season, 'autumn');
  assert.equal(resolveSeason('auto', new Date(2026, 11, 25)).season, 'winter');
  assert.equal(
    resolveSeason('auto', new Date(2026, 2, 1), { monthNumber: 9, day: 12 }).season,
    'ramadan'
  );
  assert.equal(
    resolveSeason('auto', new Date(2026, 2, 20), { monthNumber: 10, day: 1 }).season,
    'eid-fitr'
  );
  assert.equal(
    resolveSeason('auto', new Date(2026, 4, 27), { monthNumber: 12, day: 10 }).season,
    'eid-adha'
  );
  // Hijri +1 day offset test (Ramadan 30 + 1 -> Shawwal 1 -> eid-fitr)
  assert.equal(
    resolveSeason('auto', new Date(2026, 2, 19), { monthNumber: 9, day: 30 }, undefined, 1).season,
    'eid-fitr'
  );
  const customMatch = resolveSeason('auto', new Date(2026, 6, 14), undefined, [
    {
      id: 'c1',
      name: 'Graduation',
      greetingEn: 'Happy Graduation!',
      greetingAr: 'مبروك التخرج',
      dateMMDD: '07-14',
      theme: 'eid-fitr',
    },
  ]);
  assert.equal(customMatch.season, 'eid-fitr');
  assert.equal(customMatch.customGreetingEn, 'Happy Graduation!');

  // 6. Surah, Juz/Hizb & Verified Azkar completeness
  assert.equal(SURAHS.length, 114);
  assert.equal(getJuzForPage(1), 1);
  assert.equal(getJuzForPage(604), 30);
  assert.equal(getHizbForPage(1), 1);
  assert.equal(getHizbForPage(604), 60);
  assert.equal(getFirstSurahForJuz(1), 1);
  assert.ok(getFirstSurahForJuz(30) >= 78);
  assert.ok(getFirstSurahForHizb(60) >= 87);
  assert.equal(AZKAR_CATEGORIES.length, 10, 'All 10 Azkar categories must be defined');
  assert.ok(VERIFIED_AZKAR.length >= 25);
  for (const z of VERIFIED_AZKAR) {
    assert.ok(z.arabic.length > 5 && z.referenceEn.length > 3 && z.targetCount >= 1);
  }
  assert.ok(OFFLINE_VERIFIED_SURAHS[1].ayahs.length === 7);
  assert.equal(normalizeArabicText('ٱلْحَمْدُ لِلَّهِ'), normalizeArabicText('الحمد لله'));

  // 7. Bug #7 Fix: Clean empty new profile vs isolated Demo Vault
  const cleanVault = createDefaultVault();
  assert.equal(cleanVault.profile.name, '', 'Default vault must have empty display name');
  assert.equal(
    JSON.stringify(cleanVault).toLowerCase().includes('omar'),
    false,
    'Default vault must never contain personal developer name'
  );
  assert.equal(cleanVault.tasks.length, 0, 'New profile must have 0 pre-populated tasks');
  assert.equal(cleanVault.habits.length, 0, 'New profile must have 0 pre-populated habits');
  assert.equal(cleanVault.supplements.length, 0, 'New profile must have 0 pre-populated supplements');
  assert.equal(
    cleanVault.workoutSplits.every((d) => d.exercises.length === 0),
    true,
    'New profile must have 0 pre-populated exercises'
  );

  // Daily Score on an empty profile must be 0 (never fabricated!)
  const emptyScore = computeDailyScore(cleanVault, todayKey());
  assert.equal(emptyScore.totalPercent, 0, 'Empty profile Daily Score must be 0');
  assert.equal(emptyScore.components.length, 0);
  assert.equal(emptyScore.hasRecordedActivity, false);

  // Isolated Demo Vault check
  const demoVault = createDemoVault();
  assert.equal(demoVault.isDemo, true);
  assert.ok(demoVault.tasks.length > 0, 'Demo vault provides isolated sample tasks');

  // Unified Daily Score calculation check with real recorded data
  const dk = '2026-12-30';
  const activeVault = {
    ...cleanVault,
    settings: { ...cleanVault.settings, waterGoalMl: 2500 },
    waterLogs: { [dk]: 1250 }, // 50% of 2500ml
    tasks: [
      {
        id: 't1',
        title: 'Study OS',
        completed: true,
        isTopThree: true,
        date: dk,
        category: 'study',
        priority: 'high',
        createdAt: 1,
      },
      {
        id: 't2',
        title: 'Review Notes',
        completed: false,
        isTopThree: false,
        date: dk,
        category: 'study',
        priority: 'medium',
        createdAt: 2,
      },
    ], // 50%
  };
  const activeScore = computeDailyScore(activeVault, dk);
  assert.equal(activeScore.components.length, 2);
  assert.equal(activeScore.totalPercent, 50);

  // 8. Schedule conflict detection (timed overlaps caught; untimed all-day events ignored)
  const conflictSample = {
    ...cleanVault,
    calendarEvents: [
      {
        id: 'ev_allday',
        date: dk,
        allDay: true,
        title: 'Registration Window',
        category: 'study',
        color: '#10b981',
      },
    ],
    timeBlocks: [
      {
        id: 'b1',
        date: dk,
        startHour: 14,
        durationHours: 1.5,
        title: 'Deep Study',
        kind: 'study',
        color: '#7c3aed',
      },
      {
        id: 'b2',
        date: dk,
        startHour: 15,
        durationHours: 1,
        title: 'Gym Session',
        kind: 'gym',
        color: '#e11d48',
      },
      {
        id: 'b3',
        date: dk,
        startHour: 17,
        durationHours: 1,
        title: 'Evening Walk',
        kind: 'health',
        color: '#059669',
      },
    ],
  };
  const foundConflicts = detectScheduleConflicts(conflictSample, dk);
  assert.equal(
    foundConflicts.length,
    1,
    'Expected 1 timed overlap and 0 false conflicts from all-day event'
  );
  assert.equal(foundConflicts[0].overlapMinutes, 30);

  console.log('ALL CORE VERIFICATION CHECKS PASSED:', {
    fajrSample: prayers.timings.Fajr,
    maghribSample: prayers.timings.Maghrib,
    snapshotsCount: snaps.length,
    surahsCount: SURAHS.length,
    azkarCount: VERIFIED_AZKAR.length,
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
