import { describe, it, expect } from 'vitest';
import { calculatePrayerTimes, parseDateString } from './prayerTimes.service.js';

// Helper to convert "01:15 PM" into minutes since midnight for simple DST comparison.
function parseLocalMinutes(localTime) {
  const [time, period] = localTime.split(' ');
  let [hours, minutes] = time.split(':').map(Number);
  if (period === 'AM' && hours === 12) hours = 0;
  if (period === 'PM' && hours !== 12) hours += 12;
  return hours * 60 + minutes;
}

function getPrayer(schedule, key) {
  return schedule.prayers.find((p) => p.key === key);
}

function expectStrictlyOrdered(schedule) {
  const fajr = new Date(getPrayer(schedule, 'fajr').start).getTime();
  const sunrise = new Date(schedule.sunrise.iso).getTime();
  const dhuhr = new Date(getPrayer(schedule, 'dhuhr').start).getTime();
  const asr = new Date(getPrayer(schedule, 'asr').start).getTime();
  const maghrib = new Date(getPrayer(schedule, 'maghrib').start).getTime();
  const isha = new Date(getPrayer(schedule, 'isha').start).getTime();
  const ishaEnd = new Date(getPrayer(schedule, 'isha').end).getTime();

  const all = [fajr, sunrise, dhuhr, asr, maghrib, isha, ishaEnd];
  for (const timestamp of all) {
    expect(Number.isFinite(timestamp)).toBe(true);
  }
  expect(fajr).toBeLessThan(sunrise);
  expect(sunrise).toBeLessThan(dhuhr);
  expect(dhuhr).toBeLessThan(asr);
  expect(asr).toBeLessThan(maghrib);
  expect(maghrib).toBeLessThan(isha);
  expect(isha).toBeLessThan(ishaEnd);

  for (const prayer of schedule.prayers) {
    expect(prayer.startLocal).toBeTruthy();
    expect(prayer.endLocal).toBeTruthy();
  }
}

describe('Prayer times across countries, seasons, DST, and high latitudes', () => {
  it('returns valid, ordered prayer windows for countries around the world', () => {
    const cities = [
      { label: 'Makkah', latitude: 21.4225, longitude: 39.8262, timeZone: 'Asia/Riyadh', method: 'UmmAlQura' },
      { label: 'New York', latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York', method: 'ISNA' },
      { label: 'Tokyo', latitude: 35.6762, longitude: 139.6503, timeZone: 'Asia/Tokyo', method: 'MuslimWorldLeague' },
      { label: 'Sydney', latitude: -33.8688, longitude: 151.2093, timeZone: 'Australia/Sydney', method: 'MuslimWorldLeague' },
    ];

    for (const city of cities) {
      const schedule = calculatePrayerTimes({
        latitude: city.latitude,
        longitude: city.longitude,
        timeZone: city.timeZone,
        dateString: '2026-06-21',
        calculationMethod: city.method,
        asrSchool: 'Shafi',
      });
      expectStrictlyOrdered(schedule);
    }
  });

  it('reflects opposite seasons between Northern and Southern hemispheres', () => {
    const londonSummer = calculatePrayerTimes({
      latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London', dateString: '2026-06-21',
    });
    const londonWinter = calculatePrayerTimes({
      latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London', dateString: '2026-12-21',
    });

    const londonSummerDay =
      new Date(getPrayer(londonSummer, 'maghrib').start) - new Date(londonSummer.sunrise.iso);
    const londonWinterDay =
      new Date(getPrayer(londonWinter, 'maghrib').start) - new Date(londonWinter.sunrise.iso);
    expect(londonSummerDay).toBeGreaterThan(londonWinterDay);

    const sydneySummer = calculatePrayerTimes({
      latitude: -33.8688, longitude: 151.2093, timeZone: 'Australia/Sydney', dateString: '2026-12-21',
    });
    const sydneyWinter = calculatePrayerTimes({
      latitude: -33.8688, longitude: 151.2093, timeZone: 'Australia/Sydney', dateString: '2026-06-21',
    });

    const sydneyDecDay =
      new Date(getPrayer(sydneySummer, 'maghrib').start) - new Date(sydneySummer.sunrise.iso);
    const sydneyJunDay =
      new Date(getPrayer(sydneyWinter, 'maghrib').start) - new Date(sydneyWinter.sunrise.iso);
    expect(sydneyDecDay).toBeGreaterThan(sydneyJunDay);
  });

  it('handles London spring-forward Daylight Saving Time correctly', () => {
    const beforeDst = calculatePrayerTimes({
      latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London', dateString: '2026-03-28',
    });
    const afterDst = calculatePrayerTimes({
      latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London', dateString: '2026-03-29',
    });

    const localJumpMinutes =
      parseLocalMinutes(getPrayer(afterDst, 'dhuhr').startLocal) -
      parseLocalMinutes(getPrayer(beforeDst, 'dhuhr').startLocal);

    // Local clock jumps ~60 minutes forward when BST begins.
    expect(localJumpMinutes).toBeGreaterThanOrEqual(55);
    expect(localJumpMinutes).toBeLessThanOrEqual(65);
  });

  it('handles New York fall-back Daylight Saving Time correctly', () => {
    const beforeFallback = calculatePrayerTimes({
      latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York', dateString: '2026-10-31',
      calculationMethod: 'ISNA',
    });
    const afterFallback = calculatePrayerTimes({
      latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York', dateString: '2026-11-01',
      calculationMethod: 'ISNA',
    });

    const localShiftMinutes =
      parseLocalMinutes(getPrayer(afterFallback, 'dhuhr').startLocal) -
      parseLocalMinutes(getPrayer(beforeFallback, 'dhuhr').startLocal);

    // Local clock shifts ~60 minutes back when EST resumes.
    expect(localShiftMinutes).toBeLessThanOrEqual(-55);
    expect(localShiftMinutes).toBeGreaterThanOrEqual(-65);
  });

  it('handles high latitudes in summer without NaN or broken order', () => {
    const oslo = calculatePrayerTimes({
      latitude: 59.9139, longitude: 10.7522, timeZone: 'Europe/Oslo', dateString: '2026-06-21',
    });
    const reykjavik = calculatePrayerTimes({
      latitude: 64.1466, longitude: -21.9426, timeZone: 'Atlantic/Reykjavik', dateString: '2026-06-21',
    });

    expectStrictlyOrdered(oslo);
    expectStrictlyOrdered(reykjavik);
  });

  it('handles leap days and New Year Eve rollover safely', () => {
    expect(parseDateString('2026-02-29')).toBeNull();
    expect(parseDateString('2028-02-29')).not.toBeNull();

    const leapDay = calculatePrayerTimes({
      latitude: 24.8608, longitude: 67.0104, timeZone: 'Asia/Karachi', dateString: '2028-02-29',
      calculationMethod: 'Karachi', asrSchool: 'Hanafi',
    });
    expectStrictlyOrdered(leapDay);

    const newYearsEve = calculatePrayerTimes({
      latitude: 24.8608, longitude: 67.0104, timeZone: 'Asia/Karachi', dateString: '2026-12-31',
      calculationMethod: 'Karachi', asrSchool: 'Hanafi', ishaEndPreference: 'fajr',
    });
    expectStrictlyOrdered(newYearsEve);
    expect(getPrayer(newYearsEve, 'isha').end.startsWith('2027-01-01')).toBe(true);
  });
});
