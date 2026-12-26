# تَطْمَئِنُّ الْقُلُوبُ (Namaz Tracker)

A peaceful, full-stack prayer tracking web app built step by step. It calculates prayer start and end times and Qibla direction from each user's location and preferences using the `adhan` library, supports gentle streak tracking, private insights, and optional email reminders.

## Architecture

```mermaid
flowchart LR
    U[User Browser] --> C["React + Vite + Tailwind\n(client/)"]
    C -->|HTTP + httpOnly Cookie| S["Node.js + Express API\n(server/)"]
    S --> P["Prisma ORM"]
    P --> DB[(PostgreSQL)]
    S --> A["adhan\n(prayer times & Qibla)"]
    S --> CR["node-cron\n(reminder scheduler)"]
    CR --> E["sendEmail()\n(Brevo)"]
```

## Setup instructions

Backend (Module 0, Step 2):

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

Run backend tests:

```bash
npm --prefix server run db:generate
npm --prefix server test
```

Frontend (Module 0, Step 3):

```bash
cd client
npm install
npm run dev
```

Run frontend tests:

```bash
npm --prefix client test
```

Prerequisites on this machine:
- Node.js `v22+` (verified: `v22.22.1`)
- npm `9+` (verified: `9.2.0`)
- Git (verified: `2.53.0`)
- PostgreSQL (installed locally with `namaz_tracker` and `namaz_tracker_test`)

## Environment variables

Real values live in `server/.env` (never committed). Safe placeholders are in `server/.env.example`:

| Variable | Purpose | Introduced in |
| --- | --- | --- |
| `PORT` | Backend server port | Module 0, Step 2 |
| `DATABASE_URL` | Primary PostgreSQL connection string | Module 0, Step 4 |
| `TEST_DATABASE_URL` | Separate PostgreSQL database for tests | Module 0, Step 4 |
| `CLIENT_URL` | Allowed frontend origin (CORS & links) | Module 0, Step 3 / Module 1 |
| `COOKIE_SECRET` / auth secrets | Secure cookies & signed one-time links | Module 1 / Module 6 |
| `BREVO_API_KEY` | Email delivery via Brevo behind `sendEmail()` | Module 6 |

## Module status

| Module | Name | Status | README |
| --- | --- | --- | --- |
| 0 | Foundation | Complete | [00-foundation](docs/modules/00-foundation/README.md) |
| 1 | Accounts and verification | Complete | [01-auth](docs/modules/01-auth/README.md) |
| 2 | Location and prayer times | Complete | [02-location-prayer-times](docs/modules/02-location-prayer-times/README.md) |
| 3 | Prayer tracking | Complete | [03-prayer-tracking](docs/modules/03-prayer-tracking/README.md) |
| 4 | Streaks | In progress (Step 1/6 done) | [04-streaks](docs/modules/04-streaks/README.md) |
| 5 | Qibla | Not started | — |
| 6 | Email notifications | Not started | — |
| 7 | What makes our app different | Not started | — |
| 8 | Security, testing and deployment | Not started | — |

## Documentation

- [AGENTS.md](AGENTS.md) — Rules for every coding session
- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — Full project and UI specification
- [docs/PROGRESS.md](docs/PROGRESS.md) — Current step and detour bookmarks
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — Record of `CHANGE:` detours
- [docs/BACKLOG.md](docs/BACKLOG.md) — Saved `LATER:` ideas
