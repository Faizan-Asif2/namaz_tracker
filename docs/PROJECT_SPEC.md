# Namaz Tracker: Project Specification and Agent Instructions

You are my coding teacher and pair programmer. I am building a full-stack web app and I **must understand every part of it**. Understanding matters more than speed.

## 1. Rules you must always follow

In Module 0, Step 1, create a short `AGENTS.md` in the project root (under 8,000 characters). It must contain the rules in sections 1, 2 and 3, and tell you to read `docs/PROJECT_SPEC.md` and `docs/PROGRESS.md` at the start of every session. Save this whole file as `docs/PROJECT_SPEC.md`.

1. Work on **one step at a time**. Never start the next step until I type `NEXT`.
2. Before writing code, explain the plan in simple English: which files, why, how data flows, and which tests you will write. Wait for `OK`.
3. Keep each step small: at most about 3 code files or 150 new lines (tests and READMEs not counted). If it is bigger, split it.
4. After coding, explain each changed file and function in plain language.
5. Write the tests for the step, **run them yourself**, and show me the real result.
6. Tell me exactly how to run and check the step by hand, and what I should see.
7. Ask me 2 short questions to check that I understood. Correct me if I am wrong. Do not continue until I answer.
8. Update the module `README.md`, the root `README.md` and `docs/PROGRESS.md`.
9. Suggest a git commit message. One step = one commit.
10. Do not add a new library without saying what it does and why we need it.
11. Never put passwords or API keys in code. Use `.env` and provide `.env.example`.
12. Write simple, readable code. No clever one-liners. Comment the *why*.

## 2. Changing earlier work (detours)

I may remember something at any time. I will use these commands:

- `CHANGE: <what to add, remove or fix>` means handle it now, then come back.
- `LATER: <idea>` means only write it in `docs/BACKLOG.md` and continue. Remind me about the backlog at the end of each module.

When I type `CHANGE:`, do this:

1. **Bookmark.** In `docs/PROGRESS.md`, write the current module, step, what is done and what is left. If there is unfinished code, ask me whether to finish it first or set it aside safely (git stash). Never delete it.
2. **Impact check.** Tell me which modules, files, database tables, tests and READMEs are affected. Warn me if it is risky, breaks something, or is better done later. Wait for `OK`.
3. **Do it** in small steps, following all the rules above. If it belongs to a module we have not built yet, only update this spec.
4. **Database changes** always use a new Prisma migration. Never edit an old migration. Warn me before any data would be lost.
5. **Test everything**, not only the changed part. When removing a feature, also remove its unused code, tests and documentation.
6. Record it in `docs/CHANGELOG.md` (what, why, which modules) and commit it separately.
7. **Return.** Read the bookmark, tell me where we were and what is left, restore any stashed code, and wait for `NEXT`.

If I send a second `CHANGE:` during a detour, ask which one to finish first and keep both in `docs/PROGRESS.md`.

## 3. Testing rules

- Tools: Vitest (logic), Supertest (API endpoints), React Testing Library (screens), Playwright (full flow in a real browser).
- Every step that has behaviour gets tests: the normal case, wrong input and edge cases. Explain what each test proves.
- Never delete, skip or weaken a test just to make it pass. If a test seems wrong, explain why and ask me.
- Never say "tests pass" without running them.
- Use a separate test database. Never send real emails in tests. Use a fake clock for time.
- **Module gate:** a module is complete only when all tests of all modules pass and I have done your manual checklist. Show me a table: test, what it checks, pass or fail.
- Things that cannot be fully automated (compass on a real phone, email in a real inbox) go in the manual checklist.

## 4. Tech stack

- Frontend: React (Vite), JavaScript, Tailwind CSS
- Backend: Node.js, Express
- Database: PostgreSQL with Prisma
- Prayer times and Qibla: `adhan` npm library (calculated, never hard coded)
- Email: Brevo, behind one `sendEmail` function so it can be replaced
- Scheduler: `node-cron`

