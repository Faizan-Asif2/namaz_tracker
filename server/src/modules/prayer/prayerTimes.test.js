import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from '../auth/session.service.js';
import { calculatePrayerTimes } from './prayerTimes.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

describe('Prayer times calculation (adhan)', () => {
  it('follows the exact start and end time rules for all 5 prayers', () => {
    const result = calculatePrayerTimes({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      dateString: '2026-12-26',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
      ishaEndPreference: 'midnight',
    });

    const byKey = Object.fromEntries(result.prayers.map((p) => [p.key, p]));

    expect(result.prayers).toHaveLength(5);
    expect(byKey.fajr.end).toBe(result.sunrise.iso);
    expect(byKey.dhuhr.end).toBe(byKey.asr.start);
    expect(byKey.asr.end).toBe(byKey.maghrib.start);
    expect(byKey.maghrib.end).toBe(byKey.isha.start);
    expect(byKey.isha.end).toBe(result.islamicMidnight.iso);
    expect(result.hijriDate).toBeTruthy();
  });

  it('switches Isha end time between Islamic midnight and tomorrow Fajr', () => {
    const midnightResult = calculatePrayerTimes({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      dateString: '2026-06-21',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
      ishaEndPreference: 'midnight',
    });

    const fajrResult = calculatePrayerTimes({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      dateString: '2026-06-21',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
      ishaEndPreference: 'fajr',
    });

    const ishaMidnight = midnightResult.prayers.find((p) => p.key === 'isha');
    const ishaFajr = fajrResult.prayers.find((p) => p.key === 'isha');

    expect(new Date(ishaMidnight.end).getTime()).toBeLessThan(new Date(ishaFajr.end).getTime());
    expect(new Date(ishaFajr.end).getTime()).toBeGreaterThan(new Date(ishaFajr.start).getTime());
  });

  it('calculates Hanafi Asr later than Shafi Asr for the same city and date', () => {
    const shafi = calculatePrayerTimes({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      dateString: '2026-04-15',
      calculationMethod: 'Karachi',
      asrSchool: 'Shafi',
    });
    const hanafi = calculatePrayerTimes({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      dateString: '2026-04-15',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
    });

    const shafiAsr = new Date(shafi.prayers.find((p) => p.key === 'asr').start).getTime();
    const hanafiAsr = new Date(hanafi.prayers.find((p) => p.key === 'asr').start).getTime();

    expect(hanafiAsr).toBeGreaterThan(shafiAsr);
  });
});

describe('GET /api/prayer/times and /api/prayer/preview', () => {
  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('requires login and a saved location for /api/prayer/times', async () => {
    expect((await request(app).get('/api/prayer/times')).status).toBe(401);

    const passwordHash = await bcrypt.hash('strong-password-123', 4);
    const user = await prisma.user.create({
      data: { name: 'Usman', email: 'usman@example.com', passwordHash, emailVerified: true },
    });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usman@example.com', password: 'strong-password-123' });
    const cookie = extractCookieValue(loginRes.headers['set-cookie']);

    const noLocationRes = await request(app)
      .get('/api/prayer/times')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(noLocationRes.status).toBe(400);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        latitude: 24.8608,
        longitude: 67.0104,
        timeZone: 'Asia/Karachi',
        countryCode: 'PK',
      },
    });

    const badDateRes = await request(app)
      .get('/api/prayer/times?date=2026-02-30')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(badDateRes.status).toBe(400);

    const okRes = await request(app)
      .get('/api/prayer/times?date=2026-12-26')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.calculationMethod).toBe('Karachi');
    expect(okRes.body.asrSchool).toBe('Hanafi');
    expect(okRes.body.prayers).toHaveLength(5);
  });

  it('serves public /api/prayer/preview and rejects bad coordinates', async () => {
    const okRes = await request(app).get(
      '/api/prayer/preview?latitude=51.5072&longitude=-0.1276&timeZone=Europe/London&date=2026-06-21&countryCode=GB'
    );
    expect(okRes.status).toBe(200);
    expect(okRes.body.calculationMethod).toBe('MuslimWorldLeague');
    expect(okRes.body.prayers).toHaveLength(5);

    const badRes = await request(app).get(
      '/api/prayer/preview?latitude=999&longitude=0&timeZone=UTC'
    );
    expect(badRes.status).toBe(400);
  });
});
