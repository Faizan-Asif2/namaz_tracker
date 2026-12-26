# Module 3: Prayer tracking

## Purpose

Let each user record their 5 daily prayers as `on_time`, `late`, `qada`, or `excused`, show unmarked past prayers as `missed` (never future prayers), undo accidental marks, explore a history calendar, and guarantee strict privacy so every user can only read and change their own data.

## Completed steps

- [x] **Step 1:** Prayer log table (`PrayerLog` model and Prisma migration)
- [ ] **Step 2:** Mark as on time, late, qada, or excused (unmarked past shows as missed)
- [ ] **Step 3:** Undo a wrong mark
- [ ] **Step 4:** History calendar
- [ ] **Step 5:** A user can only read and change their own data

## File list

- `server/prisma/schema.prisma` — Defines `PrayerName`, `PrayerStatus`, and `PrayerLog` with `@@unique([userId, date, prayer])`.
- `server/prisma/migrations/20261226095628_add_prayer_log_table/migration.sql` — SQL migration creating the enums and `PrayerLog` table.
- `server/src/modules/tracking/prayerLog.model.test.js` — Real PostgreSQL tests for defaults, uniqueness, enums, and cascade delete.

## Data flow

```mermaid
flowchart LR
    S["schema.prisma\n(PrayerName, PrayerStatus, PrayerLog)"] --> M1["prisma migrate dev\n(namaz_tracker)"]
    S --> M2["prisma migrate deploy\n(namaz_tracker_test)"]
    S --> G["prisma generate\n(@prisma/client)"]
```

## API endpoints

None yet. (Marking and reading daily status endpoints come in Step 2.)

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
