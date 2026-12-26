import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  SunnahTimes,
} from 'adhan';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Map our saved setting strings to the matching `adhan` calculation presets.
const METHOD_BUILDERS = {
  Karachi: () => CalculationMethod.Karachi(),
  MuslimWorldLeague: () => CalculationMethod.MuslimWorldLeague(),
  ISNA: () => CalculationMethod.NorthAmerica(),
  Egyptian: () => CalculationMethod.Egyptian(),
  UmmAlQura: () => CalculationMethod.UmmAlQura(),
  Dubai: () => CalculationMethod.Dubai(),
  MoonsightingCommittee: () => CalculationMethod.MoonsightingCommittee(),
  Kuwait: () => CalculationMethod.Kuwait(),
  Qatar: () => CalculationMethod.Qatar(),
  Singapore: () => CalculationMethod.Singapore(),
  Tehran: () => CalculationMethod.Tehran(),
  Turkey: () => CalculationMethod.Turkey(),
};

// Return today's YYYY-MM-DD in the user's own IANA time zone (not the server's clock).
export function getTodayDateString(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year').value;
  const month = parts.find((p) => p.type === 'month').value;
  const day = parts.find((p) => p.type === 'day').value;
  return `${year}-${month}-${day}`;
}

// Parse YYYY-MM-DD strictly so impossible dates like "2026-02-30" are rejected.
export function parseDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_PATTERN.test(dateStr)) {
    return null;
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day, date };
}

function formatLocalTime(date, timeZone) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function formatHijriDate(date, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return null;
  }
}

export function calculatePrayerTimes({
  latitude,
  longitude,
  timeZone,
  dateString,
  calculationMethod = 'MuslimWorldLeague',
  asrSchool = 'Shafi',
  ishaEndPreference = 'midnight',
}) {
  const parsedDate = parseDateString(dateString);
  if (!parsedDate) {
    throw new Error('Invalid date format. Please use YYYY-MM-DD.');
  }

  const buildParams = METHOD_BUILDERS[calculationMethod];
  if (!buildParams) {
    throw new Error(`Unsupported calculation method: ${calculationMethod}`);
  }

  const coordinates = new Coordinates(latitude, longitude);
  const params = buildParams();
  params.madhab = asrSchool === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  // Recommended rule keeps Fajr and Isha valid at high latitudes during summer nights.
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);

  const tomorrowDate = new Date(parsedDate.year, parsedDate.month - 1, parsedDate.day + 1);
  const todayTimes = new PrayerTimes(coordinates, parsedDate.date, params);
  const tomorrowTimes = new PrayerTimes(coordinates, tomorrowDate, params);
  const sunnahTimes = new SunnahTimes(todayTimes);

  const ishaEnd =
    ishaEndPreference === 'fajr' ? tomorrowTimes.fajr : sunnahTimes.middleOfTheNight;

  const entries = [
    { key: 'fajr', name: 'Fajr', start: todayTimes.fajr, end: todayTimes.sunrise },
    { key: 'dhuhr', name: 'Dhuhr', start: todayTimes.dhuhr, end: todayTimes.asr },
    { key: 'asr', name: 'Asr', start: todayTimes.asr, end: todayTimes.maghrib },
    { key: 'maghrib', name: 'Maghrib', start: todayTimes.maghrib, end: todayTimes.isha },
    { key: 'isha', name: 'Isha', start: todayTimes.isha, end: ishaEnd },
  ];

  return {
    date: dateString,
    hijriDate: formatHijriDate(todayTimes.dhuhr, timeZone),
    timeZone,
    calculationMethod,
    asrSchool,
    ishaEndPreference,
    sunrise: {
      iso: todayTimes.sunrise.toISOString(),
      local: formatLocalTime(todayTimes.sunrise, timeZone),
    },
    islamicMidnight: {
      iso: sunnahTimes.middleOfTheNight.toISOString(),
      local: formatLocalTime(sunnahTimes.middleOfTheNight, timeZone),
    },
    prayers: entries.map((item) => ({
      key: item.key,
      name: item.name,
      start: item.start.toISOString(),
      end: item.end.toISOString(),
      startLocal: formatLocalTime(item.start, timeZone),
      endLocal: formatLocalTime(item.end, timeZone),
    })),
  };
}
