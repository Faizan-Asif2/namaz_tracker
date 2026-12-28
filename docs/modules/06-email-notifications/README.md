# Module 6: Email Notifications

## Purpose

Send gentle prayer start and ending-soon reminder emails through one replaceable `sendEmail()` gateway (Brevo), powered by an every-minute `node-cron` scheduler respecting each user's IANA time zone, duplicate protection, POST-only confirmation links, unsubscribe links, and Brevo's 300/day free-plan limit.

## Completed steps

- [x] `sendEmail()` gateway (Brevo REST API) + HTML/text email templates (wired to auth verification & reset too)
- [x] Every-minute `node-cron` scheduler (started only in `server.js`, never in tests)
- [x] Email 1: prayer time has started
- [x] Email 2: 15 min (or smart lead time) before prayer ends, **re-checking `PrayerLog` right before sending**
- [x] `NotificationLog` unique key `(userId, date, prayer, type)` to prevent duplicate sends
- [x] Signed, expiring one-time "I have prayed" link opening a POST-only `/confirm-prayer` page
- [x] Notification preferences toggles + signed POST-only `/unsubscribe` page
- [x] Failed send recording + daily email quota tracking with 80% warning log

## File list

- `server/src/modules/notifications/email.service.js` — Single `sendEmail()` gateway, daily 300/day quota reservation, and HMAC unsubscribe tokens.
- `server/src/modules/notifications/emailTemplates.js` — Peaceful emerald-and-gold HTML + plain-text email templates.
- `server/src/modules/notifications/scheduler.service.js` — Every-minute `node-cron` tick, duplicate claim logic, pre-send re-check, and `PrayerActionToken` creation/confirmation.
- `server/src/modules/notifications/notifications.routes.js` — Preferences, logs, POST-only confirm-prayer, and POST-only unsubscribe endpoints.
- `server/src/modules/notifications/notifications.test.js` — Tests covering duplicates, pre-send skip, failed sends, 80% warning/limit block, confirm link reuse, prefs, and unsubscribe.

## Data flow

```mermaid
flowchart LR
    C["node-cron (every 1 min)"] --> S["runNotificationTick()"]
    S --> U["Verified users with location"]
    U --> P["calculatePrayerTimes() in user timeZone"]
    P --> L["Re-check PrayerLog"]
    L --> D["NotificationLog unique claim"]
    D --> E["sendEmail() (Brevo + 300/day guard)"]
```

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/notifications/preferences` | Fetch user toggles & daily email quota |
| `PUT` | `/api/notifications/preferences` | Switch email types on/off |
| `GET` | `/api/notifications/logs` | View user's last 30 notification logs |
| `POST` | `/api/notifications/confirm-prayer` | One-time POST confirmation from email link |
| `POST` | `/api/notifications/unsubscribe` | Signed POST unsubscribe |

## Database tables

- `NotificationLog` (`@@unique([userId, date, prayer, type])`)
- `PrayerActionToken` (`tokenHash` unique)
- `DailyEmailUsage` (`date` PK, `sentCount`)

## How to test

```bash
npm --prefix server test -- src/modules/notifications/notifications.test.js
```

## Common errors

- **Email scanners auto-marking prayers:** Prevented by linking emails to `/confirm-prayer` which requires a user button click sending `POST`.
- **Duplicate emails on restart:** Prevented by PostgreSQL unique constraint on `NotificationLog`.

## What I learned

- Putting all email delivery behind one `sendEmail()` function keeps tests offline and lets us switch providers easily.
- Keeping cron startup inside `server.js` instead of `app.js` prevents background timers from leaking into automated tests.