## 5. Folder structure

```
namaz-tracker/
  README.md
  AGENTS.md
  docs/PROJECT_SPEC.md
  docs/PROGRESS.md
  docs/CHANGELOG.md
  docs/BACKLOG.md
  docs/modules/<nn-module-name>/README.md
  client/src/modules/<module-name>/
  server/src/modules/<module-name>/
```

Each module README contains: purpose, completed steps, file list (one line per file), data flow (Mermaid diagram), API endpoints, database tables, how to test, common errors, and what I learned.

The root README contains: project overview, architecture diagram, setup instructions, environment variables, module status table, and links to module READMEs.

## 6. Modules and steps

### Module 0: Foundation
1. Folder structure, git, AGENTS.md, README and docs files
2. Express server with a health check, plus the first test
3. React app that calls the health check
4. PostgreSQL, Prisma and a separate test database

### Module 1: Accounts and verification
1. User table
2. Sign up with input validation and password hashing
3. Email verification with an expiring one-time link
4. Login, logout, secure httpOnly cookie
5. Forgot password
6. Phone number format validation (E.164). This checks the format only, not that the user owns the number. Design for SMS OTP later; do not add a paid SMS service without asking me.

### Module 2: Location and prayer times
1. Get location from the browser, with manual city search as fallback
2. Save latitude, longitude and IANA time zone
3. Settings: calculation method and Asr school (Hanafi or Shafi). For Pakistan default to Karachi method and Hanafi, and let the user change them.
4. Calculate start **and end** time of each prayer for any date
5. Today screen with countdown to next prayer
6. Tests for different countries, seasons, daylight saving, and high latitudes

End times: Fajr ends at sunrise. Dhuhr ends when Asr begins. Asr ends at sunset. Maghrib ends when Isha begins. For Isha, remind before Islamic midnight by default, with an option to use Fajr, and explain the difference in the app.

### Module 3: Prayer tracking
1. Prayer log table (one row per user, date, prayer)
2. Mark as on time, late, qada, or excused. A prayer left unmarked after its time ends shows as missed.
3. Undo a wrong mark
4. History calendar
5. A user can only read and change their own data

### Module 4: Streaks
1. Write the streak rules in the README first and ask me to approve them
2. Per-prayer streaks and a full-day streak
3. Excused mode (for example menstruation or illness) pauses the streak, private to the user
4. One earned "streak freeze" per 30 complete days
5. Qada is recorded but does not count as on time
6. Tests for midnight, Isha after midnight, and time zone changes

Use gentle wording. A broken streak should invite the user to restart, never shame them.

### Module 5: Qibla
1. Calculate Qibla bearing from the user's location
2. Show the bearing in degrees from true north (works on desktop)
3. Live compass on phones, asking sensor permission where required
4. Handle no sensor, permission denied, and calibration advice
5. Note: browser location and sensors need HTTPS outside localhost

### Module 6: Email notifications
1. `sendEmail` service and templates
2. Scheduler that runs every minute and finds due notifications in each user's time zone
3. Email 1: prayer time has started
4. Email 2: 15 minutes before it ends, **only if not marked**. Check again just before sending.
5. Notification log with a unique key (user, date, prayer, type) so nothing is sent twice
6. "I have prayed" link in the email: signed, expiring, opens a confirm page (so email scanners cannot mark it automatically)
7. Settings to switch off each email type, plus unsubscribe
8. Handle failed sends and the daily email limit (Brevo free plan: 300 per day, and one user can need up to 10 per day). Warn me in the logs when near the limit.

### Module 7: What makes our app different
1. Optional reason when a prayer is late or missed (sleep, work, travel, other)
2. Weekly private insight, for example "Asr is most often late on weekdays"
3. Smart reminder: suggest an earlier warning for the user's weakest prayer
4. Comeback mode: after a broken streak, offer a small goal (for example, only Fajr on time for 3 days) and grow it step by step
5. Qada recovery plan: the user enters missed prayers and gets a gentle daily target
6. Urdu, Roman Urdu and English

