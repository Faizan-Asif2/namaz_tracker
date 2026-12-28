# Module 4: Streaks

## Purpose

Encourage gentle, consistent prayer habits with per-prayer streaks, a full-day streak, private excused-mode pausing, and earned streak freezes (1 per 30 complete days) — always using kind, non-judgmental wording.

## Approved Streak Rules

1. **What counts as "on time"**
   - Only **`on_time`** increments a per-prayer streak or counts toward a complete full day (`5/5 on_time`).
   - **`qada`** is always recorded, **but does not count as on time** and does not extend or maintain an on-time streak.
   - **`late`** is recorded honestly, **but does not count as on time** (consistent with the heatmap's `onTime` intensity scale).

2. **Per-prayer streaks (5 separate streaks)**
   - Tracks consecutive days each prayer (`fajr`, `dhuhr`, `asr`, `maghrib`, `isha`) was marked `on_time`.
   - **Today grace rule:** An unmarked prayer on today's date whose window has not ended yet never breaks a streak.
   - **Isha after midnight rule:** Isha always belongs to the local calendar date on which Isha *began*, even if prayed after 12:00 AM before Islamic midnight / Fajr.

3. **Full-day streak**
   - A **complete day** is a day where all 5 prayers are marked **`on_time`**.
   - **Today grace rule:** Today never breaks the full-day streak until the day finishes (or a prayer is missed/ended).

4. **Excused mode (private pause)**
   - Marking a prayer **`excused`** or turning on private **Excused mode** (`ExcusedPeriod`) **pauses** the streak: it neither adds `+1` nor breaks the streak.
   - Strictly private to the user — never shared publicly or printed in server logs.

5. **Streak freezes (1 earned per 30 complete days)**
   - Every **30 complete days** (`5/5 on_time`) earns **1 streak freeze**.
   - When a user misses a day (not excused) and has at least 1 freeze available, **1 freeze** automatically protects the streak for that single day (keeps the count alive without adding `+1`).

6. **Time zone changes**
   - Every `PrayerLog.date` is stored as a local `"YYYY-MM-DD"` string, so changing time zones while travelling never shifts or breaks past streak history.

7. **Gentle wording (zero shame)**
   - Active: *"Building a steady habit — X days of [Prayer] on time."*
   - Paused (excused): *"Streak paused peacefully — return whenever you are ready."*
   - Protected by freeze: *"A streak freeze kept your momentum going."*
   - Restart after a break: *"Every fresh start begins with the very next prayer. Ready to begin again?"*

## Completed steps

- [x] **Step 1:** Write the streak rules in the README and get user approval
- [x] **Step 2:** Per-prayer streaks and a full-day streak
- [x] **Step 3:** Excused mode (pauses streak, private to the user)
- [x] **Step 4:** One earned "streak freeze" per 30 complete days
- [x] **Step 5:** Qada is recorded but does not count as on time
- [x] **Step 6:** Tests for midnight, Isha after midnight, and time zone changes

## File list

- `docs/modules/04-streaks/README.md` — Approved streak rules and Module 4 documentation.
- `server/src/modules/streaks/streaks.service.js` — Pure calculation for 5 per-prayer streaks, full-day streak, excused periods, earned freezes (1 per 30 complete days), today grace rule, and gentle messages.
- `server/src/modules/streaks/streaks.routes.js` — Protected `GET /api/streaks`, `GET /api/streaks/excused`, `POST /api/streaks/excused/start`, and `POST /api/streaks/excused/end`.
- `server/src/modules/streaks/streaks.test.js` — Fake-clock tests for streaks, grace rule, gentle reset, `late`/`qada` exclusion, excused pause, auth, and isolation.
- `server/src/modules/streaks/streaks.edgeCases.test.js` — Tests for 30-day streak freezes, private excused periods, qada rules, midnight rollover, Isha after midnight, and time zone switches.

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/streaks` | Computes per-prayer streaks, full-day streak, excused status, and freezes |
| `GET` | `/api/streaks/excused` | Private excused mode status and periods |
| `POST` | `/api/streaks/excused/start` | Starts private excused mode |
| `POST` | `/api/streaks/excused/end` | Ends active private excused mode |

## Database tables

- `ExcusedPeriod` (`userId`, `startDate`, optional `endDate`)

## How to test

```bash
npm --prefix server test -- src/modules/streaks/
```
