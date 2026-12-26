# Module 3: Prayer tracking

## Purpose

Let each user record their 5 daily prayers as `on_time`, `late`, `qada`, or `excused`, show unmarked past prayers as `missed` (never future prayers), undo accidental marks, explore a history calendar, and guarantee strict privacy so every user can only read and change their own data.

## Completed steps

- [x] **Step 1:** Prayer log table (`PrayerLog` model and Prisma migration)
- [x] **Step 2:** Mark as on time, late, qada, or excused (unmarked past shows as missed)
- [x] **Step 3:** Undo a wrong mark
- [x] **Step 4a:** History calendar backend API (`GET /api/tracking/history`)
- [x] **Step 4b:** Yearly prayer contribution heatmap UI (Option B Section 8.4)
- [x] **Step 5:** A user can only read and change their own data

## File list

- `server/prisma/schema.prisma` — Defines `PrayerName`, `PrayerStatus`, and `PrayerLog` with `@@unique([userId, date, prayer])`.
- `server/prisma/migrations/20261226095628_add_prayer_log_table/migration.sql` — SQL migration creating the enums and `PrayerLog` table.
- `server/src/modules/tracking/prayerLog.model.test.js` — Real PostgreSQL tests for defaults, uniqueness, enums, and cascade delete.
- `server/src/modules/tracking/tracking.service.js` — Pure helpers `resolveDisplayStatus` (derives `missed`/`due`/`upcoming`) and `buildDaySummary`.
- `server/src/modules/tracking/tracking.routes.js` — Protected `GET /api/tracking/day` and `PUT /api/tracking/logs` (`upsert`, rejects future dates & `'missed'`).
- `server/src/modules/tracking/tracking.test.js` — Fake-clock tests for upsert, derived statuses, summary counts, validation, auth, and user isolation.
- `server/src/modules/tracking/undo.test.js` — Tests undoing marks, repeat undo `404`, invalid params `400`, auth `401`, and user isolation.
- `server/src/modules/tracking/history.test.js` — Tests date ranges, separate counts, past `missed` vs future `not_due`, 365-day default, invalid ranges, auth, and isolation.
- `server/src/app.js` — Mounts `trackingRoutes` at `/api/tracking`.
- `client/src/modules/tracking/heatmapUtils.js` — Groups daily records into ~52 weekly columns, defines non-color status badges (`STATUS_META`), and provides clearly labeled preview data for logged-out viewing.
- `client/src/modules/tracking/YearlyHeatmap.jsx` — Accessible 52-week contribution heatmap with legend and click-to-expand inline details panel below the grid (no modal/drawer).
- `client/src/modules/tracking/YearlyHeatmap.test.jsx` — RTL tests for grid/legend, inline panel, separate summary wording, future `Not yet due`, and Enter key access.
- `client/src/App.jsx` — Loads real `/api/tracking/history` when logged in or clearly badged preview while logged out.
- `server/src/modules/tracking/isolation.test.js` — Cross-user IDOR and forged-cookie security tests across all 11 protected endpoints.

## Data flow

```mermaid
flowchart LR
    S["schema.prisma\n(PrayerName, PrayerStatus, PrayerLog)"] --> M1["prisma migrate dev\n(namaz_tracker)"]
    S --> M2["prisma migrate deploy\n(namaz_tracker_test)"]
    S --> G["prisma generate\n(@prisma/client)"]
```

## API endpoints

| Method | Path | Response | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/tracking/day?date=YYYY-MM-DD` | `200 { date, prayers, summary }`, `400`, `401`, or `500` | Combines calculated windows with user's marks; derives `missed`/`due`/`upcoming` |
| `PUT` | `/api/tracking/logs` | `200 { log }`, `400`, `401`, or `500` | Upserts `on_time`, `late`, `qada`, or `excused` for the logged-in user (no future dates) |
| `DELETE` | `/api/tracking/logs/:date/:prayer` | `200`, `400`, `401`, `404`, or `500` | Undoes a wrong mark for the logged-in user only |
| `GET` | `/api/tracking/history?from=&to=` | `200 { from, to, timeZone, days }`, `400`, `401`, or `500` | Per-day 5-prayer history (default 365 days, max 366) with on-time heatmap level `0–4` |

## Database tables

### `PrayerLog`
- `id` — Unique string ID (`cuid`)
- `userId` — Foreign key to `User.id` (`onDelete: Cascade`)
- `date` — `"YYYY-MM-DD"` in the user's own time zone
- `prayer` — Enum: `fajr`, `dhuhr`, `asr`, `maghrib`, `isha`
- `status` — Enum: `on_time`, `late`, `qada`, `excused` (`missed` is calculated on read, never stored)
- `markedAt` / `updatedAt` — Automatic timestamps
- Unique constraint: `(userId, date, prayer)`
- Index: `(userId, date)`

## How to test

```bash
npm --prefix server test
npm --prefix client test
```

## Common errors

- **Unique rule violation (`P2002`):** PostgreSQL blocks a second row for the same user, date, and prayer (in Step 2 we'll use `upsert` so updating a mark edits that single row cleanly!).
- **Trying to store `missed`:** Rejected by the `PrayerStatus` enum because `missed` is derived when reading unmarked past prayers.

## What I learned

- Keeping `missed` out of the database avoids fake rows for future or forgotten days.
- Storing `date` as a `"YYYY-MM-DD"` string in the user's own time zone prevents UTC midnight from shifting a prayer onto the wrong calendar day.
- `@@unique([userId, date, prayer])` lets PostgreSQL itself guarantee one record per prayer per day.
- Using Prisma `upsert` means changing a prayer's status cleanly updates the same row without throwing duplicate errors.
- Deriving `missed`, `due`, and `upcoming` on read guarantees future prayers are never shown as missed.
- Using `deleteMany` scoped to `userId: req.user.id` guarantees one user can never delete another user's mark and handles double-clicks cleanly with `404`.
- Expanding heatmap day details inline below the grid (using `<button>` squares with `aria-label` and `aria-pressed`) keeps it mobile-friendly, keyboard-accessible, and faithful to Section 8.4.
