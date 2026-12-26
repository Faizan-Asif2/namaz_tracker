import { Router } from 'express';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import { locationSchema } from './prayer.validation.js';

const router = Router();

const locationSelect = {
  latitude: true,
  longitude: true,
  timeZone: true,
  locationLabel: true,
  countryCode: true,
};

// Mounted at GET /api/prayer/location — returns only the logged-in user's saved location.
router.get('/location', requireAuth, async (req, res) => {
  try {
    const location = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: locationSelect,
    });

    return res.status(200).json({ location });
  } catch (error) {
    console.error('Failed to fetch location:', error.message);
    return res.status(500).json({ error: 'Could not load location right now' });
  }
});

// Mounted at PUT /api/prayer/location — saves latitude, longitude, and IANA time zone.
router.put('/location', requireAuth, async (req, res) => {
  const parsed = locationSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your location details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { latitude, longitude, timeZone, locationLabel, countryCode } = parsed.data;

  try {
    const location = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        latitude,
        longitude,
        timeZone,
        locationLabel: locationLabel ?? null,
        countryCode: countryCode ?? null,
      },
      select: locationSelect,
    });

    return res.status(200).json({ location });
  } catch (error) {
    console.error('Failed to save location:', error.message);
    return res.status(500).json({ error: 'Could not save location right now' });
  }
});

export default router;
