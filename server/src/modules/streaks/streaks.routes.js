import { Router } from 'express';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import { getTodayDateString } from '../prayer/prayerTimes.service.js';
import { calculateStreaks } from './streaks.service.js';

const router = Router();

// Mounted at GET /api/streaks — computes streaks strictly from the logged-in user's records.
router.get('/', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { timeZone: true },
    });

    const todayInZone = getTodayDateString(user?.timeZone || 'UTC');

    const logs = await prisma.prayerLog.findMany({
      where: {
        userId: req.user.id,
        date: { lte: todayInZone },
      },
      select: {
        date: true,
        prayer: true,
        status: true,
      },
    });

    const streaks = calculateStreaks({ logs, todayInZone });
    return res.status(200).json(streaks);
  } catch (error) {
    console.error('Failed to calculate streaks:', error.message);
    return res.status(500).json({ error: 'Could not calculate streaks right now' });
  }
});

export default router;
