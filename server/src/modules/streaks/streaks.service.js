import { shiftDateString } from '../tracking/tracking.service.js';

const PRAYERS = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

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

function getGentleStreakMessage({ label, current, paused }) {
  if (paused) {
    return 'Streak paused peacefully — return whenever you are ready.';
  }
  if (current > 0) {
    const dayWord = current === 1 ? 'day' : 'days';
    return `Building a steady habit — ${current} ${dayWord} of ${label} on time.`;
  }
  return 'Every fresh start begins with the very next prayer. Ready to begin again?';
}

function classifyFullDay(dayMap) {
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

function calculateSinglePrayerStreak(byDate, earliestDate, prayerKey, label, todayInZone) {
  const todayStatus = byDate.get(todayInZone)?.get(prayerKey) || null;
  let current = 0;
  let paused = false;

  // Apply today's grace rule: an unmarked prayer today never breaks the streak.
  if (todayStatus === 'on_time') {
    current = 1;
  } else if (todayStatus === 'excused') {
    paused = true;
  } else if (todayStatus === 'late' || todayStatus === 'qada') {
    // Explicitly marked non-on-time breaks the current on-time run.
    return {
      current: 0,
      best: calculateBestPrayerStreak(byDate, earliestDate, prayerKey, todayInZone),
      paused: false,
      message: getGentleStreakMessage({ label, current: 0, paused: false }),
    };
  }

  let cursor = shiftDateString(todayInZone, -1);
  while (earliestDate && cursor >= earliestDate) {
    const status = byDate.get(cursor)?.get(prayerKey) || null;
    if (status === 'on_time') {
      current += 1;
    } else if (status === 'excused') {
      // Excused pauses the streak without adding +1 or breaking it.
      paused = paused || cursor === todayInZone;
    } else {
      break;
    }
    cursor = shiftDateString(cursor, -1);
  }

  const best = calculateBestPrayerStreak(byDate, earliestDate, prayerKey, todayInZone);
  return {
    current,
    best,
    paused,
    message: getGentleStreakMessage({ label, current, paused }),
  };
}

function calculateBestPrayerStreak(byDate, earliestDate, prayerKey, todayInZone) {
  if (!earliestDate || earliestDate > todayInZone) {
    return 0;
  }

  let best = 0;
  let running = 0;
  let cursor = earliestDate;

  while (cursor <= todayInZone) {
    const status = byDate.get(cursor)?.get(prayerKey) || null;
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

function calculateFullDayStreak(byDate, earliestDate, todayInZone) {
  const todayState = classifyFullDay(byDate.get(todayInZone));
  let current = 0;
  let paused = false;

  if (todayState === 'complete') {
    current = 1;
  } else if (todayState === 'excused') {
    paused = true;
  } else if (todayState === 'incomplete') {
    const stats = calculateFullDayHistoryStats(byDate, earliestDate, todayInZone);
    return {
      current: 0,
      best: stats.best,
      completeDays: stats.completeDays,
      paused: false,
      message: getGentleStreakMessage({ label: 'all 5 prayers', current: 0, paused: false }),
    };
  }

  let cursor = shiftDateString(todayInZone, -1);
  while (earliestDate && cursor >= earliestDate) {
    const state = classifyFullDay(byDate.get(cursor));
    if (state === 'complete') {
      current += 1;
    } else if (state === 'excused') {
      // Excused day pauses the full-day streak.
    } else {
      break;
    }
    cursor = shiftDateString(cursor, -1);
  }

  const stats = calculateFullDayHistoryStats(byDate, earliestDate, todayInZone);
  return {
    current,
    best: stats.best,
    completeDays: stats.completeDays,
    paused,
    message: getGentleStreakMessage({ label: 'all 5 prayers', current, paused }),
  };
}

function calculateFullDayHistoryStats(byDate, earliestDate, todayInZone) {
  if (!earliestDate || earliestDate > todayInZone) {
    return { best: 0, completeDays: 0 };
  }

  let best = 0;
  let running = 0;
  let completeDays = 0;
  let cursor = earliestDate;

  while (cursor <= todayInZone) {
    const state = classifyFullDay(byDate.get(cursor));
    if (state === 'complete') {
      completeDays += 1;
      running += 1;
      if (running > best) best = running;
    } else if (state === 'excused') {
      // Pause: keep running unchanged.
    } else if (cursor < todayInZone) {
      running = 0;
    }
    cursor = shiftDateString(cursor, 1);
  }

  return { best, completeDays };
}

export function calculateStreaks({ logs, todayInZone }) {
  const { byDate, earliestDate } = groupLogsByDate(logs);

  const perPrayer = {};
  for (const { key, label } of PRAYERS) {
    perPrayer[key] = calculateSinglePrayerStreak(byDate, earliestDate, key, label, todayInZone);
  }

  const fullDay = calculateFullDayStreak(byDate, earliestDate, todayInZone);

  return {
    today: todayInZone,
    perPrayer,
    fullDay,
  };
}
