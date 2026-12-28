import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../../db/prisma.js';
import { clearSessionCookie, requireAuth } from '../auth/session.service.js';

const router = Router();

const preferencesSchema = z.object({
  language: z.enum(['en', 'ur', 'roman_ur']).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  name: z.string().trim().min(2).max(80).optional(),
});

const deleteSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account'),
});

// Mounted at GET /api/account/preferences
router.get('/preferences', requireAuth, async (req, res) => {
  try {
    const preferences = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { name: true, language: true, theme: true },
    });
    return res.status(200).json({ preferences });
  } catch (error) {
    console.error('Failed to load account preferences:', error.message);
    return res.status(500).json({ error: 'Could not load preferences right now' });
  }
});

// Mounted at PUT /api/account/preferences
router.put('/preferences', requireAuth, async (req, res) => {
  const parsed = preferencesSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your display preferences',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const preferences = await prisma.user.update({
      where: { id: req.user.id },
      data: parsed.data,
      select: { name: true, language: true, theme: true },
    });
    return res.status(200).json({ preferences });
  } catch (error) {
    console.error('Failed to save account preferences:', error.message);
    return res.status(500).json({ error: 'Could not save preferences right now' });
  }
});

// Mounted at GET /api/account/export — returns all data owned by the logged-in user (no hashes/secrets).
router.get('/export', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const [
      profile,
      prayerLogs,
      excusedPeriods,
      missedReasons,
      comebackGoal,
      qadaPlan,
      notificationLogs,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          emailVerified: true,
          phoneNumber: true,
          phoneVerified: true,
          latitude: true,
          longitude: true,
          timeZone: true,
          locationLabel: true,
          countryCode: true,
          calculationMethod: true,
          asrSchool: true,
          ishaEndPreference: true,
          language: true,
          theme: true,
          notifyPrayerStart: true,
          notifyEndingSoon: true,
          earlyReminderPrayer: true,
          earlyReminderMinutes: true,
          createdAt: true,
        },
      }),
      prisma.prayerLog.findMany({
        where: { userId },
        orderBy: [{ date: 'asc' }, { prayer: 'asc' }],
        select: { date: true, prayer: true, status: true, reason: true, reasonNote: true, markedAt: true },
      }),
      prisma.excusedPeriod.findMany({
        where: { userId },
        orderBy: { startDate: 'asc' },
        select: { startDate: true, endDate: true },
      }),
      prisma.missedReason.findMany({
        where: { userId },
        orderBy: { date: 'asc' },
        select: { date: true, prayer: true, reason: true, note: true },
      }),
      prisma.comebackGoal.findUnique({
        where: { userId },
        select: { active: true, stage: true, targetPrayers: true, targetDays: true, startDate: true },
      }),
      prisma.qadaPlan.findUnique({
        where: { userId },
        select: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true, dailyTarget: true },
      }),
      prisma.notificationLog.findMany({
        where: { userId },
        orderBy: { sentAt: 'desc' },
        select: { date: true, prayer: true, type: true, status: true, sentAt: true },
      }),
    ]);

    res.setHeader('Content-Disposition', 'attachment; filename="namaz-tracker-export.json"');
    return res.status(200).json({
      exportedAt: new Date().toISOString(),
      profile,
      prayerLogs,
      excusedPeriods,
      missedReasons,
      comebackGoal,
      qadaPlan,
      notificationLogs,
    });
  } catch (error) {
    console.error('Account export failed:', error.message);
    return res.status(500).json({ error: 'Could not export your data right now' });
  }
});

// Mounted at DELETE /api/account — confirms password and deletes all user data via cascade.
router.delete('/', requireAuth, async (req, res) => {
  const parsed = deleteSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter your password to confirm deletion' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'Account not found' });
    }

    const matches = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Incorrect password' });
    }

    // Cascade deletes sessions, tokens, prayer logs, excused periods, notifications, plans.
    await prisma.user.delete({ where: { id: user.id } });
    clearSessionCookie(res);

    return res.status(200).json({ message: 'Your account and data have been permanently deleted.' });
  } catch (error) {
    console.error('Account deletion failed:', error.message);
    return res.status(500).json({ error: 'Could not delete your account right now' });
  }
});

export default router;
