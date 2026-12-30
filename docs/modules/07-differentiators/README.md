# Module 7: What Makes Our App Different

## Purpose

Add thoughtful, supportive tools tailored to real daily life: optional reasons for late/missed prayers, private weekly insights, smart reminder suggestions, gentle step-by-step comeback mode, a qada recovery plan, and full English / Urdu (RTL) / Roman Urdu language support.

## Completed steps

- [x] Optional reason (`sleep`, `work`, `travel`, or manual custom text stored as `other` + `reasonNote`/`note`) on `late`, `qada`, and unmarked `missed` prayers
- [x] Private 7-day weekly insight (`GET /api/insights/weekly`)
- [x] Smart earlier reminder suggestion for the user's weakest prayer
- [x] Step-by-step Comeback Mode (start with 1 prayer for 3 days, grow gently)
- [x] Qada recovery plan with daily target and estimated completion days
- [x] English, Urdu (RTL), and Roman Urdu interface translations

## File list

- `server/src/modules/insights/insights.service.js` — Weekly insight analysis, obstacle summary with case-insensitive `customReasons` grouping, comeback progression stages, and qada plan summary helpers.
- `server/src/modules/insights/insights.routes.js` — Protected endpoints for missed reasons, weekly insight, obstacles (including custom notes), smart reminders, comeback mode, and qada plan.
- `server/src/modules/insights/insights.test.js` — Tests for reasons, custom reason obstacle grouping/isolation, weekly insight, smart reminder apply, comeback stages, and qada non-negative math.
- `client/src/modules/insights/HabitObstaclesCard.jsx` — Displays ranked obstacles, custom reason pills with repeat counts, and a gentle daily habit checklist.
- `client/src/modules/insights/HabitObstaclesCard.test.jsx` — Tests for ranked obstacle display, custom reason badge/pills, and interactive checklist state.
- `client/src/modules/tracking/TrackerPage.jsx` — Prayer tracker UI with `Sleep`/`Work`/`Travel` shortlist and `Write your own...` inline custom reason editor (with Save/Cancel/Edit and Enter/Escape support).
- `client/src/modules/tracking/TrackerPage.test.jsx` — Tests for saving custom text on `late` and `missed` prayers, blank validation, and editing saved custom reasons.
- `client/src/modules/i18n/translations.js` — Dictionaries for `en`, `ur`, and `roman_ur`.
- `client/src/modules/i18n/LanguageContext.jsx` — React context managing language selection and automatic RTL direction switching for Urdu.

## Data flow

```mermaid
flowchart LR
    L["PrayerLog + MissedReason"] --> I["buildWeeklyInsight()"]
    I --> S["Smart reminder suggestion"]
    S --> U["User.earlyReminderPrayer/Minutes"]
    U --> N["Module 6 Scheduler"]
```

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `PUT` | `/api/insights/missed-reasons` | Save optional reason for unmarked/missed prayer |
| `GET` | `/api/insights/weekly` | Private 7-day insight & smart reminder suggestion |
| `POST` | `/api/insights/smart-reminder/apply` | Apply earlier reminder for weakest prayer |
| `GET` / `POST` | `/api/insights/comeback` (`/start`, `/stop`) | Gentle step-by-step comeback goal |
| `GET` / `PUT` / `POST` | `/api/insights/qada-plan` (`/log`) | Manage and decrement qada recovery plan |

## Database tables

- `PrayerLog.reason` & `PrayerLog.reasonNote`
- `MissedReason` (keeps `missed` out of `PrayerStatus`)
- `ComebackGoal`
- `QadaPlan`

## How to test

```bash
npm --prefix server test -- src/modules/insights/insights.test.js
npm --prefix client test -- src/modules/layout/AppShell.test.jsx
```

## What I learned

- Storing reasons for unmarked/missed prayers in a separate `MissedReason` table preserves our clean rule of never storing `missed` as a `PrayerStatus`.
- Switching `document.documentElement.dir = 'rtl'` alongside Tailwind logical properties (`ms-*`, `border-e`, `text-start`) keeps Urdu layout clean automatically.
