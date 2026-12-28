import { shiftDateString } from '../tracking/tracking.service.js';

const PRAYERS = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

export const DAYS_PER_FREEZE = 30;

function groupLogsByDate(logs) {
  const byDate = new Map();
  let earliestDate = null;

  for (const log of logs) {
    if (!byDate.has(log.date)) {
      byDate.set(log.date, new Map());
    }
    byDate.get(log.date).set(log.prayer, log.status);

    if (!earliestDate || log.date < earliestDate) {
      earliestDate = log.date;
    }
  }

  return { byDate, earliestDate };
}

// Checks whether a YYYY-MM-DD date falls inside any private excused period.
export function isDateInExcusedPeriod(dateString, excusedPeriods = []) {
  for (const period of excusedPeriods) {
    const start = period.startDate;
    const end = period.endDate;
    if (dateString >= start && (!end || dateString <= end)) {
      return true;
    }
  }
  return false;
}

function getGentleStreakMessage({ label, current, paused, freezeProtected }) {
  if (paused) {
    return 'Streak paused peacefully — return whenever you are ready.';
  }
  if (freezeProtected) {
    return 'A streak freeze kept your momentum going.';
  }
  if (current > 0) {
    const dayWord = current === 1 ? 'day' : 'days';
    return `Building a steady habit — ${current} ${dayWord} of ${label} on time.`;
  }
  return 'Every fresh start begins with the very next prayer. Ready to begin again?';
}

function classifyFullDay(dayMap, isExcusedDay) {
  if (isExcusedDay) {
    return 'excused';
  }
  if (!dayMap || dayMap.size === 0) {
    return 'missing';
  }

  let onTimeCount = 0;
  let excusedCount = 0;
  let hasBreakStatus = false;

  for (const { key } of PRAYERS) {
    const status = dayMap.get(key);
    if (status === 'on_time') {
      onTimeCount += 1;
    } else if (status === 'excused') {
      excusedCount += 1;
    } else if (status === 'late' || status === 'qada') {
      hasBreakStatus = true;
    }
  }

  if (onTimeCount === PRAYERS.length) {
    return 'complete';
  }
  if (hasBreakStatus) {
    return 'incomplete';
  }
  if (excusedCount > 0 && onTimeCount + excusedCount === PRAYERS.length) {
    return 'excused';
  }
  if (excusedCount === dayMap.size) {
    return 'excused';
  }
  return 'partial';
}

function getPrayerStatus(byDate, date, prayerKey, excusedPeriods) {
  if (isDateInExcusedPeriod(date, excusedPeriods)) {
    return 'excused';
  }
  return byDate.get(date)?.get(prayerKey) || null;
}

function calculateSinglePrayerStreak(
  byDate,
  earliestDate,
  prayerKey,
  label,
  todayInZone,
  excusedPeriods
) {
  const todayStatus = getPrayerStatus(byDate, todayInZone, prayerKey, excusedPeriods);
  let current = 0;
  let paused = false;

  // Apply today's grace rule: an unmarked prayer today never breaks the streak.
  if (todayStatus === 'on_time') {
    current = 1;
  } else if (todayStatus === 'excused') {
    paused = true;
  } else if (todayStatus === 'late' || todayStatus === 'qada') {
    return {
      current: 0,
      best: calculateBestPrayerStreak(byDate, earliestDate, prayerKey, todayInZone, excusedPeriods),
      paused: false,
      message: getGentleStreakMessage({ label, current: 0, paused: false, freezeProtected: false }),
    };
  }

  let cursor = shiftDateString(todayInZone, -1);
  while (earliestDate && cursor >= earliestDate) {
    const status = getPrayerStatus(byDate, cursor, prayerKey, excusedPeriods);
    if (status === 'on_time') {
      current += 1;
    } else if (status === 'excused') {
      // Excused pauses the streak without adding +1 or breaking it.
    } else {
      break;
    }
    cursor = shiftDateString(cursor, -1);
  }

  const best = calculateBestPrayerStreak(byDate, earliestDate, prayerKey, todayInZone, excusedPeriods);
  return {
    current,
    best,
    paused,
    message: getGentleStreakMessage({ label, current, paused, freezeProtected: false }),
  };
}

