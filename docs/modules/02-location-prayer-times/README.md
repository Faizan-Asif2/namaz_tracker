# Module 2: Location and prayer times

## Purpose

Let each user pick their location (browser GPS or manual city search), save their coordinates and IANA time zone, choose their prayer calculation method and Asr school (defaulting to Karachi and Hanafi for Pakistan), calculate accurate start and end times for every prayer with `adhan`, and show a peaceful Today screen with a live countdown.

## Completed steps

- [x] **Step 1:** Get location from the browser, with manual city search as fallback
- [ ] **Step 2:** Save latitude, longitude and IANA time zone
- [ ] **Step 3:** Settings: calculation method and Asr school (Hanafi or Shafi)
- [ ] **Step 4:** Calculate start and end time of each prayer for any date
- [ ] **Step 5:** Today screen with countdown to next prayer
- [ ] **Step 6:** Tests for different countries, seasons, daylight saving, and high latitudes

## File list

- `client/src/modules/location/locationService.js` — Browser geolocation wrapper (`getBrowserLocation`) and Open-Meteo city search helper (`searchCities`).
- `client/src/modules/location/LocationPicker.jsx` — Accessible GPS + manual city search UI component.
- `client/src/modules/location/LocationPicker.test.jsx` — React Testing Library tests with mocked GPS and mocked `fetch`.
- `client/src/App.jsx` — Temporarily renders `<LocationPicker />` so Step 1 can be tested in the browser.

## Data flow

```mermaid
flowchart LR
    U[User] -->|"Click Use My Current Location"| G["navigator.geolocation + Intl timeZone"]
    U -->|"Search city (fallback)"| S["Open-Meteo Geocoding API"]
    G --> L["Selected location\n(lat, lon, timeZone)"]
    S --> L
```

## API endpoints

None added yet in Step 1. (Saving location comes in Step 2.)

## Database tables

No new tables yet in Step 1. (Location columns come in Step 2.)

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
