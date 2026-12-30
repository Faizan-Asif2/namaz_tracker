import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import { getTodayDateString, parseDateString } from '../prayer/prayerTimes.service.js';
import { shiftDateString } from '../tracking/tracking.service.js';
import {
  buildObstacleSummary,
  buildWeeklyInsight,
  evaluateComebackProgress,
  getComebackStageConfig,
  summarizeQadaPlan,
} from './insights.service.js';

const router = Router();
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const REASONS = ['sleep', 'work', 'travel', 'other'];

const missedReasonSchema = z.object({
  date: z.string().trim().refine((v) => parseDateString(v) !== null, 'Date must be YYYY-MM-DD'),
  prayer: z.enum(PRAYERS),
  reason: z.enum(REASONS),
  note: z.string().trim().max(200).nullable().optional(),
});

const smartReminderSchema = z.object({
  prayer: z.enum(PRAYERS),
  minutesBeforeEnd: z.number().int().min(15).max(90).default(30),
});

const comebackStartSchema = z.object({
  preferredPrayer: z.enum(PRAYERS).optional(),
  advance: z.boolean().optional(),
});

const qadaPlanSchema = z.object({
  fajr: z.number().int().min(0).max(50000),
  dhuhr: z.number().int().min(0).max(50000),
  asr: z.number().int().min(0).max(50000),
  maghrib: z.number().int().min(0).max(50000),
  isha: z.number().int().min(0).max(50000),
  dailyTarget: z.number().int().min(1).max(25).default(1),
});

const qadaLogSchema = z.object({
  prayer: z.enum(PRAYERS),
});

// Mounted at PUT /api/insights/missed-reasons — optional reason for unmarked/missed prayers.
router.put('/missed-reasons', requireAuth, async (req, res) => {
  const parsed = missedReasonSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check the reason details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    if (parsed.data.date > todayInZone) {
      return res.status(400).json({ error: 'Cannot add a reason for a future date' });
    }

    const row = await prisma.missedReason.upsert({
      where: {
        userId_date_prayer: {
          userId: req.user.id,
          date: parsed.data.date,
          prayer: parsed.data.prayer,
        },
      },
      update: { reason: parsed.data.reason, note: parsed.data.note ?? null },
      create: {
        userId: req.user.id,
        date: parsed.data.date,
        prayer: parsed.data.prayer,
        reason: parsed.data.reason,
        note: parsed.data.note ?? null,
      },
    });
    return res.status(200).json({ missedReason: row });
  } catch (error) {
    console.error('Failed to save missed reason:', error.message);
    return res.status(500).json({ error: 'Could not save reason right now' });
  }
});

// Mounted at GET /api/insights/weekly — private 7-day insight & smart reminder suggestion.
router.get('/weekly', requireAuth, async (req, res) => {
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
    const fromDate = shiftDateString(todayInZone, -6);

    const [logs, missedReasons] = await Promise.all([
      prisma.prayerLog.findMany({
        where: { userId: req.user.id, date: { gte: fromDate, lte: todayInZone } },
        select: { date: true, prayer: true, status: true, reason: true },
      }),
      prisma.missedReason.findMany({
        where: { userId: req.user.id, date: { gte: fromDate, lte: todayInZone } },
        select: { date: true, prayer: true, reason: true },
      }),
    ]);

    const insight = buildWeeklyInsight({ logs, missedReasons, todayInZone, accountCreatedDate });
    return res.status(200).json(insight);
  } catch (error) {
    console.error('Failed to build weekly insight:', error.message);
    return res.status(500).json({ error: 'Could not load weekly insight right now' });
  }
});

// Mounted at POST /api/insights/smart-reminder/apply — saves earlier reminder for weakest prayer.
router.post('/smart-reminder/apply', requireAuth, async (req, res) => {
  const parsed = smartReminderSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please provide a valid prayer and lead time (15-90 min)' });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        earlyReminderPrayer: parsed.data.prayer,
        earlyReminderMinutes: parsed.data.minutesBeforeEnd,
        notifyEndingSoon: true,
      },
      select: {
        earlyReminderPrayer: true,
        earlyReminderMinutes: true,
        notifyEndingSoon: true,
      },
    });
    return res.status(200).json({
      message: `Smart reminder saved: ${parsed.data.minutesBeforeEnd} min before ${parsed.data.prayer} ends.`,
      smartReminder: updated,
    });
  } catch (error) {
    console.error('Failed to apply smart reminder:', error.message);
    return res.status(500).json({ error: 'Could not apply smart reminder right now' });
  }
});

// Mounted at GET /api/insights/comeback
router.get('/comeback', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    const goal = await prisma.comebackGoal.findUnique({ where: { userId: req.user.id } });

    if (!goal || !goal.active) {
      return res.status(200).json({ comeback: null });
    }

    const logs = await prisma.prayerLog.findMany({
      where: { userId: req.user.id, date: { gte: goal.startDate, lte: todayInZone } },
      select: { date: true, prayer: true, status: true },
    });

    return res.status(200).json({ comeback: evaluateComebackProgress(goal, logs, todayInZone) });
  } catch (error) {
    console.error('Failed to load comeback goal:', error.message);
    return res.status(500).json({ error: 'Could not load comeback goal right now' });
  }
});

