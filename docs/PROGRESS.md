# Progress Tracker

## Current position

- **Module:** 1 — Accounts and verification
- **Step:** 2 — Sign up with input validation and password hashing
- **Status:** Complete (waiting for user's answers to check questions and `NEXT` to start Step 3)

## What is done

- [x] **Module 0, Step 1:** Initialized git repo, created folder structure, saved `assets/ui-design-option-b.jpg`, created `.gitignore`, `AGENTS.md`, `docs/PROJECT_SPEC.md`, `docs/PROGRESS.md`, `docs/CHANGELOG.md`, `docs/BACKLOG.md`, `docs/modules/00-foundation/README.md`, and root `README.md`.
- [x] **Module 0, Step 2:** Created Express backend (`server/`) with `GET /api/health`, clean JSON 404 fallback, `.env.example`, and 3 passing Vitest + Supertest tests (using a fake clock).
- [x] **Module 0, Step 3:** Created React + Vite + Tailwind CSS frontend (`client/`) with Vite `/api` dev proxy, Arabic wordmark **تَطْمَئِنُّ الْقُلُوبُ**, `HealthStatus` component (loading/connected/error + Retry + `AbortController`), and 4 passing React Testing Library tests.
- [x] **Module 0, Step 4:** Added Prisma (`prisma`, `@prisma/client`) pointing at local PostgreSQL, shared `prisma.js` helper, `GET /api/health/db` route, automatic switch to `TEST_DATABASE_URL` during tests, and 6 passing backend tests (plus 4 passing frontend tests).
- [x] **Module 1, Step 1:** Added `User` model to `schema.prisma`, created migration `20261225104510_create_user_table`, applied it to both `namaz_tracker` and `namaz_tracker_test`, created Module 1 README, and added 3 passing `User` model tests (13/13 total tests passing).
- [x] **Module 1, Step 2:** Added `POST /api/auth/signup` with `zod` validation (email lowercased, password spaces preserved), `bcryptjs` password hashing (12 rounds), safe `select` hiding `passwordHash`, `409` duplicate handling, and 5 passing tests (18/18 total tests passing).

## What is left in Module 1

- [ ] **Step 3:** Email verification with an expiring one-time link
- [ ] **Step 4:** Login, logout, secure `httpOnly` cookie
- [ ] **Step 5:** Forgot password
- [ ] **Step 6:** Phone number format validation (E.164)

## Active detours (`CHANGE:` bookmarks)

None.
