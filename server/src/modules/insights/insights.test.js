import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from '../auth/session.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

describe('Module 7: Reasons, weekly insight, smart reminder, comeback, and qada plan', () => {
  beforeEach(async () => {
    await prisma.missedReason.deleteMany();
    await prisma.comebackGoal.deleteMany();
    await prisma.qadaPlan.deleteMany();
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await prisma.missedReason.deleteMany();
    await prisma.comebackGoal.deleteMany();
    await prisma.qadaPlan.deleteMany();
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  async function createAndLoginUser(email = 'sara@example.com') {
    const passwordHash = await bcrypt.hash('safe-password-123', 4);
    const user = await prisma.user.create({
      data: {
        name: 'Sara',
        email,
        passwordHash,
        emailVerified: true,
        latitude: 31.5204,
        longitude: 74.3587,
        timeZone: 'Asia/Karachi',
        countryCode: 'PK',
      },
    });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'safe-password-123' });
    return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
  }

  it('saves optional reason on late prayers and missed prayers, builds insight, and applies smart reminder', async () => {
    const { user, cookie } = await createAndLoginUser();

    // Mark Asr late twice on weekdays with reason "work"
    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: '2026-12-24', prayer: 'asr', status: 'late', reason: 'work' });

    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: '2026-12-25', prayer: 'asr', status: 'late', reason: 'work' });

    // Record optional reason for an unmarked/missed Fajr
    const missedRes = await request(app)
      .put('/api/insights/missed-reasons')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: '2026-12-25', prayer: 'fajr', reason: 'sleep' });
    expect(missedRes.status).toBe(200);

    const insightRes = await request(app)
      .get('/api/insights/weekly')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(insightRes.status).toBe(200);
    expect(insightRes.body.headline).toBeTruthy();
    expect(insightRes.body.smartReminderSuggestion).not.toBeNull();

    const applyRes = await request(app)
      .post('/api/insights/smart-reminder/apply')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ prayer: 'asr', minutesBeforeEnd: 30 });
    expect(applyRes.status).toBe(200);

    const updated = await prisma.user.findUnique({ where: { id: user.id } });
    expect(updated.earlyReminderPrayer).toBe('asr');
    expect(updated.earlyReminderMinutes).toBe(30);
  });

  it('supports comeback mode progression and stop', async () => {
    const { user, cookie } = await createAndLoginUser();

    const startRes = await request(app)
      .post('/api/insights/comeback/start')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ preferredPrayer: 'fajr' });
    expect(startRes.status).toBe(200);
    expect(startRes.body.comeback.stage).toBe(1);
    expect(startRes.body.comeback.targetPrayers).toEqual(['fajr']);

    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-26', prayer: 'fajr', status: 'on_time' },
    });

    const progressRes = await request(app)
      .get('/api/insights/comeback')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(progressRes.body.comeback.completedDays).toBe(1);

    const stopRes = await request(app)
      .post('/api/insights/comeback/stop')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(stopRes.status).toBe(200);
    expect(stopRes.body.comeback).toBeNull();
  });

  it('saves and updates qada recovery plan safely without going below zero', async () => {
    const { cookie } = await createAndLoginUser();

    const saveRes = await request(app)
      .put('/api/insights/qada-plan')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ fajr: 1, dhuhr: 0, asr: 2, maghrib: 0, isha: 3, dailyTarget: 2 });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.plan.totalRemaining).toBe(6);
    expect(saveRes.body.plan.estimatedDays).toBe(3);

    const log1 = await request(app)
      .post('/api/insights/qada-plan/log')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ prayer: 'fajr' });
    expect(log1.body.plan.fajr).toBe(0);

    // Clicking again stays at 0 (never negative)
    const log2 = await request(app)
      .post('/api/insights/qada-plan/log')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ prayer: 'fajr' });
    expect(log2.body.plan.fajr).toBe(0);
  });

  it('groups repeated custom reasons case-insensitively across PrayerLog and MissedReason, skips blanks, and isolates users', async () => {
    const { cookie } = await createAndLoginUser('sara@example.com');
    const { cookie: otherCookie } = await createAndLoginUser('ali@example.com');

    // Late prayer with custom text "Migraine"
    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: '2026-12-24', prayer: 'asr', status: 'late', reason: 'other', reasonNote: 'Migraine' });

    // Missed prayer with same custom text in lowercase "  migraine  "
    await request(app)
      .put('/api/insights/missed-reasons')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: '2026-12-25', prayer: 'fajr', reason: 'other', note: '  migraine  ' });

    // Legacy "other" row with blank note should count in causes.other but not customReasons
    await request(app)
      .put('/api/insights/missed-reasons')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: '2026-12-25', prayer: 'isha', reason: 'other', note: '   ' });

    // Another user's custom reason must never appear
    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${otherCookie}`)
      .send({ date: '2026-12-25', prayer: 'asr', status: 'late', reason: 'other', reasonNote: 'Private reason' });

    const obstaclesRes = await request(app)
      .get('/api/insights/obstacles?days=30')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(obstaclesRes.status).toBe(200);
    expect(obstaclesRes.body.totalRecorded).toBe(3);
    expect(obstaclesRes.body.topReason).toBe('other');
    expect(obstaclesRes.body.customReasons).toHaveLength(1);
    expect(obstaclesRes.body.customReasons[0].label.toLowerCase()).toBe('migraine');
    expect(obstaclesRes.body.customReasons[0].count).toBe(2);
    expect(obstaclesRes.body.customReasons[0].percent).toBe(67);
  });
});
