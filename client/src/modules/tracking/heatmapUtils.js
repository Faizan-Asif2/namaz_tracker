// Pure helpers for grouping daily history records into a 52-week contribution heatmap.

export const PRAYER_ORDER = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

export const WEEKDAY_LABELS = [
  { row: 0, text: 'Sun' },
  { row: 1, text: 'Mon' },
  { row: 3, text: 'Wed' },
  { row: 5, text: 'Fri' },
];

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// Text + symbol metadata so status is never communicated by color alone.
export const STATUS_META = {
  on_time: {
    label: 'On time',
    symbol: '✓',
    badgeClass: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  },
  late: {
    label: 'Late',
    symbol: '◷',
    badgeClass: 'border-amber-300/50 bg-amber-400/15 text-amber-200',
  },
  qada: {
    label: 'Qada',
    symbol: '↺',
    badgeClass: 'border-teal-300/40 bg-teal-500/15 text-teal-200',
  },
  excused: {
    label: 'Excused',
    symbol: '⏸',
    badgeClass: 'border-sky-300/40 bg-sky-500/15 text-sky-200',
  },
  missed: {
    label: 'Missed',
    symbol: '—',
    badgeClass: 'border-emerald-800 bg-emerald-950/90 text-emerald-100/55',
  },
  pending: {
    label: 'Pending',
    symbol: '•',
    badgeClass: 'border-emerald-600/50 bg-emerald-900/40 text-emerald-100/80',
  },
  not_due: {
    label: 'Not yet due',
    symbol: '○',
    badgeClass: 'border-emerald-800/80 bg-emerald-950/60 text-emerald-100/55',
  },
  before_join: {
    label: 'Before joining',
    symbol: '·',
    badgeClass: 'border-emerald-900/60 bg-emerald-950/40 text-emerald-100/40',
  },
};

export function getDayOfWeekUtc(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Sun..6=Sat
}

export function buildHeatmapWeeks(days) {
  if (!Array.isArray(days) || days.length === 0) {
    return { weeks: [], monthLabels: [] };
  }

  const weeks = [];
  const monthLabels = [];
  let currentWeek = new Array(getDayOfWeekUtc(days[0].date)).fill(null);
  let lastMonthSeen = null;

  for (const day of days) {
    const [, monthStr] = day.date.split('-');
    const monthIndex = Number(monthStr) - 1;

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }

    const weekIndex = weeks.length;
    if (monthIndex !== lastMonthSeen) {
      monthLabels.push({ weekIndex, label: MONTH_NAMES[monthIndex] });
      lastMonthSeen = monthIndex;
    }

    currentWeek.push(day);
  }

  while (currentWeek.length > 0 && currentWeek.length < 7) {
    currentWeek.push(null);
  }
  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  return { weeks, monthLabels };
}

// Clearly labeled preview-only generator used only while logged out so the UI can be inspected.
export function buildPreviewDays(totalDays = 365) {
  const days = [];
  const today = new Date();
  const baseUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());

  for (let offset = -(totalDays - 1); offset <= 0; offset += 1) {
    const dateObj = new Date(baseUtc + offset * 24 * 60 * 60 * 1000);
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getUTCDate()).padStart(2, '0');
    const date = `${y}-${m}-${d}`;

    const seed = Math.abs((offset * 7 + Number(d) * 3) % 11);
    const prayers = {};
    let onTime = 0;
    let late = 0;
    let qada = 0;
    let excused = 0;
    let missed = 0;

    const pattern =
      seed === 0
        ? ['excused', 'excused', 'excused', 'excused', 'excused']
        : seed <= 2
          ? ['on_time', 'on_time', 'on_time', 'on_time', 'on_time']
          : seed <= 4
            ? ['on_time', 'on_time', 'on_time', 'on_time', 'late']
            : seed <= 6
              ? ['on_time', 'on_time', 'on_time', 'qada', 'missed']
              : seed <= 8
                ? ['on_time', 'late', 'missed', 'missed', 'on_time']
                : ['missed', 'missed', 'missed', 'missed', 'missed'];

    PRAYER_ORDER.forEach((p, idx) => {
      const status = offset === 0 ? 'pending' : pattern[idx];
      prayers[p.key] = status;
      if (status === 'on_time') onTime += 1;
      else if (status === 'late') late += 1;
      else if (status === 'qada') qada += 1;
      else if (status === 'excused') excused += 1;
      else if (status === 'missed') missed += 1;
    });

    const level =
      onTime >= 5 ? 4 : onTime === 4 ? 3 : onTime === 3 ? 2 : onTime >= 1 ? 1 : 0;

    days.push({
      date,
      prayers,
      onTime,
      late,
      qada,
      excused,
      missed,
      pending: offset === 0 ? 5 : 0,
      notDue: 0,
      level,
    });
  }

  return days;
}
