# Progress Tracker

## Current position

- **Status:** All modules (Modules 0–8) implemented, migrated, built, and verified with automated tests (**104/104 server tests** and **22/22 client tests** passing).

## Completed modules

- [x] **Module 0: Foundation** — Repo, Express health API, React + Vite + Tailwind, PostgreSQL + Prisma + separate test DB.
- [x] **Module 1: Accounts and verification** — `User`, signup validation + bcrypt, one-time email verification, `HttpOnly` sessions, forgot/reset password, E.164 phone format validation.
- [x] **Module 2: Location and prayer times** — Browser geolocation + Open-Meteo city search, saved coords/IANA time zone, calculation method & Asr school (Pakistan defaults: Karachi + Hanafi), start/end times + Islamic midnight/Fajr, Today screen + countdown, global/DST/high-latitude tests.
- [x] **Module 3: Prayer tracking** — `PrayerLog` unique per user/date/prayer, mark `on_time`/`late`/`qada`/`excused`, derived `missed`, undo, 52-week heatmap & history API, cross-user isolation tests.
- [x] **Module 4: Streaks** — Approved gentle rules, per-prayer & full-day streaks, private `ExcusedPeriod` excused mode, earned streak freezes (1 per 30 complete days), qada exclusion, midnight / Isha after midnight / time zone change tests.
- [x] **Module 5: Qibla** — `adhan` Qibla bearing + cardinal + distance API, modern Kaaba directional page, desktop degree mode, mobile live compass permission/calibration/HTTPS guidance, server & client tests.
- [x] **Module 6: Email notifications** — Single `sendEmail()` Brevo REST gateway + HTML/text templates (wired to auth emails too), every-minute `node-cron` scheduler, prayer start & pre-send-rechecked ending-soon reminders, `NotificationLog` unique key, POST-only `/confirm-prayer` & `/unsubscribe` links, failed-send logging, 300/day limit with 80% warning.
- [x] **Module 7: What makes our app different** — Optional reasons (`sleep`/`work`/`travel`/`other`) for `late`/`qada`/`missed`, weekly private insight, smart earlier reminder suggestion/apply, step-by-step comeback mode, qada recovery plan, English / Urdu (RTL) / Roman Urdu UI.
- [x] **Module 8: Security, testing and deployment** — `helmet`, `cors`, `express-rate-limit`, 100 KB JSON limit, JSON data export (no secrets), password-confirmed cascade account deletion, full Option B multi-page React UI (6 sidebar routes + dark/light themes), `server/Dockerfile`, `render.yaml`, `docs/DEPLOYMENT.md`.

## Remaining user-side setup (genuine manual actions)

See final summary for API keys, secrets, hosting setup, and real-device manual checks (real inbox delivery, live phone Qibla compass, optional Playwright E2E).

## Active detours (`CHANGE:` bookmarks)

- **Custom manual prayer reason (replaces static `Other`):**
  - **Where we were:** Modules 0–8 complete, working tree clean (`cda736e`).
  - **Done (Step 1):** Kept `Sleep`, `Work`, `Travel` shortlist options; replaced static `Other` with `Write your own...` manual input (max 200 chars, saves `reason: 'other'` + `reasonNote`/`note` for `late`/`qada`/`missed`), added EN/UR/Roman UR labels, and added `TrackerPage.test.jsx` (27/27 client tests + build passing).
  - **Left (Step 2):** Group/display actual manually typed reasons in the Top Obstacles card (`insights.service.js`, `insights.routes.js`, `HabitObstaclesCard.jsx`), run all server + client tests, log in `docs/CHANGELOG.md`, and return.
