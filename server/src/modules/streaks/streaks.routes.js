import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import { getTodayDateString, parseDateString } from '../prayer/prayerTimes.service.js';
import { calculateStreaks, isDateInExcusedPeriod } from './streaks.service.js';

const router = Router();

const excusedDateSchema = z.object({
  date: z
    .string()
    .trim()
    .refine((value) => parseDateString(value) !== null, 'Date must be valid YYYY-MM-DD')
    .optional(),
});

// Mounted at GET /api/streaks — computes streaks strictly from the logged-in user's records.
router.get('/', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });

    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');

    const [logs, excusedPeriods] = await Promise.all([
      prisma.prayerLog.findMany({
        where: {
          userId: req.user.id,
          date: { lte: todayInZone },
        },
        select: {
          date: true,
          prayer: true,
          status: true,
        },
      }),
      prisma.excusedPeriod.findMany({
        where: { userId: req.user.id },
        select: {
          id: true,
          startDate: true,
          endDate: true,
        },
        orderBy: { startDate: 'desc' },
      }),
    ]);

    const streaks = calculateStreaks({ logs, todayInZone, excusedPeriods });
    return res.status(200).json(streaks);
  } catch (error) {
    console.error('Failed to calculate streaks:', error.message);
    return res.status(500).json({ error: 'Could not calculate streaks right now' });
  }
});

// Mounted at GET /api/streaks/excused — strictly private to the logged-in user.
router.get('/excused', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');

    const periods = await prisma.excusedPeriod.findMany({
      where: { userId: req.user.id },
      select: { id: true, startDate: true, endDate: true, createdAt: true },
      orderBy: { startDate: 'desc' },
    });

    const active = isDateInExcusedPeriod(todayInZone, periods);
    const activePeriod = periods.find((p) => !p.endDate) || null;

    return res.status(200).json({
      active,
      activePeriod,
      periods,
      message: active
        ? 'Excused mode is on. Your streaks are paused peacefully and remain private.'
        : 'Excused mode is off.',
    });
  } catch (error) {
    console.error('Failed to load excused mode:', error.message);
    return res.status(500).json({ error: 'Could not load excused mode right now' });
  }
});

// Mounted at POST /api/streaks/excused/start — starts private excused mode.
router.post('/excused/start', requireAuth, async (req, res) => {
  const parsed = excusedDateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please provide a valid start date in YYYY-MM-DD format',
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    const startDate = parsed.data.date || todayInZone;

    if (startDate > todayInZone) {
      return res.status(400).json({ error: 'Excused mode cannot start on a future date' });
    }

    const existing = await prisma.excusedPeriod.findFirst({
      where: { userId: req.user.id, endDate: null },
    });

    if (existing) {
      return res.status(200).json({
        active: true,
        period: existing,
        message: 'Excused mode is already active and private to you.',
      });
    }

    const period = await prisma.excusedPeriod.create({
      data: {
        userId: req.user.id,
        startDate,
        endDate: null,
      },
      select: { id: true, startDate: true, endDate: true, createdAt: true },
    });

    return res.status(201).json({
      active: true,
      period,
      message: 'Streak paused peacefully — return whenever you are ready.',
    });
  } catch (error) {
    console.error('Failed to start excused mode:', error.message);
    return res.status(500).json({ error: 'Could not start excused mode right now' });
  }
});

// Mounted at POST /api/streaks/excused/end — ends the active private excused period.
router.post('/excused/end', requireAuth, async (req, res) => {
  const parsed = excusedDateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please provide a valid end date in YYYY-MM-DD format',
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    const endDate = parsed.data.date || todayInZone;

    const activePeriod = await prisma.excusedPeriod.findFirst({
      where: { userId: req.user.id, endDate: null },
      orderBy: { startDate: 'desc' },
    });

    if (!activePeriod) {
      return res.status(404).json({ error: 'Excused mode is not currently active' });
    }

    if (endDate < activePeriod.startDate) {
      return res.status(400).json({
        error: 'End date cannot be earlier than the start date',
      });
    }

    const period = await prisma.excusedPeriod.update({
      where: { id: activePeriod.id },
      data: { endDate },
      select: { id: true, startDate: true, endDate: true, createdAt: true },
    });

    return res.status(200).json({
      active: false,
      period,
      message: 'Welcome back. Your streaks are ready to continue gently.',
    });
  } catch (error) {
    console.error('Failed to end excused mode:', error.message);
    return res.status(500).json({ error: 'Could not end excused mode right now' });
  }
});

export default router;