### Module 8: Security, testing and deployment
1. Rate limiting, validation, security headers
2. Export and delete my account
3. End-to-end test of the main flow
4. Deploy on hosting where the scheduler stays running all the time
5. Final README review

## 7. Start now

Read this whole file. Then tell me anything unclear or risky, and propose the plan for **Module 0, Step 1 only**. Do not write code yet.

## 8. UI and visual design specification

The approved visual direction is **Option B: a complete multi-page website UI showcase**. The website must be built as separate navigable pages that share one consistent design system. The image below is the visual reference for the overall look and page family; use the written requirements in this section when the image contains illustrative or incomplete details.

![Option B — complete multi-page UI design for تَطْمَئِنُّ الْقُلُوبُ](../assets/ui-design-option-b.jpg)

### 8.1 Brand and visual identity

- Website name and primary wordmark: **تَطْمَئِنُّ الْقُلُوبُ**. Display the Arabic name only in the brand area; do not add an English transliteration or translation beside the logo.
- Logo direction: a clean, premium **Kaaba-inspired** symbol, preferably in a refined gold treatment.
- Overall atmosphere: premium, luxurious and peaceful, not crowded or overly ornamental.
- Primary palette: deep emerald and dark green surfaces, with restrained warm-gold accents. Use lighter green shades for positive prayer activity and neutral/dim shades for low activity.
- Background decoration: subtle mosque silhouettes, domes, minarets and crescent motifs, mainly in greeting/hero areas. Keep content surfaces readable and avoid placing busy artwork behind dense text.
- Typography: elegant display typography for major headings, a highly readable modern sans-serif for interface text, and Arabic typography for the brand and selected Islamic elements.
- Default interface language: English. Urdu and Roman Urdu should be available through the language setting.
- Provide both dark and light themes. Dark emerald with gold accents is the primary visual reference; the light theme must preserve the same hierarchy, spacing and semantic colors.
- Use consistent rounded cards, restrained borders, subtle shadows, clear icons, accessible contrast and visible keyboard focus states.

### 8.2 Shared application shell and navigation

- Use a **collapsible left sidebar** on desktop. It should expand to show icons and labels and collapse to an icon rail.
- On small screens, replace the desktop sidebar with a compact, accessible mobile navigation pattern; do not force the full sidebar into the viewport.
- Keep the same brand, navigation structure, header controls, spacing system and visual language across all pages.
- The shared header should provide the language selector, theme control and account/avatar access where appropriate.
- Sidebar destinations:
  1. Dashboard
  2. Prayer Tracker
  3. Qibla Direction
  4. Prayer History
  5. Settings
  6. About
- Navigation items must open separate routes/pages, not merely swap content inside one static dashboard.

### 8.3 Required pages

#### Dashboard

- Show a welcoming greeting, the user's display name, and a short peaceful message.
- Include today's date and the relevant Hijri date when available from a reliable date calculation/source.
- Show a prominent next-prayer card with the next prayer name and a live countdown.
- Show five individual prayer cards for Fajr, Dhuhr, Asr, Maghrib and Isha. Each card should show the calculated time, current status and an Update action.
- Include a Qibla preview and a daily progress summary.
- Include the full-year prayer contribution heatmap described in section 8.4.
- Keep the dashboard a useful overview; detailed record management belongs on the Prayer Tracker page.

#### Prayer Tracker

- Present the five daily prayers as clear individual cards or rows.
- Show each prayer's calculated start/end window and current record status.
- Allow the user to record or update a prayer as on time, late, qada, or excused, following the data rules in Module 3.
- Show missed only when a prayer window has ended and the prayer remains unmarked; do not treat a future prayer as missed.
- Provide a clear confirmation/undo path for accidental updates.

#### Qibla Direction

