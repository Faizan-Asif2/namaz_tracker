# Module 0: Foundation

## Purpose

Set up a clean, version-controlled project skeleton with clear rules, documentation, a working backend health check, a React frontend calling that health check, and PostgreSQL with Prisma (plus a separate test database).

## Completed steps

- [x] **Step 1:** Folder structure, git, `AGENTS.md`, README and docs files
- [x] **Step 2:** Express server with a health check, plus the first test
- [x] **Step 3:** React app that calls the health check
- [x] **Step 4:** PostgreSQL, Prisma and a separate test database

## File list

- `AGENTS.md` — Short rules file read at the start of every session (under 8,000 characters).
- `.gitignore` — Prevents committing secrets (`.env`), `node_modules/`, build outputs, and logs.
- `README.md` — Root project overview, architecture, setup, env vars, and module table.
- `docs/PROJECT_SPEC.md` — Full project specification and UI design requirements.
- `docs/PROGRESS.md` — Current module, step, completed work, remaining work, and `CHANGE:` bookmarks.
- `docs/CHANGELOG.md` — Log of future `CHANGE:` detours.
- `docs/BACKLOG.md` — List of `LATER:` ideas to review at the end of each module.
- `docs/modules/00-foundation/README.md` — This module documentation file.
- `assets/ui-design-option-b.jpg` — Approved Option B UI reference image.
- `client/package.json` — Frontend dependencies (`react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`) and scripts (`dev`, `build`, `preview`, `test`).
- `client/vite.config.js` — Vite config with React, Tailwind CSS, `/api` proxy to `http://localhost:5000`, and Vitest `jsdom` test setup.
- `client/index.html` — Minimal HTML shell with `<div id="root"></div>` and Arabic title `تَطْمَئِنُّ الْقُلُوبُ`.
- `client/src/index.css` — Imports Tailwind CSS and sets deep-emerald base colors.
- `client/src/main.jsx` — React entry point mounting `<App />` into `#root`.
- `client/src/App.jsx` — Minimal emerald/gold screen showing the Arabic brand name only and `<HealthStatus />`.
- `client/src/modules/health/HealthStatus.jsx` — Fetches `/api/health` with `AbortController`, displaying loading, connected (with server timestamp), or error state with a Retry button.
- `client/src/test/setup.js` — Loads `jest-dom` matchers and runs DOM cleanup after every test.
- `client/src/modules/health/HealthStatus.test.jsx` — React Testing Library tests covering loading, 200 success, 500 error, and network failure with Retry.
- `server/package.json` — Backend dependencies (`express`, `@prisma/client`, `prisma`, `vitest`, `supertest`), ES module config, and scripts (`start`, `dev`, `test`, `db:generate`).
- `server/.env.example` — Environment template with `PORT`, `NODE_ENV`, `DATABASE_URL`, and `TEST_DATABASE_URL`.
- `server/prisma/schema.prisma` — Prisma setup declaring PostgreSQL as our database.
- `server/src/db/prisma.js` — Creates and exports one shared Prisma connection for the whole server.
- `server/vitest.config.js` — Tells Vitest to run `src/test/setup.js` before every test file.
- `server/src/test/setup.js` — Switches tests safely to `TEST_DATABASE_URL` and stops if it is missing or matches `DATABASE_URL`.
- `server/src/app.js` — Configures Express, mounts `/api/health`, adds JSON 404 handler, and exports `app` without binding a port.
- `server/src/server.js` — Entry point that reads `PORT` (default `5000`) and starts listening.
- `server/src/modules/health/health.routes.js` — Handles `GET /api/health` and `GET /api/health/db` (runs `SELECT 1` on PostgreSQL).
- `server/src/modules/health/health.test.js` — Vitest + Supertest tests for `/api/health` (fake clock) and `/api/health/db` (test DB safety check, real connection, 503 error).

## Data flow

