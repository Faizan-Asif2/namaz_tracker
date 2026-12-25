# Module 1: Accounts and verification

## Purpose

Let people safely create an account, verify their email with a one-time expiring link, log in and out using secure `httpOnly` cookies, reset a forgotten password, and optionally store a properly formatted phone number (E.164 format check only — no paid SMS service).

## Completed steps

- [x] **Step 1:** User table (`User` model and first Prisma migration)
- [x] **Step 2:** Sign up with input validation and password hashing
- [x] **Step 3:** Email verification with an expiring one-time link
- [ ] **Step 4:** Login, logout, secure `httpOnly` cookie
- [ ] **Step 5:** Forgot password
- [ ] **Step 6:** Phone number format validation (E.164)

## File list

- `server/prisma/schema.prisma` — Defines the `User` database table.
- `server/prisma/migrations/20261225104510_create_user_table/migration.sql` — SQL migration that creates the `User` table in PostgreSQL.
- `server/src/modules/auth/user.model.test.js` — Database tests for the `User` model against `namaz_tracker_test`.
- `server/src/modules/auth/auth.validation.js` — `zod` schema validating sign-up input (trims name, trims & lowercases email, keeps spaces in password).
- `server/src/modules/auth/auth.routes.js` — `POST /api/auth/signup` endpoint with validation, `bcryptjs` hashing, safe response fields, and duplicate-email `409` handling.
- `server/src/modules/auth/signup.test.js` — Supertest + Vitest tests for sign-up (normal, duplicate case-insensitive email, invalid inputs, password spaces, safe `500`).
- `server/prisma/migrations/20261225121000_add_email_verification_token/migration.sql` — Creates the `EmailVerificationToken` table.
- `server/src/modules/auth/emailVerification.service.js` — Creates hashed 24h one-time tokens, verifies atomically in a transaction, and logs verification links in dev (Brevo comes in Module 6).
- `server/src/modules/auth/emailVerification.test.js` — Tests hashed storage, one-time use, 24h expiry (fake clock), bad tokens, and resend behavior.
- `server/vitest.config.js` — Sets `fileParallelism: false` so DB test files never collide on the same test database.
- `server/src/app.js` — Mounts `authRoutes` at `/api/auth`.

## Data flow

```mermaid
flowchart LR
    C[Client / curl] -->|"POST /api/auth/signup"| V["auth.validation.js (zod)"]
    V -->|invalid| E400["400 { error, details }"]
    V -->|valid| H["bcryptjs.hash(password, 12)"]
    H --> P["Prisma user.create()"]
    P -->|P2002 duplicate| E409["409 Email already exists"]
    P -->|saved| R201["201 { user } (no passwordHash)"]
```

## API endpoints

| Method | Path | Response | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | `201 { user }`, `400`, `409`, or `500` | Validates input, hashes password, creates user, sends verification link |
| `POST` | `/api/auth/verify-email` | `200`, `400`, or `500` | Verifies a one-time expiring token and marks `emailVerified = true` |
| `POST` | `/api/auth/resend-verification` | `200`, `400`, or `500` | Replaces old unused link with a new one (same safe reply for unknown emails) |

## Database tables

### `User`
- `id` — Unique string ID (`cuid`)
- `name` — Display name
- `email` — Unique email address
- `passwordHash` — Scrambled password hash (never plain text)
- `emailVerified` — `false` by default
- `phoneNumber` — Optional phone number (nullable)
- `phoneVerified` — `false` by default (ready for future SMS OTP)
- `createdAt` / `updatedAt` — Automatic timestamps

### `EmailVerificationToken`
- `id` — Unique string ID (`cuid`)
- `userId` — Foreign key to `User.id` (`onDelete: Cascade`)
- `tokenHash` — Unique SHA-256 hash of the raw link token
- `expiresAt` — Expiration time (24 hours from creation)
- `usedAt` — Filled once verified so the link can never be reused
- `createdAt` — Automatic creation timestamp

## How to test

```bash
npm --prefix server test
npm --prefix client test
```

## Common errors

- **Unique email violation (`P2002`):** PostgreSQL refuses two `User` rows with the same email address.
- **Migration not applied to test DB:** After adding a new migration to `namaz_tracker`, also deploy it to `namaz_tracker_test` before running tests.

## What I learned

- A Prisma migration saves every database table change as a numbered SQL recipe so we can safely apply the exact same structure to both our real database and our test database.
- `@unique` on `email` enforces no duplicate accounts right inside PostgreSQL itself.
- Storing `passwordHash` instead of plain passwords and adding `phoneVerified` upfront keeps the database secure and ready for future features.
- Lowercasing emails during validation prevents duplicate accounts that only differ by capital letters (`Amina@Mail.com` vs `amina@mail.com`).
- Using Prisma `select` ensures `passwordHash` never leaks back in an API response.
- Never trimming passwords preserves spaces that users intentionally include in passphrases.
- Storing only the SHA-256 hash of verification tokens keeps stolen database dumps from letting attackers verify someone else's account.
- Using `POST /api/auth/verify-email` (not `GET`) prevents email link scanners from accidentally verifying accounts automatically.
- Returning the exact same `200` message on resend stops strangers from discovering which emails have accounts.