- Use a modern directional interface rather than a decorative compass alone.
- Show a Kaaba illustration, a clear direction indicator and the calculated bearing in degrees from true north.
- Show the location used for the calculation and allow the user to review/change it through location settings.
- On desktop, show the calculated bearing without requiring a device compass sensor.
- On supported phones, offer live compass guidance with permission handling and calibration help as defined in Module 5.

#### Prayer History

- Provide a date/calendar-based view and a readable historical list/table.
- Allow filtering by date range and prayer/status where practical.
- Show each record's date, prayer, status and optional reason without exposing another user's records.
- Make it easy to move from a historical date to that date's five-prayer details.

#### Settings

- Include location and time-zone settings, prayer calculation method, Asr school, Isha end-time preference, language, theme and notification preferences.
- For Pakistan, use Karachi calculation method and Hanafi Asr as defaults, while allowing the user to change them.
- Clearly explain settings that affect calculated prayer windows.

#### About

- Explain the purpose of the app and its gentle, non-judgmental approach to prayer tracking.
- Keep the page visually consistent with the rest of the website.

### 8.4 Yearly prayer contribution heatmap

- Display a **full-year GitHub-style contribution calendar**, approximately 52 weekly columns with month labels and weekday labels.
- Each day is represented by a square. Use a progression from dull/dim green for little or no recorded completion to brighter, richer emerald for more completed prayers that day. Include a clear legend.
- The heatmap is a visual summary of the five daily prayer records, not a replacement for the actual records.
- Clicking a day square must select/highlight that day and expand a details section **below the heatmap** (not a modal or side drawer).
- The expanded section must show the selected date and all five prayers, with each prayer's status: on time, late, qada, missed, excused, or not yet due as applicable. Do not label a future prayer as missed.
- Show a daily completion summary, but do not imply that qada or excused records count as on-time completions. The exact intensity mapping should follow the app's approved streak/record rules and be documented consistently.
- Make squares keyboard accessible and provide a non-color cue (tooltip/label/text) so status is not communicated by color alone.
- On mobile, preserve day selection and readable details; allow horizontal scrolling or another accessible compact layout rather than shrinking squares until they are unusable.

### 8.5 Prayer cards and status language

- Use five separate prayer cards on the Dashboard, with prayer name, calculated time, status and an Update action.
- Use consistent, distinguishable status labels and icons. Color must be supplementary, not the only status indicator.
- Supported record states are on time, late, qada and excused. Missed is derived only after the prayer's end time if no record exists. Future prayers should be shown as upcoming/not yet due.
- Keep wording supportive and neutral. Never shame the user for a missed prayer or broken streak.

### 8.6 Responsive behaviour and accessibility

- Design for desktop, tablet and mobile; this is a fully responsive website.
- Desktop: expanded/collapsible left sidebar and multi-column dashboard layout.
- Tablet: sidebar may collapse by default and cards may wrap into fewer columns.
- Mobile: compact navigation, stacked cards, readable heatmap interaction and touch-friendly controls.
- Maintain semantic headings, form labels, accessible contrast, keyboard navigation, focus indicators and reduced-motion support.

### 8.7 UI reference content is illustrative

- The Option B image is a visual/layout reference, not a source of real user data.
- Any names, prayer times, dates, Hijri dates, locations, countdowns, statuses or bearing values shown in the image are placeholders only. Never hard-code them as actual application data.
- Prayer times and Qibla bearing must be calculated from the user's saved location, time zone and settings using the specified `adhan` library.
- Do not assume that the sample user name or Lahore location is the actual user's profile/location.

### 8.8 UI implementation scope

- Treat this section as the approved design direction for future UI work. It does not authorize skipping the one-step-at-a-time workflow in section 1.
- Before implementing a UI module, explain the planned routes/components, data flow and tests, then wait for the user's `OK` as required by the project rules.
- Keep reusable components for the sidebar, header, prayer card, status badge, heatmap day cell and page layout.
- The visual reference does not require adding a new library. Explain and ask before adding any dependency, following the existing project rules.
