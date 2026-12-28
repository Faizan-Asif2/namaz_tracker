import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from '../auth/session.service.js';
import { calculatePrayerTimes } from '../prayer/prayerTimes.service.js';
import {
  createUnsubscribeToken,
  reserveDailyEmailSlot,
  setTestEmailTransport,
} from './email.service.js';
import { createPrayerActionToken, runNotificationTick } from './scheduler.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

describe('Module 6: Email notifications, scheduler, links, and daily limit', () => {
  const sentEmails = [];

  beforeEach(async () => {
    sentEmails.length = 0;
    setTestEmailTransport(async (msg) => {
      sentEmails.push(msg);
      return { ok: true, provider: 'mock' };
    });
    await prisma.prayerActionToken.deleteMany();
    await prisma.notificationLog.deleteMany();
    await prisma.dailyEmailUsage.deleteMany();
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    delete process.env.EMAIL_DAILY_LIMIT;
  });

  afterEach(() => {
    setTestEmailTransport(null);
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.prayerActionToken.deleteMany();
    await prisma.notificationLog.deleteMany();
    await prisma.dailyEmailUsage.deleteMany();
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  async function createVerifiedUser() {
    const passwordHash = await bcrypt.hash('strong-pass-123', 4);
    const user = await prisma.user.create({
      data: {
        name: 'Usman',
        email: 'usman@example.com',
        passwordHash,
        emailVerified: true,
        latitude: 31.5204,
        longitude: 74.3587,
        timeZone: 'Asia/Karachi',
        countryCode: 'PK',
        calculationMethod: 'Karachi',
        asrSchool: 'Hanafi',
      },
    });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usman@example.com', password: 'strong-pass-123' });
    return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
  }

  it('sends prayer_start once and never duplicates on repeated ticks', async () => {
    await createVerifiedUser();
    const schedule = calculatePrayerTimes({
      latitude: 31.5204,
      longitude: 74.3587,
      timeZone: 'Asia/Karachi',
      dateString: '2026-12-26',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
    });
    const dhuhrStart = new Date(schedule.prayers.find((p) => p.key === 'dhuhr').start);

    const firstTick = await runNotificationTick(new Date(dhuhrStart.getTime() + 60 * 1000));
    expect(firstTick.sent).toBe(1);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].subject).toMatch(/Dhuhr time has begun/i);

    // Same window again — unique key prevents duplicate!
    const secondTick = await runNotificationTick(new Date(dhuhrStart.getTime() + 2 * 60 * 1000));
    expect(secondTick.sent).toBe(0);
    expect(secondTick.skipped).toBe(1);
    expect(sentEmails).toHaveLength(1);
  });

  it('skips ending_soon email if the user already marked the prayer', async () => {
    const { user } = await createVerifiedUser();
    const schedule = calculatePrayerTimes({
      latitude: 31.5204,
      longitude: 74.3587,
      timeZone: 'Asia/Karachi',
      dateString: '2026-12-26',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
    });
    const asrEnd = new Date(schedule.prayers.find((p) => p.key === 'asr').end);
    const reminderTime = new Date(asrEnd.getTime() - 14 * 60 * 1000);

    // Mark Asr just before the reminder tick runs.
    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-26', prayer: 'asr', status: 'on_time' },
    });

    const stats = await runNotificationTick(reminderTime);
    expect(stats.sent).toBe(0);
    expect(sentEmails).toHaveLength(0);

    const logRow = await prisma.notificationLog.findUnique({
      where: {
        userId_date_prayer_type: {
          userId: user.id,
          date: '2026-12-26',
          prayer: 'asr',
          type: 'ending_soon',
        },
      },
    });
    expect(logRow.status).toBe('skipped_already_prayed');
  });

  it('records failed sends safely without crashing', async () => {
    setTestEmailTransport(async () => ({
      ok: false,
      reason: 'provider_error',
      error: 'Brevo 503 unavailable',
    }));

    const { user } = await createVerifiedUser();
    const schedule = calculatePrayerTimes({
      latitude: 31.5204,
      longitude: 74.3587,
      timeZone: 'Asia/Karachi',
      dateString: '2026-12-26',
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
    });
    const fajrStart = new Date(schedule.prayers.find((p) => p.key === 'fajr').start);

    const stats = await runNotificationTick(new Date(fajrStart.getTime() + 60 * 1000));
    expect(stats.failed).toBe(1);

    const saved = await prisma.notificationLog.findFirst({ where: { userId: user.id } });
    expect(saved.status).toBe('failed');
    expect(saved.errorMessage).toMatch(/503/);
  });

  it('warns at 80% of daily email limit and blocks once full', async () => {
    process.env.EMAIL_DAILY_LIMIT = '5';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const now = new Date('2026-12-26T10:00:00.000Z');

    for (let i = 0; i < 5; i += 1) {
      const slot = await reserveDailyEmailSlot(now);
      expect(slot.allowed).toBe(true);
    }
    expect(warnSpy).toHaveBeenCalled();

    const blocked = await reserveDailyEmailSlot(now);
    expect(blocked.allowed).toBe(false);
  });

  it('confirms "I have prayed" via POST only and blocks reuse', async () => {
    const { user } = await createVerifiedUser();
    const token = await createPrayerActionToken({
      userId: user.id,
      date: '2026-12-26',
      prayer: 'maghrib',
    });

    const first = await request(app)
      .post('/api/notifications/confirm-prayer')
      .send({ token, status: 'on_time' });
    expect(first.status).toBe(200);
    expect(first.body.log.status).toBe('on_time');

    const second = await request(app)
      .post('/api/notifications/confirm-prayer')
      .send({ token, status: 'on_time' });
    expect(second.status).toBe(400);
  });

  it('updates notification preferences and supports signed unsubscribe', async () => {
    const { user, cookie } = await createVerifiedUser();

    const updateRes = await request(app)
      .put('/api/notifications/preferences')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ notifyPrayerStart: false, notifyEndingSoon: true });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.preferences.notifyPrayerStart).toBe(false);

    const token = createUnsubscribeToken(user.id);
    const unsubRes = await request(app)
      .post('/api/notifications/unsubscribe')
      .send({ token });
    expect(unsubRes.status).toBe(200);

    const refreshed = await prisma.user.findUnique({ where: { id: user.id } });
    expect(refreshed.notifyPrayerStart).toBe(false);
    expect(refreshed.notifyEndingSoon).toBe(false);

    const badUnsub = await request(app)
      .post('/api/notifications/unsubscribe')
      .send({ token: 'forged.token' });
    expect(badUnsub.status).toBe(400);
  });

  it('protects POST /api/notifications/tick with CRON_SECRET for serverless cron', async () => {
    delete process.env.CRON_SECRET;
    const missingConfig = await request(app).post('/api/notifications/tick');
    expect(missingConfig.status).toBe(503);

    process.env.CRON_SECRET = 'super-secret-cron-token-123';
    const unauthorized = await request(app)
      .post('/api/notifications/tick')
      .set('Authorization', 'Bearer wrong-token');
    expect(unauthorized.status).toBe(401);

    const ok = await request(app)
      .post('/api/notifications/tick')
      .set('Authorization', 'Bearer super-secret-cron-token-123');
    expect(ok.status).toBe(200);
    expect(ok.body.ok).toBe(true);
    expect(ok.body.stats).toBeDefined();

    delete process.env.CRON_SECRET;
  });
});
