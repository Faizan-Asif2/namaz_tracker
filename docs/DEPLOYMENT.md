# Deployment Guide

This app includes a `node-cron` background reminder scheduler inside `server/src/server.js`.
Deploy the backend on a **persistent always-on host** (such as Render Web Service, Railway, or Fly.io) — **not** serverless functions that sleep between requests, because serverless hosts stop the every-minute scheduler.

## Required environment variables (Backend)

| Variable | Description |
| --- | --- |
| `NODE_ENV` | Set to `production` |
| `PORT` | Port (default `5000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `CLIENT_URL` | Exact HTTPS URL of your frontend (for CORS and email links) |
| `EMAIL_ACTION_SECRET` | Random 64-char hex string (`openssl rand -hex 32`) used to sign unsubscribe links |
| `BREVO_API_KEY` | Your Brevo SMTP/API key for sending real emails |
| `EMAIL_FROM_ADDRESS` | Verified sender email in Brevo |
| `EMAIL_FROM_NAME` | Sender display name (e.g., `تَطْمَئِنُّ الْقُلُوبُ`) |
| `EMAIL_DAILY_LIMIT` | Defaults to `300` (Brevo free plan); logs warnings at 80% (`240`) |

## Build & start commands

- **Backend build:** `cd server && npm ci && npx prisma generate`
- **Backend start:** `cd server && npx prisma migrate deploy && npm start`
- **Frontend build:** `cd client && npm ci && npm run build` (publish `client/dist`)
- Note: Configure your frontend host or reverse proxy to forward `/api/*` to the backend URL over HTTPS so browser geolocation, compass sensors, and `Secure` `HttpOnly` cookies work properly.

## Manual launch checklist

- [ ] Verify HTTPS is enabled on both frontend and backend (required for phone GPS & compass sensors outside `localhost`).
- [ ] Verify sender domain/email in Brevo and send one test verification + reminder email to a real inbox.
- [ ] Test live Qibla compass permission flow on an actual iOS Safari and Android Chrome phone.
- [ ] Confirm `GET /api/health/db` returns `200 OK` after deployment.
