// Pure helpers that combine calculated prayer windows with saved PrayerLog rows.

// If a prayer is marked, show its saved status.
// Otherwise derive `missed` (ended), `due` (currently open), or `upcoming` (future).
export function resolveDisplayStatus(prayerWindow, logRow, nowMs) {
  if (logRow) {
    return {
      status: logRow.status,
      marked: true,
      markedAt: logRow.markedAt.toISOString(),
      updatedAt: logRow.updatedAt.toISOString(),
    };
  }

  const startMs = new Date(prayerWindow.start).getTime();
  const endMs = new Date(prayerWindow.end).getTime();

  if (nowMs >= endMs) {
    return { status: 'missed', marked: false, markedAt: null, updatedAt: null };
  }
  if (nowMs >= startMs) {
    return { status: 'due', marked: false, markedAt: null, updatedAt: null };
  }
  return { status: 'upcoming', marked: false, markedAt: null, updatedAt: null };
}

// Keep qada and excused counted separately so they never inflate onTime completions.
export function buildDaySummary(prayers) {
  const summary = {
    onTime: 0,
    late: 0,
    qada: 0,
    excused: 0,
    missed: 0,
    due: 0,
    upcoming: 0,
  };

  for (const prayer of prayers) {
    if (prayer.status === 'on_time') summary.onTime += 1;
    else if (prayer.status === 'late') summary.late += 1;
    else if (prayer.status === 'qada') summary.qada += 1;
    else if (prayer.status === 'excused') summary.excused += 1;
    else if (prayer.status === 'missed') summary.missed += 1;
    else if (prayer.status === 'due') summary.due += 1;
    else if (prayer.status === 'upcoming') summary.upcoming += 1;
  }

  return summary;
}

const ORDERED_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export function shiftDateString(dateString, offsetDays) {
  const [year, month, day] = dateString.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + offsetDays));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetweenInclusive(from, to) {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);
  return Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1;
}

// Heatmap intensity (0-4) strictly reflects on-time completions (never qada or excused).
function getOnTimeLevel(onTimeCount) {
  if (onTimeCount >= 5) return 4;
  if (onTimeCount === 4) return 3;
  if (onTimeCount === 3) return 2;
  if (onTimeCount >= 1) return 1;
  return 0;
}

// Build one complete day summary for every calendar date between `from` and `to`.
export function buildHistoryDays({ from, to, logs, todayInZone, accountCreatedDate = null }) {
  const byDate = new Map();
  for (const log of logs) {
    if (!byDate.has(log.date)) {
      byDate.set(log.date, new Map());
    }
    byDate.get(log.date).set(log.prayer, log.status);
  }

  const totalDays = daysBetweenInclusive(from, to);
  const days = [];

  for (let i = 0; i < totalDays; i += 1) {
    const date = shiftDateString(from, i);
    const savedForDay = byDate.get(date) || new Map();

    const prayers = {};
    const counts = {
      onTime: 0,
      late: 0,
      qada: 0,
      excused: 0,
      missed: 0,
      notDue: 0,
      pending: 0,
    };

    for (const prayer of ORDERED_PRAYERS) {
      const savedStatus = savedForDay.get(prayer);
      if (savedStatus) {
        prayers[prayer] = savedStatus;
        if (savedStatus === 'on_time') counts.onTime += 1;
        else if (savedStatus === 'late') counts.late += 1;
        else if (savedStatus === 'qada') counts.qada += 1;
        else if (savedStatus === 'excused') counts.excused += 1;
      } else if (accountCreatedDate && date < accountCreatedDate) {
        // Never count days before the user created their account as missed.
        prayers[prayer] = 'before_join';
      } else if (date < todayInZone) {
        prayers[prayer] = 'missed';
        counts.missed += 1;
      } else if (date > todayInZone) {
        // Never mark a future day's prayer as missed.
        prayers[prayer] = 'not_due';
        counts.notDue += 1;
      } else {
        prayers[prayer] = 'pending';
        counts.pending += 1;
      }
    }

    days.push({
      date,
      prayers,
      ...counts,
      level: getOnTimeLevel(counts.onTime),
    });
  }

  return days;
}
