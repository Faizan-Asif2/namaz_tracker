import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from '../auth/session.service.js';
import { shiftDateString } from '../tracking/tracking.service.js';
import { calculateStreaks } from './streaks.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

async function createAndLoginUser(email, timeZone = 'Asia/Karachi') {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: {
      name: 'Bilal',
      email,
      passwordHash,
      emailVerified: true,
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone,
      countryCode: 'PK',
    },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

function fullDayLogs(date, status = 'on_time') {
  return ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((prayer) => ({
    date,
    prayer,
    status,
  }));
}

describe('Module 4: excused mode, streak freezes, qada rules, and time edge cases', () => {
  beforeEach(async () => {
    await prisma.excusedPeriod.deleteMany();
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
    await prisma.excusedPeriod.deleteMany();
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('earns 1 streak freeze after 30 complete days and protects a single missed day', () => {
    const start = '2026-11-01';
    const logs = [];
    // 30 complete days: Nov 1 -> Nov 30
    for (let i = 0; i < 30; i += 1) {
      logs.push(...fullDayLogs(shiftDateString(start, i), 'on_time'));
    }
    // Dec 1 is missed -> automatically protected by the 1 earned freeze!
    // Dec 2 is complete -> streak resumes at 31 (missed day adds 0).
    logs.push(...fullDayLogs('2026-12-02', 'on_time'));

    const result = calculateStreaks({ logs, todayInZone: '2026-12-03' });
    expect(result.fullDay.completeDays).toBe(31);
    expect(result.fullDay.current).toBe(31);
    expect(result.fullDay.freezes.earned).toBe(1);
    expect(result.fullDay.freezes.used).toBe(1);
    expect(result.fullDay.freezes.available).toBe(0);
    expect(result.fullDay.freezes.protectedDates).toEqual(['2026-12-01']);

    // If a second day (Dec 3) is also missed with 0 freezes left, streak breaks gently on Dec 4.
    const nextDay = calculateStreaks({ logs, todayInZone: '2026-12-04' });
    expect(nextDay.fullDay.current).toBe(0);
    expect(nextDay.fullDay.message).toMatch(/fresh start/i);
  });

  it('shows freeze-protected gentle message the day after a freeze saves the streak', () => {
    const logs = [];
    for (let i = 0; i < 30; i += 1) {
      logs.push(...fullDayLogs(shiftDateString('2026-11-01', i), 'on_time'));
    }
    // Dec 1 missed (protected), checking on Dec 2 while Dec 2 is still unmarked.
    const result = calculateStreaks({ logs, todayInZone: '2026-12-02' });
    expect(result.fullDay.current).toBe(30);
    expect(result.fullDay.freezeProtected).toBe(true);
    expect(result.fullDay.message).toMatch(/streak freeze/i);
  });

  it('keeps excused mode strictly private and pauses streaks across open-ended periods', async () => {
    const a = await createAndLoginUser('a@example.com');
    const b = await createAndLoginUser('b@example.com');

    await prisma.prayerLog.createMany({
      data: fullDayLogs('2026-12-23', 'on_time').map((row) => ({ ...row, userId: a.user.id })),
    });

    const startRes = await request(app)
      .post('/api/streaks/excused/start')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${a.cookie}`)
      .send({ date: '2026-12-24' });
    expect(startRes.status).toBe(201);
    expect(startRes.body.active).toBe(true);

    // User A's streak stays paused at 1 through Dec 24, 25, and today (Dec 26).
    const aStreaks = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${a.cookie}`);
    expect(aStreaks.body.excusedModeActive).toBe(true);
    expect(aStreaks.body.fullDay.current).toBe(1);
    expect(aStreaks.body.fullDay.paused).toBe(true);

    // User B cannot see User A's excused period.
    const bExcused = await request(app)
      .get('/api/streaks/excused')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${b.cookie}`);
    expect(bExcused.body.active).toBe(false);
    expect(bExcused.body.periods).toEqual([]);

    // Ending excused mode restores normal tracking.
    const endRes = await request(app)
      .post('/api/streaks/excused/end')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${a.cookie}`)
      .send({ date: '2026-12-26' });
    expect(endRes.status).toBe(200);
    expect(endRes.body.active).toBe(false);
  });

  it('keeps qada recorded without counting it as on time or toward freezes', () => {
    const logs = [
      ...fullDayLogs('2026-12-24', 'on_time'),
      { date: '2026-12-25', prayer: 'fajr', status: 'qada' },
      { date: '2026-12-25', prayer: 'dhuhr', status: 'on_time' },
      { date: '2026-12-25', prayer: 'asr', status: 'on_time' },
      { date: '2026-12-25', prayer: 'maghrib', status: 'on_time' },
      { date: '2026-12-25', prayer: 'isha', status: 'on_time' },
    ];
    const result = calculateStreaks({ logs, todayInZone: '2026-12-26' });
    expect(result.fullDay.completeDays).toBe(1);
    expect(result.fullDay.current).toBe(0);
    expect(result.perPrayer.fajr.current).toBe(0);
  });

  it('handles midnight rollover, Isha anchored after midnight, and time zone switches', async () => {
    // 23:59 in Asia/Karachi (UTC+5) -> 2026-12-26 18:59 UTC
    const { user, cookie } = await createAndLoginUser('tz@example.com', 'Asia/Karachi');
    await prisma.prayerLog.createMany({
      data: fullDayLogs('2026-12-25', 'on_time').map((r) => ({ ...r, userId: user.id })),
    });

    vi.setSystemTime(new Date('2026-12-26T18:59:00.000Z'));
    const beforeMidnight = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(beforeMidnight.body.today).toBe('2026-12-26');
    expect(beforeMidnight.body.perPrayer.isha.current).toBe(1);

    // 00:01 AM in Karachi (2026-12-26T19:01Z) — Isha prayed on Dec 26 after midnight stays anchored to Dec 26!
    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-26', prayer: 'isha', status: 'on_time' },
    });
    vi.setSystemTime(new Date('2026-12-26T19:01:00.000Z'));
    const afterMidnight = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(afterMidnight.body.today).toBe('2026-12-27');
    expect(afterMidnight.body.perPrayer.isha.current).toBe(2);

    // User travels west to America/New_York — past YYYY-MM-DD records stay intact without shifting!
    await prisma.user.update({
      where: { id: user.id },
      data: { timeZone: 'America/New_York' },
    });
    const afterTravel = await request(app)
      .get('/api/streaks')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(afterTravel.body.today).toBe('2026-12-26');
    expect(afterTravel.body.perPrayer.isha.current).toBe(2);
  });
});
