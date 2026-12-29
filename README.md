# Daylight Planner

A personal, encrypted, always-running Windows desktop planner combining a sleek frosted-glass bento layout with dynamic seasonal & occasion wallpapers, live weather, prayer times, Quran reading & Hifz spaced-repetition, gym & supplement tracking, university courses & exam schedules, football matchday fixtures, and floating quick notes.

## Features

- **Light / Dark Mode + Seasonal & Occasion Wallpapers**: Auto-switches across **Spring, Summer, Autumn, Winter** plus **Ramadan, Eid, and Christmas/New Year** (with manual preview override in Settings and subtle GPU-light ambient particles synced to season & live weather). Overall design stays clean, modern, and neutral.
- **English / Arabic (RTL) Toggle**: Instant one-click flip in the top bar across every screen, plus bilingual Quran metadata and text.
- **Standalone Windows Desktop App (No Browser Needed)**:
  - Dedicated Desktop & Start Menu shortcut (`Daylight Planner.lnk`) with custom icon
  - Stays running quietly in the System Tray when closed
  - Global **`Ctrl+Alt+N`** hotkey summons an always-on-top **Quick Pop-up Note** anywhere on Windows
  - Native Windows notifications for prayers, vitamins/medications, classes, exams, and hydration
- **Security & One-Click Rollback**:
  - Master password (`scrypt` salted hash + exponential rate limiting) + optional 4–6 digit Quick Unlock PIN
  - Local vault encrypted at rest with **AES-256-GCM** (atomic temp-write persistence)
  - Auto-lock idle timer + instant `Ctrl+L` lock
  - Timestamped encrypted **Restore Points** with automatic pre-restore safety snapshots + encrypted backup export/import + JSON export
- **Personal Modules**:
  - **Today Bento Dashboard**: greeting, Gregorian + optional Hijri date, live Open-Meteo weather, daily score ring, next prayer countdown, Clear Your Head brain-dump router, animated liquid-fill water glass, 7-day sleep chart, pastel habit cards with streak dots, vitamins/supplements/medications checklist, big football matches, classes/next exam countdown, Quran quick card, One Line a Day journal
  - **Week & Calendar**: drag-and-drop time-blocking grid + monthly calendar + Week in Numbers summary
  - **Health & Training**: weekly gym split, workout logger with rest timer, water & sleep charts, vitamins/supplements/medications manager (with stock alerts & reminders), and custom extra daily trackers
  - **Courses & Exams**: course schedules, attendance tracker (`+P` / `+A`), exam schedule with revision topics checklist & live countdowns
  - **Quran & Hifz**: daily Wird (604-page tracker), SM-2 spaced repetition memorization (`Sabaq` / `Sabqi` / `Manzil`) with repetition counter, full offline 114-surah catalog, and cached bilingual Surah reader
  - **Football Matchday**: live fixtures from European leagues, UEFA Champions League, CAF Champions League, CAF Confederation Cup, AFCON, Saudi Pro League, AFC Champions League, and FIFA international matches (with favorite clubs & Big Matches filter)

## Scripts

```bash
npm install
npm run icon       # Generates assets/daylight.png & assets/daylight.ico
npm run build      # Builds renderer (Vite) & Electron main process (tsc)
npm run shortcut   # Creates Desktop & Start Menu shortcuts (no browser needed)
npm run launch     # Launches standalone Daylight Planner window
npm run typecheck  # Runs strict TypeScript checks
```

## Privacy & Git

Your encrypted planner vault (`vault.enc`), authentication metadata (`auth.json`), snapshots, and offline API caches are stored outside the repository inside Electron's `%APPDATA%/Daylight Planner/vault` folder and are also excluded via `.gitignore`.
