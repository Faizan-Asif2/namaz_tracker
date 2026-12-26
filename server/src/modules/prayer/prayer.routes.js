import { Router } from 'express';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import {
  ASR_SCHOOLS,
  CALCULATION_METHODS,
  ISHA_END_EXPLANATION,
  ISHA_END_PREFERENCES,
  getDefaultPrayerSettings,
  locationSchema,
  settingsSchema,
} from './prayer.validation.js';

const router = Router();

const locationSelect = {
  latitude: true,
  longitude: true,
  timeZone: true,
  locationLabel: true,
  countryCode: true,
};

const settingsSelect = {
  countryCode: true,
  calculationMethod: true,
  asrSchool: true,
  ishaEndPreference: true,
};

function resolveSettings(userRecord) {
  const defaults = getDefaultPrayerSettings(userRecord.countryCode);
  return {
    calculationMethod: userRecord.calculationMethod || defaults.calculationMethod,
    asrSchool: userRecord.asrSchool || defaults.asrSchool,
    ishaEndPreference: userRecord.ishaEndPreference || defaults.ishaEndPreference,
  };
}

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

// Mounted at GET /api/prayer/settings — returns saved settings or country-aware defaults.
router.get('/settings', requireAuth, async (req, res) => {
  try {
    const record = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: settingsSelect,
    });

    return res.status(200).json({
      settings: resolveSettings(record),
      options: {
        calculationMethods: CALCULATION_METHODS,
        asrSchools: ASR_SCHOOLS,
        ishaEndPreferences: ISHA_END_PREFERENCES,
      },
      explanations: {
        ishaEndPreference: ISHA_END_EXPLANATION,
      },
    });
  } catch (error) {
    console.error('Failed to fetch prayer settings:', error.message);
    return res.status(500).json({ error: 'Could not load prayer settings right now' });
  }
});

// Mounted at PUT /api/prayer/settings — saves the user's chosen method, Asr school, and Isha rule.
router.put('/settings', requireAuth, async (req, res) => {
  const parsed = settingsSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your prayer settings',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { calculationMethod, asrSchool, ishaEndPreference } = parsed.data;

  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        calculationMethod,
        asrSchool,
        ishaEndPreference,
      },
      select: settingsSelect,
    });

    return res.status(200).json({
      settings: resolveSettings(updated),
    });
  } catch (error) {
    console.error('Failed to save prayer settings:', error.message);
    return res.status(500).json({ error: 'Could not save prayer settings right now' });
  }
});

export default router;