```mermaid
flowchart LR
    B[Browser :5173] --> C["React App (App.jsx -> HealthStatus.jsx)"]
    C -->|"fetch('/api/health')"| P["Vite Dev Proxy (/api -> :5000)"]
    P --> S["server.js (listens on PORT)"]
    T[Supertest] --> A
    S --> A["app.js (express.json + routing + 404 JSON)"]
    A --> H["health.routes.js\n(GET /api/health & /db)"]
    H --> O["200 { status: 'ok', timestamp }"]
    H --> DB["prisma.js -> PostgreSQL (SELECT 1)\n(namaz_tracker in app / namaz_tracker_test in tests)"]
```

## API endpoints

| Method | Path | Response | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | `200 { "status": "ok", "timestamp": "<ISO>" }` | Confirms the API server is running |
| `GET` | `/api/health/db` | `200 { "status": "ok", "database": "connected" }` or `503` | Confirms PostgreSQL responds safely |
| Any | Unknown route | `404 { "error": "Route not found" }` | Clean JSON error for missing routes/methods |

## Database tables

No tables yet. Both `namaz_tracker` (main) and `namaz_tracker_test` (tests) are created and connected via Prisma. First table (`User`) comes in Module 1.

## How to test

Run the automated tests (backend uses `namaz_tracker_test`, frontend mocks `fetch`):

```bash
npm --prefix server run db:generate
npm --prefix server test
npm --prefix client test
npm --prefix client run build
```

Manually check both health endpoints and the app:

```bash
# Terminal 1 (backend)
npm --prefix server run dev

# Terminal 2 (frontend)
npm --prefix client run dev

# Terminal 3 (check database endpoint)
curl http://localhost:5000/api/health/db
```

Expected:
- Server tests: `6 passed (6)`. Client tests: `4 passed (4)`. Vite build succeeds cleanly.
- `GET /api/health/db` returns HTTP `200` with `{ "status": "ok", "database": "connected" }`.
- `http://localhost:5173` shows `API Connected (ok)` and the server timestamp.

## Common errors

- **`Can't reach database server at localhost:5432`:** Make sure PostgreSQL is running (`sudo systemctl status postgresql` or `sudo systemctl start postgresql`).
- **`TEST_DATABASE_URL is missing`:** Copy `server/.env.example` to `server/.env` and fill in both `DATABASE_URL` and `TEST_DATABASE_URL` pointing to different databases.
- **Broken image link in `docs/PROJECT_SPEC.md`:** Make sure `assets/ui-design-option-b.jpg` stays at the repo root `assets/` folder because `docs/PROJECT_SPEC.md` links to `../assets/ui-design-option-b.jpg`.

## What I learned

- **Separating `app.js` and `server.js`:** Keeping `app.listen()` in `server.js` lets Supertest import `app.js` directly without opening a port during tests.
- **Fake timers in tests:** Using `vi.useFakeTimers()` and `vi.setSystemTime()` makes timestamp assertions deterministic instead of flaky.
- **Consistent ES modules:** Setting `"type": "module"` in `server/package.json` lets us use `import`/`export` everywhere across both backend and frontend.
- **Vite dev proxy:** Forwarding `/api` from `:5173` to `:5000` avoids CORS issues during local development and keeps cookies simple later.
- **AbortController cleanup:** Returning `() => controller.abort()` from `useEffect` cancels in-flight requests if the component unmounts or the user retries quickly.
- **Mocking `fetch` in component tests:** React Testing Library tests can verify loading, success, error, and Retry flows reliably without needing a live backend server.
- **One shared Prisma client:** Creating `new PrismaClient()` in one file (`src/db/prisma.js`) prevents opening too many database connections.
- **Separate test database safety check:** `src/test/setup.js` refuses to run tests if `TEST_DATABASE_URL` is missing or equals `DATABASE_URL`, protecting real user data.
- **Safe database errors:** When a DB check fails, we log the real error privately in the terminal and return a generic message to the browser so passwords or internals never leak.
