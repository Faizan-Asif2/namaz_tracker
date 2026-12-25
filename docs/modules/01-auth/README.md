# Module 1: Accounts and verification

## Purpose

Let people safely create an account, verify their email with a one-time expiring link, log in and out using secure `httpOnly` cookies, reset a forgotten password, and optionally store a properly formatted phone number (E.164 format check only — no paid SMS service).

## Completed steps

- [x] **Step 1:** User table (`User` model and first Prisma migration)
- [ ] **Step 2:** Sign up with input validation and password hashing
- [ ] **Step 3:** Email verification with an expiring one-time link
- [ ] **Step 4:** Login, logout, secure `httpOnly` cookie
- [ ] **Step 5:** Forgot password
- [ ] **Step 6:** Phone number format validation (E.164)

## File list

- `server/prisma/schema.prisma` — Defines the `User` database table.
- `server/prisma/migrations/20261225104510_create_user_table/migration.sql` — SQL migration that creates the `User` table in PostgreSQL.
- `server/src/modules/auth/user.model.test.js` — Database tests for the `User` model against `namaz_tracker_test`.

## Data flow

```mermaid
flowchart LR
    S["schema.prisma (User model)"] --> M1["prisma migrate dev\n(updates namaz_tracker)"]
    S --> M2["prisma migrate deploy\n(updates namaz_tracker_test)"]
    S --> G["prisma generate\n(updates @prisma/client)"]
```

## API endpoints

None yet. (Sign up endpoint comes in Step 2.)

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
