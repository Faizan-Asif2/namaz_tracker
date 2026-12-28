# Module 8: Security, Testing, and Deployment

## Purpose

Harden the API with security headers, rate limiting, strict CORS, and request size limits; allow users to export or permanently delete their account and all data; deliver the complete Option B multi-page UI; and prepare persistent deployment configs so the scheduler stays running 24/7.

## Completed steps

- [x] Security headers (`helmet`), explicit CORS (`CLIENT_URL` + credentials), rate limiting (`express-rate-limit`), and 100 KB JSON payload cap
- [x] Display preferences API (`GET`/`PUT /api/account/preferences`)
- [x] Export my data (`GET /api/account/export` — omits `passwordHash` & token hashes)
- [x] Delete my account (`DELETE /api/account` — password-confirmed cascade delete)
- [x] Complete Option B multi-page React UI (`Dashboard`, `Prayer Tracker`, `Qibla Direction`, `Prayer History`, `Settings`, `About`, plus auth/email action pages)
- [x] Deployment configs (`server/Dockerfile`, `render.yaml`, `docs/DEPLOYMENT.md`)

## File list

- `server/src/app.js` — Adds `helmet`, `cors`, `express-rate-limit`, JSON body limit, and mounts all feature routes.
- `server/src/server.js` — Starts Express and `startNotificationScheduler()` only in real server runs.
- `server/src/modules/account/account.routes.js` — Preferences, JSON export, and password-confirmed account deletion.
- `server/src/modules/account/account.test.js` — Tests security headers, export safety, preference validation, and cascade deletion.
- `server/Dockerfile` & `render.yaml` & `docs/DEPLOYMENT.md` — Persistent deployment configuration and launch checklist.

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` / `PUT` | `/api/account/preferences` | Name, language, and theme preferences |
| `GET` | `/api/account/export` | Download user's own data as JSON |
| `DELETE` | `/api/account` | Password-confirmed permanent cascade deletion |

## How to test

```bash
npm --prefix server test
npm --prefix client test
npm --prefix client run build
```

## Notes on end-to-end Playwright test

Playwright is not currently installed in this environment. Install `@playwright/test` and its Chromium browser locally when ready to run full browser E2E checks across signup → location → prayer tracking → heatmap → Qibla → export/delete.
