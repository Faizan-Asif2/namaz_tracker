import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import { getDefaultPrayerSettings } from '../prayer/prayer.validation.js';
import {
  calculatePrayerTimes,
  getTodayDateString,
  parseDateString,
} from '../prayer/prayerTimes.service.js';
import {
  buildDaySummary,
  buildHistoryDays,
  daysBetweenInclusive,
  resolveDisplayStatus,
  shiftDateString,
} from './tracking.service.js';

const router = Router();

const PRAYER_NAMES = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
// `missed` is intentionally excluded because it is calculated on read, never saved.
const MARKABLE_STATUSES = ['on_time', 'late', 'qada', 'excused'];
const PRAYER_REASONS = ['sleep', 'work', 'travel', 'other'];

const markPrayerSchema = z.object({
  date: z
    .string({ required_error: 'Date is required' })
    .trim()
    .refine((value) => parseDateString(value) !== null, 'Date must be valid YYYY-MM-DD'),
  prayer: z.enum(PRAYER_NAMES, {
    errorMap: () => ({ message: 'Prayer must be fajr, dhuhr, asr, maghrib, or isha' }),
  }),
  status: z.enum(MARKABLE_STATUSES, {
    errorMap: () => ({ message: 'Status must be on_time, late, qada, or excused' }),
  }),
  reason: z.enum(PRAYER_REASONS).nullable().optional(),
  reasonNote: z.string().trim().max(200).nullable().optional(),
});

const userPrayerProfileSelect = {
  latitude: true,
  longitude: true,
  timeZone: true,
  countryCode: true,
  calculationMethod: true,
  asrSchool: true,
  ishaEndPreference: true,
};

// Mounted at GET /api/tracking/day?date=YYYY-MM-DD
router.get('/day', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: userPrayerProfileSelect,
    });

    if (user.latitude === null || user.longitude === null || !user.timeZone) {
      return res.status(400).json({
        error: 'Please save your location before tracking prayers',
      });
    }

    const dateString =
      typeof req.query.date === 'string' && req.query.date.trim()
        ? req.query.date.trim()
        : getTodayDateString(user.timeZone);

    if (!parseDateString(dateString)) {
      return res.status(400).json({
        error: 'Please provide a valid date in YYYY-MM-DD format',
      });
    }

    const defaults = getDefaultPrayerSettings(user.countryCode);
    const schedule = calculatePrayerTimes({
      latitude: user.latitude,
      longitude: user.longitude,
      timeZone: user.timeZone,
      dateString,
      calculationMethod: user.calculationMethod || defaults.calculationMethod,
      asrSchool: user.asrSchool || defaults.asrSchool,
      ishaEndPreference: user.ishaEndPreference || defaults.ishaEndPreference,
    });

    const logs = await prisma.prayerLog.findMany({
      where: { userId: req.user.id, date: dateString },
    });
    const missedReasons = await prisma.missedReason.findMany({
      where: { userId: req.user.id, date: dateString },
    });
    const logsByPrayer = new Map(logs.map((row) => [row.prayer, row]));
    const missedReasonByPrayer = new Map(missedReasons.map((row) => [row.prayer, row]));
    const nowMs = Date.now();

    const prayers = schedule.prayers.map((window) => {
      const logRow = logsByPrayer.get(window.key);
      const display = resolveDisplayStatus(window, logRow, nowMs);
      const missedReasonRow = missedReasonByPrayer.get(window.key);
      return {
        ...window,
        ...display,
        reason: logRow?.reason ?? (display.status === 'missed' ? missedReasonRow?.reason ?? null : null),
        reasonNote:
          logRow?.reasonNote ?? (display.status === 'missed' ? missedReasonRow?.note ?? null : null),
      };
    });

    return res.status(200).json({
      date: dateString,
      hijriDate: schedule.hijriDate,
      timeZone: user.timeZone,
      prayers,
      summary: buildDaySummary(prayers),
    });
  } catch (error) {
    console.error('Failed to load tracked day:', error.message);
    return res.status(500).json({ error: 'Could not load prayer records right now' });
  }
});

