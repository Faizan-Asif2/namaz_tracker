# تَطْمَئِنُّ الْقُلُوبُ (Namaz Tracker)

A peaceful, full-stack prayer tracking web app with an Option B multi-page emerald-and-gold UI (dark & light themes, English / Urdu RTL / Roman Urdu). It calculates prayer start and end times and Qibla direction from each user's location and preferences using the `adhan` library, supports gentle streaks, private excused mode, streak freezes, email reminders, weekly private insights, comeback mode, and a qada recovery plan.

## Architecture

```mermaid
flowchart LR
    U[User Browser] --> C["React + Vite + Tailwind\n(client/)"]
    C -->|HTTP + httpOnly Cookie| S["Node.js + Express API\n(server/)"]
    S --> P["Prisma ORM"]
    P --> DB[(PostgreSQL)]
    S --> A["adhan\n(prayer times & Qibla)"]
    S --> CR["node-cron\n(reminder scheduler)"]
    CR --> E["sendEmail()\n(Brevo REST API)"]
```

## Setup instructions

Backend:

```bash
cd server
npm install
cp .env.example .env
npx prisma migrate deploy
npx prisma generate
npm run dev
```

Frontend:

```bash
cd client
npm install
npm run dev
```

Run all automated tests & production build:

```bash
npm --prefix server test
npm --prefix client test
npm --prefix client run build
```

## Environment variables

Real values live in `server/.env` (never committed). Safe placeholders are in `server/.env.example`:

| Variable | Purpose | Module |
| --- | --- | --- |
| `PORT` | Backend server port (default `5000`) | 0 |
| `NODE_ENV` | `development`, `test`, or `production` | 0 |
| `DATABASE_URL` | Primary PostgreSQL connection string | 0 |
| `TEST_DATABASE_URL` | Separate PostgreSQL database for automated tests | 0 |
| `CLIENT_URL` | Allowed frontend origin (CORS & email links) | 0 / 1 / 8 |
| `EMAIL_ACTION_SECRET` | Random secret signing unsubscribe links | 6 |
| `BREVO_API_KEY` | Brevo API key behind `sendEmail()` | 6 |
| `EMAIL_FROM_ADDRESS` | Verified sender email in Brevo | 6 |
| `EMAIL_FROM_NAME` | Sender display name | 6 |
| `EMAIL_DAILY_LIMIT` | Daily email cap (default `300`, warns at 80%) | 6 |

## Module status

| Module | Name | Status | README |
| --- | --- | --- | --- |
| 0 | Foundation | Complete | [00-foundation](docs/modules/00-foundation/README.md) |
| 1 | Accounts and verification | Complete | [01-auth](docs/modules/01-auth/README.md) |
| 2 | Location and prayer times | Complete | [02-location-prayer-times](docs/modules/02-location-prayer-times/README.md) |
| 3 | Prayer tracking | Complete | [03-prayer-tracking](docs/modules/03-prayer-tracking/README.md) |
| 4 | Streaks | Complete | [04-streaks](docs/modules/04-streaks/README.md) |
| 5 | Qibla | Complete | [05-qibla](docs/modules/05-qibla/README.md) |
| 6 | Email notifications | Complete | [06-email-notifications](docs/modules/06-email-notifications/README.md) |
| 7 | What makes our app different | Complete | [07-differentiators](docs/modules/07-differentiators/README.md) |
| 8 | Security, testing and deployment | Complete | [08-security-deployment](docs/modules/08-security-deployment/README.md) |

## Documentation

- [AGENTS.md](AGENTS.md) — Rules for coding sessions
- [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — Full project and UI specification
- [docs/PROGRESS.md](docs/PROGRESS.md) — Completion log
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Persistent hosting & launch checklist
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — Record of `CHANGE:` detours
- [docs/BACKLOG.md](docs/BACKLOG.md) — Saved `LATER:` ideas
