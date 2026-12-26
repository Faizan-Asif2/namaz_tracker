# Module 2: Location and prayer times

## Purpose

Let each user pick their location (browser GPS or manual city search), save their coordinates and IANA time zone, choose their prayer calculation method and Asr school (defaulting to Karachi and Hanafi for Pakistan), calculate accurate start and end times for every prayer with `adhan`, and show a peaceful Today screen with a live countdown.

## Completed steps

- [x] **Step 1:** Get location from the browser, with manual city search as fallback
- [x] **Step 2:** Save latitude, longitude and IANA time zone
- [x] **Step 3:** Settings: calculation method and Asr school (Hanafi or Shafi)
- [x] **Step 4:** Calculate start and end time of each prayer for any date
- [x] **Step 5:** Today screen with countdown to next prayer
- [x] **Step 6:** Tests for different countries, seasons, daylight saving, and high latitudes

## File list

- `client/src/modules/location/locationService.js` — Browser geolocation wrapper (`getBrowserLocation`) and Open-Meteo city search helper (`searchCities`).
- `client/src/modules/location/LocationPicker.jsx` — Accessible GPS + manual city search UI component.
- `client/src/modules/location/LocationPicker.test.jsx` — React Testing Library tests with mocked GPS and mocked `fetch`.
- `client/src/App.jsx` — Renders the Arabic wordmark, `<TodayPrayerScreen />` once a location is picked, `<LocationPicker />`, and `<HealthStatus />`.
- `client/src/modules/prayer/prayerTimeUtils.js` — Pure helpers (`addOneDay`, `getPrayerWindowStatus`, `findNextPrayer`, `formatCountdown`).
- `client/src/modules/prayer/TodayPrayerScreen.jsx` — Next Prayer hero card with live countdown, 5 individual prayer cards with status badges, and date picker.
- `client/src/modules/prayer/TodayPrayerScreen.test.jsx` — Fake-clock tests for midday status, ticking countdown, after-Isha rollover to tomorrow's Fajr, and `formatCountdown`.
- `server/prisma/migrations/20261226091437_add_user_location/migration.sql` — Adds optional location columns to `User`.
- `server/src/modules/prayer/prayer.validation.js` — Validates coordinates, real IANA time zones (built-in `Intl.DateTimeFormat`), label, and optional 2-letter `countryCode`.
- `server/src/modules/prayer/prayer.routes.js` — Protected `GET` and `PUT /api/prayer/location` routes scoped to `req.user.id`.
- `server/src/modules/prayer/location.test.js` — Tests saving/reading location, invalid coords, fake time zone, auth & user isolation, and boundary values.
- `server/prisma/migrations/20261226092302_add_prayer_settings/migration.sql` — Adds `calculationMethod`, `asrSchool`, and `ishaEndPreference` to `User`.
- `server/src/modules/prayer/settings.test.js` — Tests Pakistan/non-Pakistan defaults, custom overrides, invalid values, auth & isolation, and Isha explanation.
- `server/src/modules/prayer/prayerTimes.service.js` — Uses `adhan` to calculate start/end times for any date, Islamic midnight vs Fajr, high-latitude rule, and Hijri date.
- `server/src/modules/prayer/prayerTimes.test.js` — Tests exact end-time rules, Isha preference switch, Hanafi vs Shafi Asr, invalid dates, missing location, auth, and preview endpoint.
- `server/src/modules/prayer/prayerTimes.edgeCases.test.js` — Tests countries, opposite-hemisphere seasons, London & New York DST transitions, Oslo & Reykjavik high latitudes, leap days, and New Year rollover.
- `server/src/app.js` — Mounts `prayerRoutes` at `/api/prayer`.

## Data flow

```mermaid
flowchart LR
    U[User] -->|"Click Use My Current Location"| G["navigator.geolocation + Intl timeZone"]
    U -->|"Search city (fallback)"| S["Open-Meteo Geocoding API"]
    G --> L["Selected location\n(lat, lon, timeZone)"]
    S --> L
```

## API endpoints

| Method | Path | Response | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/prayer/location` | `200 { location }`, `401`, or `500` | Returns only the logged-in user's saved location |
| `PUT` | `/api/prayer/location` | `200 { location }`, `400`, `401`, or `500` | Validates and saves coordinates, IANA time zone, label, and optional country code |
| `GET` | `/api/prayer/settings` | `200 { settings, options, explanations }`, `401`, or `500` | Returns saved settings or country-aware defaults (Pakistan: `Karachi` + `Hanafi`) |
| `PUT` | `/api/prayer/settings` | `200 { settings }`, `400`, `401`, or `500` | Validates and saves calculation method, Asr school, and Isha end preference |
| `GET` | `/api/prayer/times` | `200 { prayers, ... }`, `400`, `401`, or `500` | Calculates start/end times for the logged-in user's saved location and date |
| `GET` | `/api/prayer/preview` | `200 { prayers, ... }` or `400` | Public read-only calculation for previewing any city and date in the UI |

## Database tables

Added 5 optional columns to `User`:
- `latitude` (`Float?`, `-90..90`)
- `longitude` (`Float?`, `-180..180`)
- `timeZone` (`String?`, valid IANA name)
- `locationLabel` (`String?`)
- `countryCode` (`String?`, 2-letter uppercase code)
- `calculationMethod` (`String?`, defaults to `Karachi` for `PK`, `MuslimWorldLeague` elsewhere)
- `asrSchool` (`String?`, defaults to `Hanafi` for `PK`, `Shafi` elsewhere)
- `ishaEndPreference` (`String`, default `"midnight"`)

## How to test

```bash
npm --prefix client test
npm --prefix client run build
```

Manually: run `npm --prefix client run dev` and open `http://localhost:5173`. Try clicking **Use My Current Location** (allow or deny) and searching for a city like `Karachi` or `London`.

## Common errors

- **Location denied or unavailable:** Browser location needs permission and requires **HTTPS** outside `localhost`. The manual city search always stays available as fallback.
- **City search fails:** Check your internet connection — Step 1 queries Open-Meteo's free public geocoding endpoint (no API key required).

## What I learned

- Wrapping `navigator.geolocation.getCurrentPosition` inside a `Promise` makes async/await code in React much cleaner.
- Always provide a manual city search fallback because desktop users or privacy-conscious visitors often deny browser GPS.
- Mocking `navigator.geolocation` and `fetch` in tests keeps them fast, reliable, and offline-friendly.
- JavaScript's built-in `Intl.DateTimeFormat(undefined, { timeZone })` validates real IANA time zone names with zero extra packages.
- Saving the IANA time zone (not a fixed offset like `+05:00`) keeps prayer times accurate even when a country switches Daylight Saving Time.
- Resolving defaults dynamically with `getDefaultPrayerSettings(countryCode)` keeps `calculationMethod`/`asrSchool` flexible while preserving explicit user overrides.
- `adhan`'s `SunnahTimes.middleOfTheNight` calculates Islamic midnight halfway between Maghrib and tomorrow's Fajr, while `HighLatitudeRule.recommended` keeps northern summer times valid.
- Clearing `setInterval` inside `useEffect` stops timer leaks when a component unmounts, and fetching tomorrow's schedule keeps the after-Isha countdown accurate.
