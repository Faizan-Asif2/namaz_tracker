# Module 5: Qibla

## Purpose

Calculate the exact Qibla bearing and distance to the Kaaba from each user's saved location using `adhan`, display a modern directional compass interface on desktop without requiring sensors, and offer live mobile compass guidance with permission, calibration, and HTTPS notes.

## Completed steps

- [x] Calculate Qibla bearing with `adhan`'s `Qibla(coordinates)`
- [x] Show bearing in degrees from true north and cardinal direction (desktop works with zero sensors)
- [x] Live compass toggle on phones with iOS `DeviceOrientationEvent.requestPermission()` support
- [x] Handle no sensor, permission denied, calibration advice, and HTTPS note

## File list

- `server/src/modules/prayer/qibla.service.js` — Computes Qibla bearing, cardinal direction, and Haversine distance to the Kaaba.
- `server/src/modules/prayer/prayer.routes.js` — Adds protected `GET /api/prayer/qibla` and public `GET /api/prayer/qibla/preview`.
- `server/src/modules/prayer/qibla.test.js` — Tests worldwide bearings (Lahore, New York, London, Tokyo, Sydney), invalid coordinates, and auth.
- `client/src/modules/qibla/qiblaUtils.js` — Pure angle normalization, relative rotation, and sensor capability helpers.
- `client/src/modules/qibla/QiblaPage.jsx` — Modern Kaaba directional dial, live compass mode, calibration tips, and HTTPS note.
- `client/src/modules/qibla/QiblaPage.test.jsx` — React Testing Library tests for desktop bearing, calibration, HTTPS note, and unsupported sensor fallback.

## Data flow

```mermaid
flowchart LR
    U["User location (lat, lng)"] --> API["GET /api/prayer/qibla"]
    API --> A["adhan Qibla()"]
    A --> Q["Bearing + cardinal + km"]
    Q --> UI["QiblaPage dial"]
    S["Phone orientation sensor"] --> UI
```

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/prayer/qibla` | Protected; calculates Qibla from saved location |
| `GET` | `/api/prayer/qibla/preview?latitude=&longitude=` | Public read-only bearing calculation |

## Database tables

Reuses `User.latitude`, `User.longitude`, and `User.locationLabel`.

## How to test

```bash
npm --prefix server test -- src/modules/prayer/qibla.test.js
npm --prefix client test -- src/modules/qibla/QiblaPage.test.jsx
```

## Common errors

- **Compass stays flat outside localhost:** Mobile browsers require HTTPS for `DeviceOrientationEvent` and geolocation.
- **Wrong heading indoors:** Calibrate phone in a figure-8 away from magnets and metal cases.

## What I learned

- Always compute Qibla mathematically with `adhan` instead of hard-coding compass angles.
- Provide a clean degree-based desktop experience because most laptops lack magnetometers.
