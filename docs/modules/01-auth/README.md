# Module 1: Accounts and verification

## Purpose

Let people safely create an account, verify their email with a one-time expiring link, log in and out using secure `httpOnly` cookies, reset a forgotten password, and optionally store a properly formatted phone number (E.164 format check only — no paid SMS service).

## Completed steps

- [x] **Step 1:** User table (`User` model and first Prisma migration)
- [x] **Step 2:** Sign up with input validation and password hashing
- [x] **Step 3:** Email verification with an expiring one-time link
- [x] **Step 4:** Login, logout, secure `httpOnly` cookie
- [x] **Step 5:** Forgot password
- [x] **Step 6:** Phone number format validation (E.164)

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
- `server/prisma/migrations/20261225122301_add_session_table/migration.sql` — Creates the `Session` table for logged-in sessions.
- `server/src/modules/auth/session.service.js` — Creates hashed 7-day sessions, sets/clears the `HttpOnly` cookie, and provides reusable `requireAuth` middleware.
- `server/src/modules/auth/session.test.js` — Tests login, `HttpOnly` cookie, hashed DB storage, same `401` on wrong email/password, `403` unverified user, logout, 7-day expiry, and missing cookie.
- `server/prisma/migrations/20261226083428_add_password_reset_token/migration.sql` — Creates the `PasswordResetToken` table.
- `server/src/modules/auth/passwordReset.service.js` — Creates 1-hour hashed reset tokens, atomically updates the password and clears all active sessions, and logs reset links in dev.
- `server/src/modules/auth/passwordReset.test.js` — Tests hashed storage, session invalidation, single-use rule, 1-hour expiry (fake clock), enumeration safety, and bad input.
- `server/src/modules/auth/phone.test.js` — Tests E.164 phone validation on signup and `PATCH /phone`, invalid formats, clearing with `null`, resetting `phoneVerified`, auth guard, and user isolation.
- `server/src/app.js` — Mounts `cookieParser()` and `authRoutes` at `/api/auth`.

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
| `POST` | `/api/auth/login` | `200 { user }`, `400`, `401`, `403`, or `500` | Checks password & email verification, saves DB session, sets `HttpOnly` cookie |
| `POST` | `/api/auth/logout` | `200` or `500` | Deletes DB session row and clears the session cookie |
| `GET` | `/api/auth/me` | `200 { user }` or `401` | Protected by `requireAuth`; returns the currently logged-in user |
| `POST` | `/api/auth/forgot-password` | `200`, `400`, or `500` | Always returns same reply; sends 1-hour reset link if account exists |
| `POST` | `/api/auth/reset-password` | `200`, `400`, or `500` | Verifies token, saves new password hash, and logs out all old sessions |
| `PATCH` | `/api/auth/phone` | `200 { user, note }`, `400`, `401`, or `500` | Protected by `requireAuth`; validates E.164 format only and resets `phoneVerified` to `false` |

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

### `Session`
- `id` — Unique string ID (`cuid`)
- `userId` — Foreign key to `User.id` (`onDelete: Cascade`)
- `tokenHash` — Unique SHA-256 hash of the session cookie value
- `expiresAt` — Expiration time (7 days from login)
- `createdAt` — Automatic login timestamp

### `PasswordResetToken`
- `id` — Unique string ID (`cuid`)
- `userId` — Foreign key to `User.id` (`onDelete: Cascade`)
- `tokenHash` — Unique SHA-256 hash of the raw reset token
- `expiresAt` — Expiration time (1 hour from creation)
- `usedAt` — Filled once used so the link can never be reused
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
- Database-backed sessions with `HttpOnly` cookies allow real instant logout (deleting the row immediately kills the cookie) and block JavaScript from stealing the cookie.
- Checking `emailVerified` only *after* confirming the password gives helpful `403` errors to real users without revealing accounts to strangers.
- Deleting all `Session` rows inside the password-reset transaction immediately kicks out any old logged-in devices or stolen cookies.
- E.164 phone validation checks format only (`+` + country code + 8–15 digits), never ownership — so `phoneVerified` always resets to `false` whenever a number is added or changed.
