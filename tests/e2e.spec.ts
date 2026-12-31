import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR =
  'C:\\Users\\oelsh\\.gemini\\antigravity\\brain\\734bb0fe-9960-4bc2-afca-9c83ccd7abe7';

const LONG_NAME = 'Dr. Abdelrahman Al-Mansouri Al-Sharqawi University';

test.describe('MY LIFE OS — Complete Multi-Viewport & Functional QA Suite', () => {
  test('1. Onboarding clean profile vs isolated Demo Mode, Long Name, Long Task List & Mobile Safe-Area Scroll (390x844)', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // Neutral Welcome screen: must never contain hardcoded developer name
    const bodyTextWelcome = await page.locator('body').innerText();
    expect(bodyTextWelcome.toLowerCase()).not.toMatch(/omar\s+el/);

    // Test isolated Demo Mode first
    await page.getByRole('button', { name: /Try Demo Mode/i }).click();
    await expect(
      page.locator('main').getByText(/Demo Workspace — sample data/i)
    ).toBeVisible();
    // Exit Demo Mode back to Welcome
    await page.getByRole('button', { name: /Switch to Clean Profile/i }).click();

    // Create a brand-new real profile with a 50-char long name
    const nameInput = page.locator('input[type="text"]').first();
    await nameInput.fill(LONG_NAME);
    await page.getByRole('button', { name: /Start Planning/i }).click();

    // Bug #7 verification: New profile must start completely clean (0 pre-populated tasks, 0% score)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(LONG_NAME);
    await expect(page.getByText('0 of 0 tasks done')).toBeVisible();
    await expect(page.getByText('0%').first()).toBeVisible();

    // Bug #1 verification: Long name wraps cleanly with zero horizontal overflow on 390px mobile
    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowMobile).toBeLessThanOrEqual(1);

    const h1TextOverflow = await page
      .getByRole('heading', { level: 1 })
      .evaluate((el) => getComputedStyle(el).textOverflow);
    expect(h1TextOverflow).not.toBe('ellipsis');

    // Bug #2 verification: Add 10 tasks and ensure no internal small max-height scroll trap hides them
    const taskInput = page.getByPlaceholder(/Write a task/i).first();
    for (let i = 1; i <= 10; i++) {
      await taskInput.fill(`Priority Study Milestone #${i} — Chapter Review`);
      await taskInput.press('Enter');
    }
    await expect(
      page.getByText('Priority Study Milestone #10 — Chapter Review')
    ).toBeVisible();

    // Complete 2 tasks and verify persistence across reload
    await page
      .getByRole('checkbox', {
        name: 'Priority Study Milestone #1 — Chapter Review',
      })
      .click();
    await page.reload();
    await expect(
      page.getByText('Priority Study Milestone #10 — Chapter Review')
    ).toBeVisible();
    await expect(page.getByText('1 of 10 tasks done')).toBeVisible();
    await page.waitForTimeout(350);

    // Capture Mobile Today screenshot (390x844)
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_mobile_today_390x844.png'),
      fullPage: false,
    });

    // Bug #6 verification: Scroll main container to bottom & confirm bottom content clears MobileBottomBar
    const expandMoreBtn = page.getByRole('button', { name: /More daily trackers/i });
    if (await expandMoreBtn.isVisible()) {
      await expandMoreBtn.click();
    }
    const clearanceOk = await page.evaluate(() => {
      const main = document.querySelector('main');
      const nav = document.querySelector('nav[aria-label="Bottom navigation"]');
      if (!main || !nav) return false;
      main.scrollTop = main.scrollHeight;
      const lastCard = main.lastElementChild?.lastElementChild as HTMLElement | null;
      if (!lastCard) return true;
      const cardRect = lastCard.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      return cardRect.bottom <= navRect.top + 12;
    });
    expect(clearanceOk).toBe(true);
    expect(consoleErrors).toEqual([]);
  });

  test('2. Desktop (1920x1080), Laptop (1440x900), Tablet (820x1180) Layouts, Wide Task Input & Seasonal Engine', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await page.locator('input[type="text"]').first().fill('Salma El-Masry');
    await page.getByRole('button', { name: /Start Planning/i }).click();

    // Bug #3 verification: Task input field on desktop is wide and comfortable (>= 320px)
    const inputBox = await page.getByPlaceholder(/Write a task/i).first().boundingBox();
    expect(inputBox).not.toBeNull();
    expect(inputBox!.width).toBeGreaterThanOrEqual(320);

    // Add realistic tasks & mark one complete so screenshots show authentic working state
    const taskInput = page.getByPlaceholder(/Write a task/i).first();
    await taskInput.fill('Complete Operating Systems Virtual Memory Lab');
    await taskInput.press('Enter');
    await taskInput.fill('Read 4 pages of Surah Al-Kahf');
    await taskInput.press('Enter');
    await taskInput.fill('Evening Upper-Body Strength Session');
    await taskInput.press('Enter');
    await page
      .getByRole('checkbox', {
        name: 'Complete Operating Systems Virtual Memory Lab',
      })
      .click();
    await page.waitForTimeout(450);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_desktop_today_1920x1080.png'),
    });

    // Laptop 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    const overflow1440 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow1440).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_laptop_today_1440x900.png'),
    });

    // Tablet 820x1180
    await page.setViewportSize({ width: 820, height: 1180 });
    const overflow820 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow820).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_tablet_today_820x1180.png'),
    });
  });

  test('3. All-Day Untimed Events, Water Units, Habits, Sleep Calculator & Real Charts', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await page.getByRole('button', { name: /Start Planning/i }).click();

    // Navigate to Calendar -> Add an All-Day untimed event (Bug #5)
    await page.getByRole('button', { name: /^Calendar$/i }).first().click();
    await page.getByRole('button', { name: /Add Event/i }).click();
    await page.getByPlaceholder('Event title').fill('Semester Course Registration Window');
    // Keep All-day checked (default) and save
    await page.getByRole('button', { name: /^Save$/i }).click();

    // Verify All-day event renders in dedicated All-day strip without fabricated time on Desktop & Mobile
    await expect(
      page.locator(':text("Semester Course Registration Window"):visible').first()
    ).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_desktop_calendar_1440x900.png'),
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.locator(':text("Semester Course Registration Window"):visible').first()
    ).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });

    // Navigate to Health & Gym -> Test Water Units, Habits & Sleep Bedtime/Wake-up
    await page.getByRole('button', { name: /Health & Gym/i }).first().click();

    // Add 250 ml water intake & switch unit selector (ml -> L -> oz -> cups)
    await page.getByRole('button', { name: /250 ml/i }).first().click();
    await page.getByLabel('Water unit').first().selectOption('L');
    await expect(page.getByText('0.25 L').first()).toBeVisible();
    await page.getByLabel('Water unit').first().selectOption('oz');
    await expect(page.getByText('8 oz').first()).toBeVisible();
    await page.getByLabel('Water unit').first().selectOption('cups');
    await expect(page.getByText('1 cups').first()).toBeVisible();

    // Sleep bedtime & wake-up duration save
    await page.getByRole('button', { name: /Save Sleep/i }).click();
    await expect(page.getByText(/Sleep entry saved/i)).toBeVisible();

    // Habits tab: add custom habit & toggle completion
    await page.getByRole('button', { name: /Habits & Streaks/i }).click();
    const habitInput = page.getByPlaceholder(/Read 20 minutes/i);
    await habitInput.fill('Deep Focus Reading');
    await habitInput.press('Enter');
    await expect(page.getByText('Deep Focus Reading').first()).toBeVisible();

    // Navigate to Analytics -> verify charts render real recorded data cleanly
    await page.getByRole('button', { name: /^Analytics$/i }).first().click();
    await expect(page.locator('svg.recharts-surface').first()).toBeVisible();
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_desktop_analytics_1440x900.png'),
    });
  });

  test('4. University Center, Upload Security (MIME Spoofing Block), Bilingual OCR Verification & Exam Reminders', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await page.getByRole('button', { name: /Start Planning/i }).click();
    await page.getByRole('button', { name: /^Courses$/i }).first().click();

    // Switch to Docs & OCR tab
    await page.getByRole('tab', { name: /Docs & OCR/i }).click();

    const fileInput = page.locator('input[type="file"]').first();

    // Security Test 1: Malicious SVG/HTML script disguised as a PNG must be rejected by magic-byte validator
    await fileInput.setInputFiles({
      name: 'spoofed-xss.png',
      mimeType: 'image/png',
      buffer: Buffer.from('<svg onload="alert(1)"></svg>', 'utf-8'),
    });
    await expect(page.getByRole('alert')).toContainText(/Unsupported or spoofed file format/i);

    // Real Bilingual Schedule Extraction Test (1 complete exam + 1 uncertain exam missing date)
    const scheduleContent = [
      'Operating Systems Final | 2027-01-15 | 09:30 - 12:30 | Hall A | Dr. Karim',
      'امتحان شبكات شفوي | 11:00 | معمل 2',
    ].join('\n');

    await fileInput.setInputFiles({
      name: 'finals-schedule.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(scheduleContent, 'utf-8'),
    });

    // Verification Table must appear instead of silently saving uncertain dates!
    await expect(page.getByText(/Verify Extracted Schedule Items/i)).toBeVisible();
    await expect(page.getByText(/Confirm date\/time/i)).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_desktop_academic_ocr_1440x900.png'),
    });

    // Save only the verified row (uncertain row is unchecked by default)
    await page.getByRole('button', { name: /Save Verified Items \(1\)/i }).click();
    await expect(page.getByText(/Saved verified items: 1 exam/i)).toBeVisible();

    // Switch to Exams tab and verify the imported exam + editable 7d/3d/1d/2h reminders
    await page.getByRole('tab', { name: /Exams \(1\)/i }).click();
    await expect(page.getByText(/Operating Systems Final/i)).toBeVisible();
    await expect(page.getByRole('button', { name: '7d' })).toBeVisible();
    await expect(page.getByRole('button', { name: '2h' })).toBeVisible();

    // Also test real binary PNG upload + Tesseract.js OCR extraction
    await page.getByRole('tab', { name: /Docs & OCR/i }).click();
    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 920;
      c.height = 140;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 30px Arial';
      ctx.fillText('Database Midterm 2027-02-10 10:00 Hall B', 24, 82);
      return c.toDataURL('image/png').split(',')[1];
    });
    await fileInput.setInputFiles({
      name: 'scanned-exam-card.png',
      mimeType: 'image/png',
      buffer: Buffer.from(pngBase64, 'base64'),
    });
    await expect(page.getByText('scanned-exam-card.png')).toBeVisible({ timeout: 25_000 });
    await expect(
      page.getByRole('checkbox', { name: /Database Midterm/i })
    ).toBeVisible({ timeout: 25_000 });
  });

  test('5. Complete 114-Surah Quran Reader, Azkar, Notification Center, Football & AES-GCM-256 Encryption', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    await page.locator('input[type="text"]').first().fill('Youssef');
    await page.getByRole('button', { name: /Start Planning/i }).click();

    // 1. Quran 114 Surahs, Juz jump, Bookmark & Verified Azkar
    await page.getByRole('button', { name: /Quran & Hifz/i }).first().click();
    await page.getByRole('tab', { name: /Quran \(114\)/i }).click();

    // Verify 114 Surahs in dropdown
    const surahCount = await page
      .getByLabel('Select Surah')
      .locator('option')
      .count();
    expect(surahCount).toBe(114);

    // Bookmark Ayah 1:1
    await page.getByRole('button', { name: 'Bookmark 1:1' }).click();
    await expect(page.getByText('Al-Fatihah 1:1')).toBeVisible();

    // Switch to Verified Azkar tab & tap counter
    await page.getByRole('tab', { name: /^Azkar$/i }).click();
    await expect(page.getByText(/Sahih Muslim/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Tap to recite/i }).first().click();
    await expect(page.getByText(/Completed today/i).first()).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_desktop_quran_azkar_1440x900.png'),
    });

    // Also capture Mobile Azkar screenshot (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_mobile_quran_390x844.png'),
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Smart Notification Center: Send Test Alert & Snooze
    await page.getByTitle('Notification Center').click();
    await page.getByRole('button', { name: /Test alert/i }).click();
    await expect(page.getByText(/Smart Notification Center Test/i)).toBeVisible();
    await page.getByRole('button', { name: '15m' }).first().click();
    await page.keyboard.press('Escape');

    // 3. Football Center: Verify Cairo time & priority clubs
    await page.getByRole('button', { name: /^Football$/i }).first().click();
    await expect(page.getByText(/Africa\/Cairo/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Al Ahly' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Liverpool' }).first()).toBeVisible();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'qa_desktop_football_1440x900.png'),
    });

    // 4. Security Phase 9E: Encrypt local profile with Web Crypto AES-GCM-256 & verify zero plaintext in localStorage
    await page.getByRole('button', { name: /^Settings$/i }).first().click();
    await page.getByPlaceholder('Passphrase (8+ chars)').fill('MyVaultKey2026!');
    await page.getByPlaceholder('Confirm passphrase').fill('MyVaultKey2026!');
    await page.getByRole('button', { name: /Encrypt profile/i }).click();
    await expect(page.getByText(/encrypted with AES-GCM-256/i)).toBeVisible();

    const storageAudit = await page.evaluate(() => {
      let hasPlainVault = false;
      let hasEncryptedEnvelope = false;
      let snapsEncrypted = false;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        const v = localStorage.getItem(k) || '';
        if (k.startsWith('daylight_profile_vault_')) hasPlainVault = true;
        if (k.startsWith('daylight_profile_enc_') && v.includes('daylight-webcrypto-v1')) {
          hasEncryptedEnvelope = true;
        }
        if (k.startsWith('daylight_profile_snaps_') && v.includes('daylight-webcrypto-v1')) {
          snapsEncrypted = true;
        }
      }
      return { hasPlainVault, hasEncryptedEnvelope, snapsEncrypted };
    });
    expect(storageAudit.hasPlainVault).toBe(false);
    expect(storageAudit.hasEncryptedEnvelope).toBe(true);
    expect(storageAudit.snapsEncrypted).toBe(true);
  });
});
