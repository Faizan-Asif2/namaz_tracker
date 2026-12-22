# Module 0: Foundation

## Purpose

Set up a clean, version-controlled project skeleton with clear rules, documentation, a working backend health check, a React frontend calling that health check, and PostgreSQL with Prisma (plus a separate test database).

## Completed steps

- [x] **Step 1:** Folder structure, git, `AGENTS.md`, README and docs files
- [ ] **Step 2:** Express server with a health check, plus the first test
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
- `server/src/modules/.gitkeep` — Placeholder so git tracks the empty backend modules folder.

## Data flow

No application code runs yet in Step 1. Below is the **session documentation flow** used from Step 1 onward:

```mermaid
flowchart LR
    A[New session] --> B[AGENTS.md]
    B --> C[docs/PROJECT_SPEC.md]
    B --> D[docs/PROGRESS.md]
    C --> E[One step plan]
    D --> E
    E --> F[Wait for OK]
    F --> G[Build, test, explain, update docs]
```

## API endpoints

None yet. (Health check endpoint will be added in Step 2.)

## Database tables

None yet. (PostgreSQL and Prisma setup will be added in Step 4.)

## How to test

Step 1 has no executable behavior or code yet, so there are no automated tests yet. Verify manually:

```bash
ls -la
wc -c AGENTS.md
git status
```

Expected:
- All folders (`assets/`, `docs/modules/00-foundation/`, `client/src/modules/`, `server/src/modules/`) exist.
- `AGENTS.md` is strictly under `8000` bytes/characters.
- `git status` shows the initial untracked files and no `.env` or secret files.

## Common errors

- **`psql: command not found`:** PostgreSQL CLI is not installed yet on this machine. We will resolve how to run PostgreSQL (local install, Docker, or hosted DB) before Step 4.
- **Broken image link in `docs/PROJECT_SPEC.md`:** Make sure `assets/ui-design-option-b.jpg` stays at the repo root `assets/` folder because `docs/PROJECT_SPEC.md` links to `../assets/ui-design-option-b.jpg`.

## What I learned

- Every coding session starts by reading `AGENTS.md`, `docs/PROJECT_SPEC.md`, and `docs/PROGRESS.md` so context and rules stay consistent.
- Separating `docs/PROGRESS.md`, `docs/CHANGELOG.md`, and `docs/BACKLOG.md` keeps day-to-day progress, past detours, and future ideas cleanly organized.
- `.gitignore` protects secrets like `.env` from ever accidentally ending up in git history.
