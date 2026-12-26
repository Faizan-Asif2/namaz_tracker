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

async function createAndLoginUser(email = 'ayesha@example.com') {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: {
      name: 'Ayesha',
      email,
      passwordHash,
      emailVerified: true,
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      countryCode: 'PK',
    },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

function fullDayRows(userId, date, status = 'on_time') {
  return ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((prayer) => ({
    userId,
    date,
    prayer,
    status,
  }));
}

describe('GET /api/streaks', () => {
  beforeEach(async () => {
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
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('calculates per-prayer and full-day streaks with today grace rule', async () => {
    const { user, cookie } = await createAndLoginUser();

    await prisma.prayerLog.createMany({
      data: [
        { userId: user.id, date: '2026-12-23', prayer: 'fajr', status: 'on_time' },
        ...fullDayRows(user.id, '2026-12-24', 'on_time'),
        ...fullDayRows(user.id, '2026-12-25', 'on_time'),
        // Today (Dec 26) is still unmarked -> grace rule keeps streaks alive!
      ],
    });

    const res = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.status).toBe(200);
    expect(res.body.perPrayer.fajr.current).toBe(3);
    expect(res.body.perPrayer.fajr.best).toBe(3);
    expect(res.body.perPrayer.dhuhr.current).toBe(2);
    expect(res.body.fullDay.current).toBe(2);
    expect(res.body.fullDay.best).toBe(2);
    expect(res.body.fullDay.completeDays).toBe(2);
    expect(res.body.perPrayer.fajr.message).toMatch(/3 days of fajr on time/i);
  });

  it('resets current gently after a missed day while keeping best and never shaming', async () => {
    const { user, cookie } = await createAndLoginUser();

    await prisma.prayerLog.createMany({
      data: [
        { userId: user.id, date: '2026-12-20', prayer: 'fajr', status: 'on_time' },
        { userId: user.id, date: '2026-12-21', prayer: 'fajr', status: 'on_time' },
        // Gap on Dec 22-25
      ],
    });

    const res = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.body.perPrayer.fajr.current).toBe(0);
    expect(res.body.perPrayer.fajr.best).toBe(2);
    expect(res.body.perPrayer.fajr.message).toMatch(/fresh start/i);
    expect(res.body.perPrayer.fajr.message).not.toMatch(/fail|shame|bad/i);
  });

  it('does not count late or qada toward on-time streaks or completeDays', async () => {
    const { user, cookie } = await createAndLoginUser();

    await prisma.prayerLog.createMany({
      data: [
        { userId: user.id, date: '2026-12-24', prayer: 'fajr', status: 'late' },
        { userId: user.id, date: '2026-12-25', prayer: 'fajr', status: 'qada' },
        { userId: user.id, date: '2026-12-25', prayer: 'dhuhr', status: 'on_time' },
        { userId: user.id, date: '2026-12-25', prayer: 'asr', status: 'on_time' },
        { userId: user.id, date: '2026-12-25', prayer: 'maghrib', status: 'on_time' },
        { userId: user.id, date: '2026-12-25', prayer: 'isha', status: 'on_time' },
      ],
    });

    const res = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.body.perPrayer.fajr.current).toBe(0);
    expect(res.body.fullDay.current).toBe(0);
    expect(res.body.fullDay.completeDays).toBe(0);
  });

  it('pauses streaks cleanly on excused days without adding +1 or breaking', async () => {
    const { user, cookie } = await createAndLoginUser();

    await prisma.prayerLog.createMany({
      data: [
        ...fullDayRows(user.id, '2026-12-23', 'on_time'),
        ...fullDayRows(user.id, '2026-12-24', 'excused'),
        ...fullDayRows(user.id, '2026-12-25', 'on_time'),
      ],
    });

    const res = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.body.perPrayer.fajr.current).toBe(2);
    expect(res.body.fullDay.current).toBe(2);
    expect(res.body.fullDay.completeDays).toBe(2);
  });

  it('requires login and isolates streaks per user', async () => {
    expect((await request(app).get('/api/streaks')).status).toBe(401);

    const userA = await createAndLoginUser('a@example.com');
    const userB = await createAndLoginUser('b@example.com');

    await prisma.prayerLog.createMany({
      data: fullDayRows(userA.user.id, '2026-12-25', 'on_time'),
    });

    const bRes = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userB.cookie}`);

    expect(bRes.status).toBe(200);
    expect(bRes.body.fullDay.current).toBe(0);
    expect(bRes.body.perPrayer.fajr.current).toBe(0);
  });
});
