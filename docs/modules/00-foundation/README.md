# Module 0: Foundation

## Purpose

Set up a clean, version-controlled project skeleton with clear rules, documentation, a working backend health check, a React frontend calling that health check, and PostgreSQL with Prisma (plus a separate test database).

## Completed steps

- [x] **Step 1:** Folder structure, git, `AGENTS.md`, README and docs files
- [x] **Step 2:** Express server with a health check, plus the first test
- [ ] **Step 3:** React app that calls the health check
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
- `client/src/modules/.gitkeep` — Placeholder so git tracks the empty frontend modules folder.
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
    R[HTTP Request] --> S["server.js\n(listens on PORT)"]
    T[Vitest + Supertest] --> A
    S --> A["app.js\n(express.json + routing + 404 JSON)"]
    A --> H["health.routes.js\n(GET /api/health)"]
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

Run the automated backend tests:

```bash
npm --prefix server test
```

Manually run the server and check the endpoint:

```bash
npm --prefix server run dev
# In another terminal (or browser):
curl http://localhost:5000/api/health
```

Expected:
- Tests: `1 passed (1)`, `3 passed (3)`.
- `GET /api/health` returns HTTP `200` with `{ "status": "ok", "timestamp": "..." }`.
- `GET /api/unknown` returns HTTP `404` with `{ "error": "Route not found" }`.

## Common errors

- **`psql: command not found`:** PostgreSQL CLI is not installed yet on this machine. We will resolve how to run PostgreSQL (local install, Docker, or hosted DB) before Step 4.
- **Broken image link in `docs/PROJECT_SPEC.md`:** Make sure `assets/ui-design-option-b.jpg` stays at the repo root `assets/` folder because `docs/PROJECT_SPEC.md` links to `../assets/ui-design-option-b.jpg`.

## What I learned

- **Separating `app.js` and `server.js`:** Keeping `app.listen()` in `server.js` lets Supertest import `app.js` directly without opening a port during tests.
- **Fake timers in tests:** Using `vi.useFakeTimers()` and `vi.setSystemTime()` makes timestamp assertions deterministic instead of flaky.
- **Consistent ES modules:** Setting `"type": "module"` in `server/package.json` lets us use `import`/`export` everywhere across both backend and frontend.
