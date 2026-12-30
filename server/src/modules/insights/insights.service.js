import { shiftDateString } from '../tracking/tracking.service.js';

const PRAYERS = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

function isWeekend(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

// Analyses the last 7 days strictly for one user and returns gentle, private insights.
export function buildWeeklyInsight({ logs, missedReasons = [], todayInZone, accountCreatedDate = null }) {
  const fromDate = shiftDateString(todayInZone, -6);
  const byKey = new Map();
  const reasonCounts = new Map();
  const perPrayer = {};

  for (const { key, label } of PRAYERS) {
    perPrayer[key] = {
      key,
      label,
      onTime: 0,
      late: 0,
      qada: 0,
      excused: 0,
      missed: 0,
      weekdayStruggles: 0,
      weekendStruggles: 0,
    };
  }

  for (const log of logs) {
    if (log.date < fromDate || log.date > todayInZone) continue;
    byKey.set(`${log.date}:${log.prayer}`, log);
    const bucket = perPrayer[log.prayer];
    if (!bucket) continue;

    if (log.status === 'on_time') bucket.onTime += 1;
    else if (log.status === 'late') {
      bucket.late += 1;
      if (isWeekend(log.date)) bucket.weekendStruggles += 1;
      else bucket.weekdayStruggles += 1;
    } else if (log.status === 'qada') {
      bucket.qada += 1;
      if (isWeekend(log.date)) bucket.weekendStruggles += 1;
      else bucket.weekdayStruggles += 1;
    } else if (log.status === 'excused') bucket.excused += 1;

    if (log.reason) {
      reasonCounts.set(log.reason, (reasonCounts.get(log.reason) || 0) + 1);
    }
  }

  for (const mr of missedReasons) {
    if (mr.date < fromDate || mr.date > todayInZone) continue;
    if (mr.reason) {
      reasonCounts.set(mr.reason, (reasonCounts.get(mr.reason) || 0) + 1);
    }
  }

  // Count unmarked past days (up to yesterday, never before account creation) as missed.
  for (let offset = -6; offset <= -1; offset += 1) {
    const date = shiftDateString(todayInZone, offset);
    if (accountCreatedDate && date < accountCreatedDate) {
      continue;
    }
    for (const { key } of PRAYERS) {
      if (!byKey.has(`${date}:${key}`)) {
        perPrayer[key].missed += 1;
        if (isWeekend(date)) perPrayer[key].weekendStruggles += 1;
        else perPrayer[key].weekdayStruggles += 1;
      }
    }
  }

  let weakest = null;
  let highestStruggle = 0;

  for (const { key } of PRAYERS) {
    const item = perPrayer[key];
    const struggleScore = item.late + item.missed + item.qada;
    if (struggleScore > highestStruggle) {
      highestStruggle = struggleScore;
      weakest = item;
    }
  }

  let topReason = null;
  let topReasonCount = 0;
  for (const [reason, count] of reasonCounts.entries()) {
    if (count > topReasonCount) {
      topReason = reason;
      topReasonCount = count;
    }
  }

  let headline = 'A calm and steady week — keep going at your own gentle pace.';
  let smartReminderSuggestion = null;

  if (weakest && highestStruggle >= 2) {
    const dayPattern =
      weakest.weekdayStruggles > weakest.weekendStruggles
        ? 'on weekdays'
        : weakest.weekendStruggles > weakest.weekdayStruggles
          ? 'on weekends'
          : 'this week';

    const mainIssue =
      weakest.late >= weakest.missed ? 'late' : 'missed';

    headline = `${weakest.label} is most often ${mainIssue} ${dayPattern}.`;
    if (topReason) {
      headline += ` Most common reason: ${topReason}.`;
    }

    smartReminderSuggestion = {
      prayer: weakest.key,
      label: weakest.label,
      recommendedMinutesBeforeEnd: 30,
      message: `Would you like an earlier 30-minute reminder for ${weakest.label}?`,
    };
  }

  const totalOnTime = Object.values(perPrayer).reduce((sum, item) => sum + item.onTime, 0);

  return {
    from: fromDate,
    to: todayInZone,
    totalOnTime,
    headline,
    topReason,
    weakestPrayer: weakest ? weakest.key : null,
    smartReminderSuggestion,
    breakdown: perPrayer,
  };
}

// Gentle progression stages for Comeback Mode: start small and grow step by step.
export function getComebackStageConfig(stage, preferredPrayer = 'fajr') {
  const safePrayer = PRAYERS.some((p) => p.key === preferredPrayer) ? preferredPrayer : 'fajr';
  if (stage <= 1) {
    return { stage: 1, targetPrayers: [safePrayer], targetDays: 3 };
  }
  if (stage === 2) {
    const second = safePrayer === 'fajr' ? 'maghrib' : 'fajr';
    return { stage: 2, targetPrayers: [safePrayer, second], targetDays: 5 };
  }
  if (stage === 3) {
    return { stage: 3, targetPrayers: ['fajr', 'asr', 'maghrib'], targetDays: 7 };
  }
  return {
    stage: 4,
    targetPrayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'],
    targetDays: 7,
  };
}

export function evaluateComebackProgress(goal, logs, todayInZone) {
  if (!goal || !goal.active) {
    return null;
  }

  let targetPrayers = ['fajr'];
  try {
    const parsed = JSON.parse(goal.targetPrayers);
    if (Array.isArray(parsed) && parsed.length > 0) {
      targetPrayers = parsed;
    }
  } catch {
    targetPrayers = ['fajr'];
  }

  const byDate = new Map();
  for (const log of logs) {
    if (log.date < goal.startDate || log.date > todayInZone) continue;
    if (!byDate.has(log.date)) byDate.set(log.date, new Map());
    byDate.get(log.date).set(log.prayer, log.status);
  }

  let completedDays = 0;
  let cursor = goal.startDate;
  while (cursor <= todayInZone) {
    const dayMap = byDate.get(cursor);
    const allMet = targetPrayers.every((p) => dayMap?.get(p) === 'on_time');
    if (allMet) completedDays += 1;
    cursor = shiftDateString(cursor, 1);
  }

  const readyToLevelUp = completedDays >= goal.targetDays && goal.stage < 4;
  const completedAllStages = completedDays >= goal.targetDays && goal.stage >= 4;

  return {
    active: goal.active,
    stage: goal.stage,
    targetPrayers,
    targetDays: goal.targetDays,
    startDate: goal.startDate,
    completedDays,
    readyToLevelUp,
    completedAllStages,
    message: completedAllStages
      ? 'MashaAllah! You completed the full comeback journey.'
      : readyToLevelUp
        ? 'Beautiful progress! You are ready for the next small step.'
        : `Gentle goal: ${targetPrayers.join(', ')} on time (${completedDays}/${goal.targetDays} days).`,
  };
}

export function summarizeQadaPlan(plan) {
  if (!plan) {
    return {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
      dailyTarget: 1,
      totalRemaining: 0,
      estimatedDays: 0,
    };
  }

  const totalRemaining = plan.fajr + plan.dhuhr + plan.asr + plan.maghrib + plan.isha;
  const dailyTarget = Math.max(1, plan.dailyTarget || 1);
  return {
    fajr: plan.fajr,
    dhuhr: plan.dhuhr,
    asr: plan.asr,
    maghrib: plan.maghrib,
    isha: plan.isha,
    dailyTarget,
    totalRemaining,
    estimatedDays: totalRemaining === 0 ? 0 : Math.ceil(totalRemaining / dailyTarget),
  };
}

const KNOWN_REASONS = ['sleep', 'work', 'travel', 'other'];

// Counts the user's most repetitive recorded reasons across late/qada logs and missed reasons
// so they can focus gently on overcoming their #1 real-life obstacle.
export function buildObstacleSummary({ logs = [], missedReasons = [], from, to }) {
  const counts = { sleep: 0, work: 0, travel: 0, other: 0 };
  const customMap = new Map();

  // Groups manually typed notes case-insensitively so "Migraine" and "migraine" count together.
  const recordCustomNote = (rawNote) => {
    if (typeof rawNote !== 'string') return;
    const trimmed = rawNote.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    const existing = customMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      customMap.set(key, { label: trimmed, count: 1 });
    }
  };

  for (const log of logs) {
    if (log.date < from || log.date > to) continue;
    if (log.reason && Object.hasOwn(counts, log.reason)) {
      counts[log.reason] += 1;
      if (log.reason === 'other') {
        recordCustomNote(log.reasonNote);
      }
    }
  }

  for (const mr of missedReasons) {
    if (mr.date < from || mr.date > to) continue;
    if (mr.reason && Object.hasOwn(counts, mr.reason)) {
      counts[mr.reason] += 1;
      if (mr.reason === 'other') {
        recordCustomNote(mr.note);
      }
    }
  }

  const totalRecorded = Object.values(counts).reduce((sum, n) => sum + n, 0);

  const causes = KNOWN_REASONS.map((reason) => ({
    reason,
    count: counts[reason],
    percent: totalRecorded > 0 ? Math.round((counts[reason] / totalRecorded) * 100) : 0,
  })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  const customReasons = Array.from(customMap.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 10)
    .map((item) => ({
      label: item.label,
      count: item.count,
      percent: totalRecorded > 0 ? Math.round((item.count / totalRecorded) * 100) : 0,
    }));

  const topReason = causes[0] && causes[0].count > 0 ? causes[0].reason : null;

  return {
    from,
    to,
    totalRecorded,
    topReason,
    causes,
    customReasons,
  };
}
