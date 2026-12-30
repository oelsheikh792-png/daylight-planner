// Self-contained verification suite for Daylight core security, rollback, prayer fallback & seasonal theming.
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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daylight-test-'));

try {
  // 1. Auth setup, lock, wrong password rate limit, PIN unlock
  const sec = new SecurityManager(tmpDir);
  assert.equal(sec.isInitialized(), false);
  sec.setup('StrongPass123!', '2468');
  assert.equal(sec.isInitialized(), true);
  assert.equal(sec.isUnlocked(), true);

  const store = new VaultStore(tmpDir, sec);
  const v0 = store.initializeNewVault('Alex', { city: 'Cairo', country: 'Egypt', lat: 30.0444, lon: 31.2357, method: 5 });
  assert.equal(v0.profile.name, 'Alex');

  // Verify vault.enc is actually encrypted at rest (no plaintext "Alex" inside)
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

  // 2. Snapshot & rollback (including automatic pre-restore safety snapshot!)
  const snap1 = store.createSnapshot('Before edits', 'manual');
  const edited = store.save({ ...reloaded, profile: { ...reloaded.profile, name: 'ChangedName' } });
  assert.equal(edited.profile.name, 'ChangedName');
  const restored = store.restoreSnapshot(snap1.id);
  assert.equal(restored.profile.name, 'Alex', 'Rollback must restore original profile name');
  const snaps = store.listSnapshots();
  assert.ok(snaps.some((s) => s.reason === 'pre-restore'), 'Rollback must auto-create pre-restore safety backup');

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

  // 5. Seasonal, Hijri occasion & custom occasion auto-detection
  assert.equal(resolveSeason('auto', new Date(2026, 3, 10)).season, 'spring');
  assert.equal(resolveSeason('auto', new Date(2026, 6, 10)).season, 'summer');
  assert.equal(resolveSeason('auto', new Date(2026, 9, 10)).season, 'autumn');
  assert.equal(resolveSeason('auto', new Date(2026, 11, 25)).season, 'christmas');
  assert.equal(resolveSeason('auto', new Date(2026, 2, 1), { monthNumber: 9, day: 12 }).season, 'ramadan');
  assert.equal(resolveSeason('auto', new Date(2026, 2, 20), { monthNumber: 10, day: 1 }).season, 'eid');
  assert.equal(resolveSeason('auto', new Date(2026, 4, 27), { monthNumber: 12, day: 10 }).season, 'eid');
  const customMatch = resolveSeason('auto', new Date(2026, 6, 14), undefined, [
    { id: 'c1', name: 'Graduation', greetingEn: 'Happy Graduation!', greetingAr: 'مبروك التخرج', dateMMDD: '07-14', theme: 'eid' },
  ]);
  assert.equal(customMatch.season, 'eid');
  assert.equal(customMatch.customGreetingEn, 'Happy Graduation!');

  // 6. Surah catalog completeness
  assert.equal(SURAHS.length, 114);
  assert.equal(getJuzForPage(1), 1);
  assert.equal(getJuzForPage(604), 30);

  console.log('ALL CORE VERIFICATION CHECKS PASSED:', {
    fajrSample: prayers.timings.Fajr,
    maghribSample: prayers.timings.Maghrib,
    snapshotsCount: snaps.length,
    surahsCount: SURAHS.length,
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
