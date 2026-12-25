# Module 0: Foundation

## Purpose

Set up a clean, version-controlled project skeleton with clear rules, documentation, a working backend health check, a React frontend calling that health check, and PostgreSQL with Prisma (plus a separate test database).

## Completed steps

- [x] **Step 1:** Folder structure, git, `AGENTS.md`, README and docs files
- [x] **Step 2:** Express server with a health check, plus the first test
- [x] **Step 3:** React app that calls the health check
- [ ] **Step 4:** PostgreSQL, Prisma and a separate test database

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
- `server/package.json` — Backend dependencies (`express`, `vitest`, `supertest`), ES module config, and scripts (`start`, `dev`, `test`).
- `server/.env.example` — Environment template with `PORT` and `NODE_ENV`.
- `server/src/app.js` — Configures Express, mounts `/api/health`, adds JSON 404 handler, and exports `app` without binding a port.
- `server/src/server.js` — Entry point that reads `PORT` (default `5000`) and starts listening.
- `server/src/modules/health/health.routes.js` — Handles `GET /` (mounted at `/api/health`) and returns `{ status: 'ok', timestamp }`.
- `server/src/modules/health/health.test.js` — Vitest + Supertest tests for `GET /api/health` (normal case, unknown route, wrong method) using a fake clock.

## Data flow

No application code runs yet in Step 1. Below is the **session documentation flow** used from Step 1 onward:

```mermaid
flowchart LR
    B[Browser :5173] --> C["React App (App.jsx -> HealthStatus.jsx)"]
    C -->|"fetch('/api/health')"| P["Vite Dev Proxy (/api -> :5000)"]
    P --> S["server.js (listens on PORT)"]
    T[Supertest] --> A
    S --> A["app.js (express.json + routing + 404 JSON)"]
    A --> H["health.routes.js (GET /api/health)"]
    H --> O["200 { status: 'ok', timestamp }"]
```

## API endpoints

| Method | Path | Response | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | `200 { "status": "ok", "timestamp": "<ISO>" }` | Confirms the API server is running |
| Any | Unknown route | `404 { "error": "Route not found" }` | Clean JSON error for missing routes/methods |

## Database tables

None yet. (PostgreSQL and Prisma setup will be added in Step 4.)

## How to test

Run the automated tests (backend and frontend):

```bash
npm --prefix server test
npm --prefix client test
npm --prefix client run build
```

Manually run both apps together:

```bash
# Terminal 1 (backend)
npm --prefix server run dev

# Terminal 2 (frontend)
npm --prefix client run dev
```

Open `http://localhost:5173` in your browser.

Expected:
- Server tests: `3 passed (3)`. Client tests: `4 passed (4)`. Vite build succeeds cleanly.
- With the backend running: shows `API Connected (ok)` and the server timestamp.
- With the backend stopped: shows `Unable to reach the API` and a **Retry** button that reconnects once the server starts again.

## Common errors

- **`psql: command not found`:** PostgreSQL CLI is not installed yet on this machine. We will resolve how to run PostgreSQL (local install, Docker, or hosted DB) before Step 4.
- **Broken image link in `docs/PROJECT_SPEC.md`:** Make sure `assets/ui-design-option-b.jpg` stays at the repo root `assets/` folder because `docs/PROJECT_SPEC.md` links to `../assets/ui-design-option-b.jpg`.

## What I learned

- **Separating `app.js` and `server.js`:** Keeping `app.listen()` in `server.js` lets Supertest import `app.js` directly without opening a port during tests.
- **Fake timers in tests:** Using `vi.useFakeTimers()` and `vi.setSystemTime()` makes timestamp assertions deterministic instead of flaky.
- **Consistent ES modules:** Setting `"type": "module"` in `server/package.json` lets us use `import`/`export` everywhere across both backend and frontend.
- **Vite dev proxy:** Forwarding `/api` from `:5173` to `:5000` avoids CORS issues during local development and keeps cookies simple later.
- **AbortController cleanup:** Returning `() => controller.abort()` from `useEffect` cancels in-flight requests if the component unmounts or the user retries quickly.
- **Mocking `fetch` in component tests:** React Testing Library tests can verify loading, success, error, and Retry flows reliably without needing a live backend server.
