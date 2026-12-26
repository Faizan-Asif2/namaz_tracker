// Pure helpers for the Today screen countdown and prayer window status.

export function addOneDay(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPrayerWindowStatus(prayer, nowMs) {
  const startMs = new Date(prayer.start).getTime();
  const endMs = new Date(prayer.end).getTime();

  if (nowMs >= startMs && nowMs < endMs) {
    return 'current';
  }
  if (nowMs < startMs) {
    return 'upcoming';
  }
  return 'ended';
}

export function findNextPrayer(todaySchedule, tomorrowSchedule, nowMs) {
  if (!todaySchedule?.prayers?.length) {
    return null;
  }

  for (const prayer of todaySchedule.prayers) {
    if (new Date(prayer.start).getTime() > nowMs) {
      return {
        ...prayer,
        isTomorrow: false,
      };
    }
  }

  // Once today's Isha has begun, point to tomorrow's real calculated Fajr.
  const tomorrowFajr = tomorrowSchedule?.prayers?.find((p) => p.key === 'fajr');
  if (tomorrowFajr) {
    return {
      ...tomorrowFajr,
      isTomorrow: true,
    };
  }

  return null;
}

export function formatCountdown(diffMs) {
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (value) => String(value).padStart(2, '0');

  if (hours > 0) {
    return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${minutes}m ${pad(seconds)}s`;
}
