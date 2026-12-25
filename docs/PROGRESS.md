# Progress Tracker

## Current position

- **Module:** 0 — Foundation
- **Step:** 4 — PostgreSQL, Prisma and a separate test database
- **Status:** Complete! Module 0 gate passed (waiting for `NEXT` to start Module 1, Step 1)

## What is done

- [x] **Module 0, Step 1:** Initialized git repo, created folder structure, saved `assets/ui-design-option-b.jpg`, created `.gitignore`, `AGENTS.md`, `docs/PROJECT_SPEC.md`, `docs/PROGRESS.md`, `docs/CHANGELOG.md`, `docs/BACKLOG.md`, `docs/modules/00-foundation/README.md`, and root `README.md`.
- [x] **Module 0, Step 2:** Created Express backend (`server/`) with `GET /api/health`, clean JSON 404 fallback, `.env.example`, and 3 passing Vitest + Supertest tests (using a fake clock).
- [x] **Module 0, Step 3:** Created React + Vite + Tailwind CSS frontend (`client/`) with Vite `/api` dev proxy, Arabic wordmark **تَطْمَئِنُّ الْقُلُوبُ**, `HealthStatus` component (loading/connected/error + Retry + `AbortController`), and 4 passing React Testing Library tests.
- [x] **Module 0, Step 4:** Added Prisma (`prisma`, `@prisma/client`) pointing at local PostgreSQL, shared `prisma.js` helper, `GET /api/health/db` route, automatic switch to `TEST_DATABASE_URL` during tests, and 6 passing backend tests (plus 4 passing frontend tests).

## What is left in Module 0

None — all steps, automated tests (10/10), manual checks, and understanding questions are complete!

## Active detours (`CHANGE:` bookmarks)

None.
