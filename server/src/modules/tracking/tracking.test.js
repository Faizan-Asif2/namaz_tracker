import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from '../auth/session.service.js';
import { calculatePrayerTimes } from '../prayer/prayerTimes.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

async function createAndLoginUser(email = 'hassan@example.com', withLocation = true) {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: {
      name: 'Hassan',
      email,
      passwordHash,
      emailVerified: true,
      ...(withLocation
        ? {
            latitude: 24.8608,
            longitude: 67.0104,
            timeZone: 'Asia/Karachi',
            countryCode: 'PK',
          }
        : {}),
    },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

describe('Prayer tracking: GET /api/tracking/day and PUT /api/tracking/logs', () => {
  const testDate = '2026-12-26';

  beforeEach(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('creates a prayer mark and updates the same row on upsert', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T08:00:00.000Z'));

    const { cookie } = await createAndLoginUser();

    const first = await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: testDate, prayer: 'fajr', status: 'on_time' });

    expect(first.status).toBe(200);
    expect(first.body.log.status).toBe('on_time');

    const second = await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: testDate, prayer: 'fajr', status: 'late' });

    expect(second.status).toBe(200);
    expect(second.body.log.id).toBe(first.body.log.id);
    expect(second.body.log.status).toBe('late');
    expect(await prisma.prayerLog.count()).toBe(1);
  });

  it('derives missed, due, and upcoming cleanly without storing missed', async () => {
    const schedule = calculatePrayerTimes({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      dateString: testDate,
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
    });

    const dhuhr = schedule.prayers.find((p) => p.key === 'dhuhr');
    // Freeze the clock 10 minutes into Dhuhr so Fajr ended, Dhuhr is open, and later prayers are future.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(new Date(dhuhr.start).getTime() + 10 * 60 * 1000));

    const { cookie } = await createAndLoginUser();

    const dayRes = await request(app)
      .get(`/api/tracking/day?date=${testDate}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(dayRes.status).toBe(200);
    const byKey = Object.fromEntries(dayRes.body.prayers.map((p) => [p.key, p]));

    expect(byKey.fajr.status).toBe('missed');
    expect(byKey.fajr.marked).toBe(false);
    expect(byKey.dhuhr.status).toBe('due');
    expect(byKey.asr.status).toBe('upcoming');
    expect(byKey.maghrib.status).toBe('upcoming');
    expect(byKey.isha.status).toBe('upcoming');
    expect(dayRes.body.summary).toEqual({
      onTime: 0,
      late: 0,
      qada: 0,
      excused: 0,
      missed: 1,
      due: 1,
      upcoming: 3,
    });
    expect(await prisma.prayerLog.count()).toBe(0);
  });

  it('counts qada and excused separately from onTime in summary', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T20:00:00.000Z'));

    const { cookie } = await createAndLoginUser();

    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: testDate, prayer: 'fajr', status: 'on_time' });
    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: testDate, prayer: 'dhuhr', status: 'qada' });
    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: testDate, prayer: 'asr', status: 'excused' });

    const dayRes = await request(app)
      .get(`/api/tracking/day?date=${testDate}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(dayRes.body.summary.onTime).toBe(1);
    expect(dayRes.body.summary.qada).toBe(1);
    expect(dayRes.body.summary.excused).toBe(1);
  });

  it('rejects storing "missed", invalid inputs, and future dates with 400', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T08:00:00.000Z'));

    const { cookie } = await createAndLoginUser();

    const badPayloads = [
      { date: testDate, prayer: 'fajr', status: 'missed' },
      { date: testDate, prayer: 'tahajjud', status: 'on_time' },
      { date: '2026-02-30', prayer: 'fajr', status: 'on_time' },
      { date: '2026-12-27', prayer: 'fajr', status: 'on_time' }, // future date
    ];

    for (const payload of badPayloads) {
      const res = await request(app)
        .put('/api/tracking/logs')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
        .send(payload);
      expect(res.status).toBe(400);
    }

    expect(await prisma.prayerLog.count()).toBe(0);
  });

  it('requires login and isolates each user records', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T08:00:00.000Z'));

    expect((await request(app).get(`/api/tracking/day?date=${testDate}`)).status).toBe(401);
    expect(
      (
        await request(app)
          .put('/api/tracking/logs')
          .send({ date: testDate, prayer: 'fajr', status: 'on_time' })
      ).status
    ).toBe(401);

    const userA = await createAndLoginUser('a@example.com');
    const userB = await createAndLoginUser('b@example.com');

    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({ date: testDate, prayer: 'fajr', status: 'on_time' });

    const bDay = await request(app)
      .get(`/api/tracking/day?date=${testDate}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userB.cookie}`);

    const bFajr = bDay.body.prayers.find((p) => p.key === 'fajr');
    expect(bFajr.marked).toBe(false);
    expect(bFajr.status).not.toBe('on_time');
  });
});