// Mounted at PUT /api/tracking/logs — creates or updates the user's single row for a prayer.
router.put('/logs', requireAuth, async (req, res) => {
  const parsed = markPrayerSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your prayer record details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { date, prayer, status, reason, reasonNote } = parsed.data;
  const keepReason = status === 'late' || status === 'qada';
  const savedReason = keepReason ? reason ?? null : null;
  const savedNote = keepReason ? reasonNote ?? null : null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });

    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    if (date > todayInZone) {
      return res.status(400).json({
        error: 'Cannot mark prayers for a future date',
      });
    }

    const log = await prisma.prayerLog.upsert({
      where: {
        userId_date_prayer: {
          userId: req.user.id,
          date,
          prayer,
        },
      },
      update: { status, reason: savedReason, reasonNote: savedNote },
      create: {
        userId: req.user.id,
        date,
        prayer,
        status,
        reason: savedReason,
        reasonNote: savedNote,
      },
    });

    return res.status(200).json({ log });
  } catch (error) {
    console.error('Failed to mark prayer:', error.message);
    return res.status(500).json({ error: 'Could not save prayer record right now' });
  }
});

// Mounted at DELETE /api/tracking/logs/:date/:prayer — undo a wrong mark.
router.delete('/logs/:date/:prayer', requireAuth, async (req, res) => {
  const { date, prayer } = req.params;

  if (!parseDateString(date) || !PRAYER_NAMES.includes(prayer)) {
    return res.status(400).json({
      error: 'Please provide a valid date (YYYY-MM-DD) and prayer name',
    });
  }

  try {
    // Scope deleteMany to req.user.id so nobody can delete another user's mark.
    const result = await prisma.prayerLog.deleteMany({
      where: {
        userId: req.user.id,
        date,
        prayer,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        error: 'No saved mark found for that prayer',
      });
    }

    return res.status(200).json({
      message: 'Prayer mark undone',
      date,
      prayer,
    });
  } catch (error) {
    console.error('Failed to undo prayer mark:', error.message);
    return res.status(500).json({ error: 'Could not undo prayer mark right now' });
  }
});

const MAX_HISTORY_DAYS = 366;

// Mounted at GET /api/tracking/history?from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/history', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true, createdAt: true },
    });

    const timeZone = user?.timeZone || 'UTC';
    const todayInZone = getTodayDateString(timeZone);
    const accountCreatedDate = user?.createdAt
      ? getTodayDateString(timeZone, user.createdAt)
      : todayInZone;

    const to =
      typeof req.query.to === 'string' && req.query.to.trim()
        ? req.query.to.trim()
        : todayInZone;

    // By default, history starts from the day the account was created (capped to 365 days back).
    const rollingYearStart = shiftDateString(to, -364);
    const defaultFrom =
      accountCreatedDate > rollingYearStart ? accountCreatedDate : rollingYearStart;
    const clampedDefaultFrom = defaultFrom > to ? to : defaultFrom;

    const from =
      typeof req.query.from === 'string' && req.query.from.trim()
        ? req.query.from.trim()
        : clampedDefaultFrom;

    if (!parseDateString(from) || !parseDateString(to)) {
      return res.status(400).json({
        error: 'Please provide valid from and to dates in YYYY-MM-DD format',
      });
    }

    if (from > to) {
      return res.status(400).json({
        error: 'The "from" date must be on or before the "to" date',
      });
    }

    if (daysBetweenInclusive(from, to) > MAX_HISTORY_DAYS) {
      return res.status(400).json({
        error: 'Date range cannot exceed 366 days',
      });
    }

    const logs = await prisma.prayerLog.findMany({
      where: {
        userId: req.user.id,
        date: { gte: from, lte: to },
      },
    });

    const days = buildHistoryDays({ from, to, logs, todayInZone, accountCreatedDate });

    return res.status(200).json({ from, to, timeZone, accountCreatedDate, days });
  } catch (error) {
    console.error('Failed to load prayer history:', error.message);
    return res.status(500).json({ error: 'Could not load prayer history right now' });
  }
});

export default router;
