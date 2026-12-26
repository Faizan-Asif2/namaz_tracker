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