function calculateBestPrayerStreak(byDate, earliestDate, prayerKey, todayInZone, excusedPeriods) {
  if (!earliestDate || earliestDate > todayInZone) {
    return 0;
  }

  let best = 0;
  let running = 0;
  let cursor = earliestDate;

  while (cursor <= todayInZone) {
    const status = getPrayerStatus(byDate, cursor, prayerKey, excusedPeriods);
    if (status === 'on_time') {
      running += 1;
      if (running > best) best = running;
    } else if (status === 'excused') {
      // Pause: keep running unchanged.
    } else if (cursor < todayInZone) {
      running = 0;
    }
    cursor = shiftDateString(cursor, 1);
  }

  return best;
}

// Chronological full-day walk that tracks complete days, earned freezes (1 per 30 complete days),
// and automatic single-day freeze protection when a user misses a day while holding a freeze.
function calculateFullDayStreak(byDate, earliestDate, todayInZone, excusedPeriods) {
  if (!earliestDate || earliestDate > todayInZone) {
    const todayExcused = isDateInExcusedPeriod(todayInZone, excusedPeriods);
    return {
      current: 0,
      best: 0,
      completeDays: 0,
      paused: todayExcused,
      freezeProtected: false,
      freezes: {
        earned: 0,
        used: 0,
        available: 0,
        daysUntilNext: DAYS_PER_FREEZE,
        protectedDates: [],
      },
      message: getGentleStreakMessage({
        label: 'all 5 prayers',
        current: 0,
        paused: todayExcused,
        freezeProtected: false,
      }),
    };
  }

  let completeDays = 0;
  let running = 0;
  let best = 0;
  let earned = 0;
  let used = 0;
  const protectedDates = [];
  let lastProtectedDate = null;

  let cursor = earliestDate;
  while (cursor < todayInZone) {
    const isExcused = isDateInExcusedPeriod(cursor, excusedPeriods);
    const state = classifyFullDay(byDate.get(cursor), isExcused);

    if (state === 'complete') {
      completeDays += 1;
      running += 1;
      if (running > best) best = running;
      earned = Math.floor(completeDays / DAYS_PER_FREEZE);
    } else if (state === 'excused') {
      // Excused day pauses the full-day streak without adding +1 or breaking it.
    } else if (running > 0 && earned - used > 0) {
      // Use 1 earned streak freeze to keep the active streak alive for this missed day.
      used += 1;
      protectedDates.push(cursor);
      lastProtectedDate = cursor;
    } else {
      running = 0;
    }

    cursor = shiftDateString(cursor, 1);
  }

  // Evaluate today with the grace rule: unmarked today never breaks an active streak.
  const todayExcused = isDateInExcusedPeriod(todayInZone, excusedPeriods);
  const todayState = classifyFullDay(byDate.get(todayInZone), todayExcused);
  let paused = false;
  let freezeProtected = false;

  if (todayState === 'complete') {
    completeDays += 1;
    running += 1;
    if (running > best) best = running;
    earned = Math.floor(completeDays / DAYS_PER_FREEZE);
  } else if (todayState === 'excused') {
    paused = true;
  } else if (todayState === 'incomplete') {
    running = 0;
  } else if (running > 0 && lastProtectedDate === shiftDateString(todayInZone, -1)) {
    freezeProtected = true;
  }

  const available = Math.max(0, earned - used);
  const remainder = completeDays % DAYS_PER_FREEZE;
  const daysUntilNext = remainder === 0 && completeDays > 0 ? DAYS_PER_FREEZE : DAYS_PER_FREEZE - remainder;

  return {
    current: running,
    best,
    completeDays,
    paused,
    freezeProtected,
    freezes: {
      earned,
      used,
      available,
      daysUntilNext,
      protectedDates,
    },
    message: getGentleStreakMessage({
      label: 'all 5 prayers',
      current: running,
      paused,
      freezeProtected,
    }),
  };
}

export function calculateStreaks({ logs, todayInZone, excusedPeriods = [] }) {
  const { byDate, earliestDate } = groupLogsByDate(logs);
  const activeExcused = isDateInExcusedPeriod(todayInZone, excusedPeriods);

  const perPrayer = {};
  for (const { key, label } of PRAYERS) {
    perPrayer[key] = calculateSinglePrayerStreak(
      byDate,
      earliestDate,
      key,
      label,
      todayInZone,
      excusedPeriods
    );
  }

  const fullDay = calculateFullDayStreak(byDate, earliestDate, todayInZone, excusedPeriods);

  return {
    today: todayInZone,
    excusedModeActive: activeExcused,
    perPrayer,
    fullDay,
  };
}
