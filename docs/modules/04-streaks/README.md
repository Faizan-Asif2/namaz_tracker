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
   - Marking a prayer **`excused`** (or turning on private **Excused mode** for menstruation, illness, etc.) **pauses** the streak: it neither adds `+1` nor breaks the streak.
   - Strictly private to the user — never shared publicly or printed in server logs.

5. **Streak freezes (1 earned per 30 complete days)**
   - Every **30 complete days** (`5/5 on_time`) earns **1 streak freeze**.
   - When a user misses a day (not excused) and has at least 1 freeze available, **1 freeze** automatically protects the streak for that single day (keeps the count alive without adding `+1`).

6. **Time zone changes**
   - Every `PrayerLog.date` is stored as a local `"YYYY-MM-DD"` string, so changing time zones while travelling never shifts or breaks past streak history.

7. **Gentle wording (zero shame)**
   - Active: *"Building a steady habit — X days of [Prayer] on time."*
   - Paused (excused): *"Streak paused peacefully — return whenever you're ready."*
   - Protected by freeze: *"A streak freeze kept your momentum going."*
   - Restart after a break: *"Every fresh start begins with the very next prayer. Ready to begin again?"*

## Completed steps

- [x] **Step 1:** Write the streak rules in the README and get user approval
- [x] **Step 2:** Per-prayer streaks and a full-day streak
- [ ] **Step 3:** Excused mode (pauses streak, private to the user)
- [ ] **Step 4:** One earned "streak freeze" per 30 complete days
- [ ] **Step 5:** Qada is recorded but does not count as on time
- [ ] **Step 6:** Tests for midnight, Isha after midnight, and time zone changes

## File list

- `docs/modules/04-streaks/README.md` — Approved streak rules and Module 4 documentation.
- `server/src/modules/streaks/streaks.service.js` — Pure calculation for 5 per-prayer streaks, full-day streak, today grace rule, excused pause, and gentle messages.
- `server/src/modules/streaks/streaks.routes.js` — Protected `GET /api/streaks` endpoint scoped to `req.user.id`.
- `server/src/modules/streaks/streaks.test.js` — Fake-clock tests for streaks, grace rule, gentle reset, `late`/`qada` exclusion, excused pause, auth, and isolation.
- `server/src/app.js` — Mounts `streaksRoutes` at `/api/streaks`.

## Data flow

```mermaid
flowchart LR
    L["PrayerLog rows\n(userId, date, prayer, status)"] --> S["Streak calculator\n(applies approved rules)"]
    E["Private Excused mode\n(Step 3)"] --> S
    S --> P["Per-prayer streaks\n(5 separate counts)"]
    S --> F["Full-day streak\n(5/5 on_time)"]
    S --> Z["Earned freezes\n(1 per 30 complete days)"]
    S --> M["Gentle status message"]
```

## API endpoints

| Method | Path | Response | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/streaks` | `200 { today, perPrayer, fullDay }`, `401`, or `500` | Calculates per-prayer and full-day streaks from the logged-in user's records |

## Database tables

None added in Step 1. (Excused mode & freeze tracking will be added in Steps 3–4 if needed.)

## How to test

```bash
npm --prefix server test
npm --prefix client test
```

## Common errors

- **Counting `qada` or `late` as `on_time`:** Avoided by checking `status === 'on_time'` explicitly.
- **Breaking a streak at 12:01 AM for Isha:** Avoided by keeping Isha anchored to the date when it began.

## What I learned

- Writing clear product rules in plain English *before* coding prevents confusing bugs later with midnight, excused days, and freezes.
- Gentle wording turns a prayer tracker into a supportive companion instead of a source of guilt.