// Mounted at POST /api/insights/comeback/start
router.post('/comeback/start', requireAuth, async (req, res) => {
  const parsed = comebackStartSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please check comeback goal details' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    const existing = await prisma.comebackGoal.findUnique({ where: { userId: req.user.id } });

    const nextStage = parsed.data.advance && existing ? Math.min(4, existing.stage + 1) : 1;
    const config = getComebackStageConfig(nextStage, parsed.data.preferredPrayer || 'fajr');

    const goal = await prisma.comebackGoal.upsert({
      where: { userId: req.user.id },
      update: {
        active: true,
        stage: config.stage,
        targetPrayers: JSON.stringify(config.targetPrayers),
        targetDays: config.targetDays,
        startDate: todayInZone,
      },
      create: {
        userId: req.user.id,
        active: true,
        stage: config.stage,
        targetPrayers: JSON.stringify(config.targetPrayers),
        targetDays: config.targetDays,
        startDate: todayInZone,
      },
    });

    return res.status(200).json({ comeback: evaluateComebackProgress(goal, [], todayInZone) });
  } catch (error) {
    console.error('Failed to start comeback goal:', error.message);
    return res.status(500).json({ error: 'Could not start comeback goal right now' });
  }
});

// Mounted at POST /api/insights/comeback/stop
router.post('/comeback/stop', requireAuth, async (req, res) => {
  try {
    await prisma.comebackGoal.updateMany({
      where: { userId: req.user.id },
      data: { active: false },
    });
    return res.status(200).json({ comeback: null, message: 'Comeback mode paused.' });
  } catch (error) {
    console.error('Failed to stop comeback goal:', error.message);
    return res.status(500).json({ error: 'Could not stop comeback mode right now' });
  }
});

// Mounted at GET /api/insights/obstacles?days=30 — ranked repetitive causes of missed/late prayers.
router.get('/obstacles', requireAuth, async (req, res) => {
  const rawDays = Number(req.query.days);
  const windowDays = Number.isFinite(rawDays) && rawDays >= 7 && rawDays <= 365 ? Math.floor(rawDays) : 30;

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });
    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');
    const fromDate = shiftDateString(todayInZone, -(windowDays - 1));

    const [logs, missedReasons] = await Promise.all([
      prisma.prayerLog.findMany({
        where: {
          userId: req.user.id,
          date: { gte: fromDate, lte: todayInZone },
          reason: { not: null },
        },
        select: { date: true, reason: true, reasonNote: true },
      }),
      prisma.missedReason.findMany({
        where: {
          userId: req.user.id,
          date: { gte: fromDate, lte: todayInZone },
        },
        select: { date: true, reason: true, note: true },
      }),
    ]);

    return res.status(200).json(
      buildObstacleSummary({ logs, missedReasons, from: fromDate, to: todayInZone })
    );
  } catch (error) {
    console.error('Failed to load obstacles summary:', error.message);
    return res.status(500).json({ error: 'Could not load obstacles summary right now' });
  }
});

// Mounted at GET /api/insights/qada-plan
router.get('/qada-plan', requireAuth, async (req, res) => {
  try {
    const plan = await prisma.qadaPlan.findUnique({ where: { userId: req.user.id } });
    return res.status(200).json({ plan: summarizeQadaPlan(plan) });
  } catch (error) {
    console.error('Failed to load qada plan:', error.message);
    return res.status(500).json({ error: 'Could not load qada plan right now' });
  }
});

// Mounted at PUT /api/insights/qada-plan
router.put('/qada-plan', requireAuth, async (req, res) => {
  const parsed = qadaPlanSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your qada numbers',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const plan = await prisma.qadaPlan.upsert({
      where: { userId: req.user.id },
      update: parsed.data,
      create: { userId: req.user.id, ...parsed.data },
    });
    return res.status(200).json({ plan: summarizeQadaPlan(plan) });
  } catch (error) {
    console.error('Failed to save qada plan:', error.message);
    return res.status(500).json({ error: 'Could not save qada plan right now' });
  }
});

// Mounted at POST /api/insights/qada-plan/log — subtracts 1 completed qada prayer safely.
router.post('/qada-plan/log', requireAuth, async (req, res) => {
  const parsed = qadaLogSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please pick a valid prayer name' });
  }

  try {
    const existing = await prisma.qadaPlan.findUnique({ where: { userId: req.user.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Please set up your qada recovery plan first' });
    }

    const prayerKey = parsed.data.prayer;
    const nextValue = Math.max(0, existing[prayerKey] - 1);
    const updated = await prisma.qadaPlan.update({
      where: { userId: req.user.id },
      data: { [prayerKey]: nextValue },
    });
    return res.status(200).json({ plan: summarizeQadaPlan(updated) });
  } catch (error) {
    console.error('Failed to log qada prayer:', error.message);
    return res.status(500).json({ error: 'Could not update qada plan right now' });
  }
});

export default router;
