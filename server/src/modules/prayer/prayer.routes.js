import { Router } from 'express';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../auth/session.service.js';
import {
  ASR_SCHOOLS,
  CALCULATION_METHODS,
  ISHA_END_EXPLANATION,
  ISHA_END_PREFERENCES,
  getDefaultPrayerSettings,
  isValidTimeZone,
  locationSchema,
  settingsSchema,
} from './prayer.validation.js';
import {
  calculatePrayerTimes,
  getTodayDateString,
  parseDateString,
} from './prayerTimes.service.js';
import { calculateQibla } from './qibla.service.js';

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

// Mounted at GET /api/prayer/times?date=YYYY-MM-DD — uses the logged-in user's saved settings.
router.get('/times', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { ...locationSelect, ...settingsSelect },
    });

    if (user.latitude === null || user.longitude === null || !user.timeZone) {
      return res.status(400).json({
        error: 'Please save your location before requesting prayer times',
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

    const settings = resolveSettings(user);
    const schedule = calculatePrayerTimes({
      latitude: user.latitude,
      longitude: user.longitude,
      timeZone: user.timeZone,
      dateString,
      ...settings,
    });

    return res.status(200).json(schedule);
  } catch (error) {
    console.error('Failed to calculate prayer times:', error.message);
    return res.status(500).json({ error: 'Could not calculate prayer times right now' });
  }
});

// Mounted at GET /api/prayer/preview — public read-only calculation with no personal data.
router.get('/preview', (req, res) => {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);
  const timeZone = typeof req.query.timeZone === 'string' ? req.query.timeZone.trim() : '';
  const countryCode =
    typeof req.query.countryCode === 'string' ? req.query.countryCode.trim().toUpperCase() : null;

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return res.status(400).json({ error: 'Latitude must be between -90 and 90' });
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return res.status(400).json({ error: 'Longitude must be between -180 and 180' });
  }
  if (!isValidTimeZone(timeZone)) {
    return res.status(400).json({ error: 'Please provide a valid IANA time zone' });
  }

  const defaults = getDefaultPrayerSettings(countryCode);
  const calculationMethod =
    typeof req.query.method === 'string' && CALCULATION_METHODS.includes(req.query.method)
      ? req.query.method
      : defaults.calculationMethod;
  const asrSchool =
    typeof req.query.asr === 'string' && ASR_SCHOOLS.includes(req.query.asr)
      ? req.query.asr
      : defaults.asrSchool;
  const ishaEndPreference =
    typeof req.query.ishaEnd === 'string' && ISHA_END_PREFERENCES.includes(req.query.ishaEnd)
      ? req.query.ishaEnd
      : defaults.ishaEndPreference;

  const dateString =
    typeof req.query.date === 'string' && req.query.date.trim()
      ? req.query.date.trim()
      : getTodayDateString(timeZone);

  if (!parseDateString(dateString)) {
    return res.status(400).json({ error: 'Please provide a valid date in YYYY-MM-DD format' });
  }

  const schedule = calculatePrayerTimes({
    latitude,
    longitude,
    timeZone,
    dateString,
    calculationMethod,
    asrSchool,
    ishaEndPreference,
  });

  return res.status(200).json(schedule);
});

// Mounted at GET /api/prayer/qibla — calculates Qibla from the logged-in user's saved location.
router.get('/qibla', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: locationSelect,
    });

    if (user.latitude === null || user.longitude === null) {
      return res.status(400).json({
        error: 'Please save your location before checking Qibla direction',
      });
    }

    const qibla = calculateQibla(user.latitude, user.longitude);
    return res.status(200).json({
      ...qibla,
      locationLabel: user.locationLabel,
      timeZone: user.timeZone,
    });
  } catch (error) {
    console.error('Failed to calculate Qibla:', error.message);
    return res.status(500).json({ error: 'Could not calculate Qibla direction right now' });
  }
});

// Mounted at GET /api/prayer/qibla/preview?latitude=&longitude= — public read-only bearing.
router.get('/qibla/preview', (req, res) => {
  const latitude = Number(req.query.latitude);
  const longitude = Number(req.query.longitude);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return res.status(400).json({ error: 'Latitude must be between -90 and 90' });
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return res.status(400).json({ error: 'Longitude must be between -180 and 180' });
  }

  return res.status(200).json(calculateQibla(latitude, longitude));
});

export default router;
