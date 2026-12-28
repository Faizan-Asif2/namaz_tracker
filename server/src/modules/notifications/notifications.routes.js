import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import { getDailyEmailStatus, verifyUnsubscribeToken } from './email.service.js';
import { confirmPrayerWithToken, runNotificationTick } from './scheduler.service.js';

const router = Router();

const preferencesSchema = z.object({
  notifyPrayerStart: z.boolean().optional(),
  notifyEndingSoon: z.boolean().optional(),
  earlyReminderPrayer: z
    .enum(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
    .nullable()
    .optional(),
  earlyReminderMinutes: z.number().int().min(15).max(90).optional(),
});

const confirmSchema = z.object({
  token: z.string().trim().min(1, 'Confirmation token is required'),
  status: z.enum(['on_time', 'late']).optional(),
});

// Mounted at GET /api/notifications/preferences
router.get('/preferences', requireAuth, async (req, res) => {
  try {
    const prefs = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        notifyPrayerStart: true,
        notifyEndingSoon: true,
        earlyReminderPrayer: true,
        earlyReminderMinutes: true,
      },
    });
    const emailQuota = await getDailyEmailStatus();
    return res.status(200).json({ preferences: prefs, emailQuota });
  } catch (error) {
    console.error('Failed to load notification preferences:', error.message);
    return res.status(500).json({ error: 'Could not load notification preferences' });
  }
});

// Mounted at PUT /api/notifications/preferences
router.put('/preferences', requireAuth, async (req, res) => {
  const parsed = preferencesSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your notification settings',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: parsed.data,
      select: {
        notifyPrayerStart: true,
        notifyEndingSoon: true,
        earlyReminderPrayer: true,
        earlyReminderMinutes: true,
      },
    });
    return res.status(200).json({ preferences: updated });
  } catch (error) {
    console.error('Failed to save notification preferences:', error.message);
    return res.status(500).json({ error: 'Could not save notification preferences' });
  }
});

// Mounted at GET /api/notifications/logs — shows only the logged-in user's reminder history.
router.get('/logs', requireAuth, async (req, res) => {
  try {
    const logs = await prisma.notificationLog.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        date: true,
        prayer: true,
        type: true,
        status: true,
        errorMessage: true,
        sentAt: true,
      },
    });
    return res.status(200).json({ logs });
  } catch (error) {
    console.error('Failed to load notification logs:', error.message);
    return res.status(500).json({ error: 'Could not load notification logs' });
  }
});

// Mounted at POST /api/notifications/confirm-prayer — POST only so email scanners cannot auto-mark.
router.post('/confirm-prayer', async (req, res) => {
  const parsed = confirmSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'A valid confirmation token is required' });
  }

  try {
    const result = await confirmPrayerWithToken(parsed.data.token, parsed.data.status);
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    return res.status(200).json({
      message: 'Alhamdulillah — your prayer has been recorded.',
      log: result.log,
    });
  } catch (error) {
    console.error('Failed to confirm prayer:', error.message);
    return res.status(500).json({ error: 'Could not confirm prayer right now' });
  }
});

// Mounted at POST /api/notifications/unsubscribe — switches off reminder emails safely.
router.post('/unsubscribe', async (req, res) => {
  const token = req.body?.token;
  const userId = verifyUnsubscribeToken(token);

  if (!userId) {
    return res.status(400).json({ error: 'This unsubscribe link is invalid' });
  }

  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        notifyPrayerStart: false,
        notifyEndingSoon: false,
      },
    });
    return res.status(200).json({
      message: 'You have been unsubscribed from prayer reminder emails.',
    });
  } catch (error) {
    console.error('Unsubscribe failed:', error.message);
    return res.status(500).json({ error: 'Could not unsubscribe right now' });
  }
});

// Mounted at POST /api/notifications/tick — allows an external free cron (e.g. cron-job.org)
// to trigger the reminder check every minute on serverless hosts like Vercel.
router.post('/tick', async (req, res) => {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    return res.status(503).json({ error: 'CRON_SECRET is not configured' });
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = typeof req.headers['x-cron-secret'] === 'string'
    ? req.headers['x-cron-secret'].trim()
    : '';
  const provided = bearerToken || headerToken;

  const expectedBuf = Buffer.from(configuredSecret);
  const providedBuf = Buffer.from(provided);
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const stats = await runNotificationTick(new Date());
    return res.status(200).json({ ok: true, stats });
  } catch (error) {
    console.error('Scheduled notification tick failed:', error.message);
    return res.status(500).json({ error: 'Could not run notification tick right now' });
  }
});

export default router;
