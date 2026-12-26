# Progress Tracker

## Current position

- **Module:** 4 — Streaks
- **Step:** 2 — Per-prayer streaks and a full-day streak
- **Status:** Complete (waiting for user's answers to check questions and `NEXT` to start Step 3)

## What is done

- [x] **Module 0, Step 1:** Initialized git repo, created folder structure, saved `assets/ui-design-option-b.jpg`, created `.gitignore`, `AGENTS.md`, `docs/PROJECT_SPEC.md`, `docs/PROGRESS.md`, `docs/CHANGELOG.md`, `docs/BACKLOG.md`, `docs/modules/00-foundation/README.md`, and root `README.md`.
- [x] **Module 0, Step 2:** Created Express backend (`server/`) with `GET /api/health`, clean JSON 404 fallback, `.env.example`, and 3 passing Vitest + Supertest tests (using a fake clock).
- [x] **Module 0, Step 3:** Created React + Vite + Tailwind CSS frontend (`client/`) with Vite `/api` dev proxy, Arabic wordmark **تَطْمَئِنُّ الْقُلُوبُ**, `HealthStatus` component (loading/connected/error + Retry + `AbortController`), and 4 passing React Testing Library tests.
- [x] **Module 0, Step 4:** Added Prisma (`prisma`, `@prisma/client`) pointing at local PostgreSQL, shared `prisma.js` helper, `GET /api/health/db` route, automatic switch to `TEST_DATABASE_URL` during tests, and 6 passing backend tests (plus 4 passing frontend tests).
- [x] **Module 1, Step 1:** Added `User` model to `schema.prisma`, created migration `20261225104510_create_user_table`, applied it to both `namaz_tracker` and `namaz_tracker_test`, created Module 1 README, and added 3 passing `User` model tests (13/13 total tests passing).
- [x] **Module 1, Step 2:** Added `POST /api/auth/signup` with `zod` validation (email lowercased, password spaces preserved), `bcryptjs` password hashing (12 rounds), safe `select` hiding `passwordHash`, `409` duplicate handling, and 5 passing tests (18/18 total tests passing).
- [x] **Module 1, Step 3:** Added `EmailVerificationToken` table & migration `20261225121000_add_email_verification_token`, SHA-256 token hashing, 24h expiry, atomic single-use verification via `POST /api/auth/verify-email`, safe `POST /api/auth/resend-verification`, `fileParallelism: false` in Vitest, and 5 passing tests (23/23 total tests passing).
- [x] **Module 1, Step 4:** Added `cookie-parser`, `Session` table & migration `20261225122301_add_session_table`, `session.service.js` (hashed DB sessions, `HttpOnly` + `SameSite=Lax` + prod `Secure` cookie, reusable `requireAuth` guard), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, and 6 passing tests (29/29 total tests passing).
- [x] **Module 1, Step 5:** Added `PasswordResetToken` table & migration `20261226083428_add_password_reset_token`, 1-hour single-use hashed reset links, `POST /api/auth/forgot-password` (same safe reply), `POST /api/auth/reset-password` (updates password hash + deletes all old sessions in one transaction), and 5 passing tests (34/34 total tests passing).
- [x] **Module 1, Step 6:** Added E.164 phone format validation (`E164_PHONE_REGEX`), optional `phoneNumber` on signup, protected `PATCH /api/auth/phone` (resets `phoneVerified` to `false` on change/clear, format-only check), backlog note for optional WhatsApp Business API / SMS OTP, and 4 passing tests (38/38 total tests passing).
- [x] **Module 2, Step 1:** Added browser geolocation helper (`getBrowserLocation`), Open-Meteo manual city search fallback (`searchCities`), `LocationPicker` component in `App.jsx`, Module 2 README, and 6 passing React Testing Library tests (44/44 total tests passing).
- [x] **Module 2, Step 2:** Added optional location columns (`latitude`, `longitude`, `timeZone`, `locationLabel`, `countryCode`) to `User` via migration `20261226091437_add_user_location`, protected `GET/PUT /api/prayer/location` with built-in IANA time zone validation, and 5 passing tests (49/49 total tests passing).
- [x] **Module 2, Step 3:** Added `calculationMethod`, `asrSchool`, and `ishaEndPreference` via migration `20261226092302_add_prayer_settings`, country-aware defaults (Pakistan: `Karachi` + `Hanafi` + `midnight`), protected `GET/PUT /api/prayer/settings` with Isha explanation, and 5 passing tests (54/54 total tests passing).
- [x] **Module 2, Step 4:** Installed `adhan`, added `prayerTimes.service.js` (exact start/end rules, Islamic midnight vs Fajr, high-latitude rule, Hijri date), `GET /api/prayer/times`, public `GET /api/prayer/preview`, UI date picker + 5-prayer preview table in `App.jsx`, and 5 passing tests (59/59 total tests passing).
- [x] **Module 2, Step 5:** Built Option B–inspired `TodayPrayerScreen` with live 1-second countdown (switches to tomorrow's real Fajr after Isha), 5 individual prayer cards with text+icon status badges (`Now`/`Upcoming`/`Ended`), date picker, and 4 passing fake-clock tests (63/63 total tests passing).
- [x] **Module 2, Step 6:** Added `prayerTimes.edgeCases.test.js` covering Makkah/New York/Tokyo/Sydney, Northern vs Southern hemisphere seasons, London spring-forward & New York fall-back DST, Oslo & Reykjavik high latitudes, leap days, and New Year rollover (69/69 total tests passing).
- [x] **Module 3, Step 1:** Added `PrayerName` & `PrayerStatus` enums (`missed` intentionally not stored) and `PrayerLog` table via migration `20261226095628_add_prayer_log_table` with `@@unique([userId, date, prayer])`, Module 3 README, and 5 passing tests (74/74 total tests passing).
- [x] **Module 3, Step 2:** Added `tracking.service.js` (`resolveDisplayStatus`, `buildDaySummary`), protected `GET /api/tracking/day` & `PUT /api/tracking/logs` (`upsert`, blocks future dates & `'missed'`), and 5 passing fake-clock tests (79/79 total tests passing).
- [x] **Module 3, Step 3:** Added protected `DELETE /api/tracking/logs/:date/:prayer` (`deleteMany` scoped to `req.user.id`, safe `404` on repeat/missing) and 4 passing tests (83/83 total tests passing).
- [x] **Module 3, Step 4a:** Added `buildHistoryDays` and protected `GET /api/tracking/history?from=&to=` (defaults to 365 days, max 366, separate counts, past `missed` vs future `not_due`, on-time heatmap `level` 0–4) with 4 passing tests (87/87 total tests passing).
- [x] **Module 3, Step 4b:** Built Option B 52-week `YearlyHeatmap` component (month/weekday labels, legend, mobile horizontal scroll, keyboard-accessible squares, inline below-heatmap 5-prayer details panel, honest on-time summary) and 4 passing RTL tests (91/91 total tests passing).
- [x] **Module 3, Step 5:** Added `isolation.test.js` proving spoofed `userId` and forged cookies cannot read or edit another user's prayers, excused records, location, settings, or phone across all 11 protected endpoints (96/96 total tests passing).
- [x] **Module 4, Step 1:** Wrote and got approval for the gentle streak rules in `docs/modules/04-streaks/README.md` (only `on_time` counts, today grace rule, Isha anchored to start date, private excused pause, 1 freeze per 30 complete days, zero-shame messages).
- [x] **Module 4, Step 2:** Added `streaks.service.js` (per-prayer + full-day streaks, today grace rule, excused pause, gentle messages), protected `GET /api/streaks`, and 5 passing fake-clock tests (101/101 total tests passing).

## What is left in Module 4

- [ ] **Step 3:** Excused mode (pauses streak, private to the user)
- [ ] **Step 4:** One earned "streak freeze" per 30 complete days
- [ ] **Step 5:** Qada is recorded but does not count as on time
- [ ] **Step 6:** Tests for midnight, Isha after midnight, and time zone changes

## Active detours (`CHANGE:` bookmarks)

None.
