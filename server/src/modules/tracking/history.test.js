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

async function createAndLoginUser(email = 'imran@example.com', createdAt = new Date('2025-12-26T00:00:00.000Z')) {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: {
      name: 'Imran',
      email,
      passwordHash,
      emailVerified: true,
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      countryCode: 'PK',
      createdAt,
    },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

describe('GET /api/tracking/history', () => {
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

  it('returns per-day summaries with separate counts and on-time heatmap levels', async () => {
    const { user, cookie } = await createAndLoginUser();

    // Dec 24: all 5 on_time -> level 4
    // Dec 25: 1 on_time, 1 late, 1 qada, 1 excused -> level 1, 1 missed
    await prisma.prayerLog.createMany({
      data: [
        { userId: user.id, date: '2026-12-24', prayer: 'fajr', status: 'on_time' },
        { userId: user.id, date: '2026-12-24', prayer: 'dhuhr', status: 'on_time' },
        { userId: user.id, date: '2026-12-24', prayer: 'asr', status: 'on_time' },
        { userId: user.id, date: '2026-12-24', prayer: 'maghrib', status: 'on_time' },
        { userId: user.id, date: '2026-12-24', prayer: 'isha', status: 'on_time' },
        { userId: user.id, date: '2026-12-25', prayer: 'fajr', status: 'on_time' },
        { userId: user.id, date: '2026-12-25', prayer: 'dhuhr', status: 'late' },
        { userId: user.id, date: '2026-12-25', prayer: 'asr', status: 'qada' },
        { userId: user.id, date: '2026-12-25', prayer: 'maghrib', status: 'excused' },
      ],
    });

    const res = await request(app)
      .get('/api/tracking/history?from=2026-12-24&to=2026-12-27')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.status).toBe(200);
    expect(res.body.days).toHaveLength(4);

    const [dec24, dec25, dec26, dec27] = res.body.days;

    expect(dec24).toMatchObject({ date: '2026-12-24', onTime: 5, missed: 0, level: 4 });
    expect(dec25).toMatchObject({
      date: '2026-12-25',
      onTime: 1,
      late: 1,
      qada: 1,
      excused: 1,
      missed: 1,
      level: 1,
    });
    expect(dec25.prayers.isha).toBe('missed');

    // Today unmarked prayers show pending; future day shows not_due (never missed!).
    expect(dec26).toMatchObject({ date: '2026-12-26', pending: 5, missed: 0, level: 0 });
    expect(dec27).toMatchObject({ date: '2026-12-27', notDue: 5, missed: 0, level: 0 });
    expect(dec27.prayers.fajr).toBe('not_due');
  });

  it('starts default history on the account creation date instead of showing previous missed days', async () => {
    const { cookie } = await createAndLoginUser('newuser@example.com', new Date('2026-12-26T06:00:00.000Z'));

    const res = await request(app)
      .get('/api/tracking/history')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.status).toBe(200);
    expect(res.body.accountCreatedDate).toBe('2026-12-26');
    expect(res.body.from).toBe('2026-12-26');
    expect(res.body.to).toBe('2026-12-26');
    expect(res.body.days).toHaveLength(1);
    expect(res.body.days[0].missed).toBe(0);
    expect(res.body.days[0].pending).toBe(5);

    // Even if an earlier range is requested, unmarked days before signup are never marked missed.
    const earlierRes = await request(app)
      .get('/api/tracking/history?from=2026-12-24&to=2026-12-26')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(earlierRes.status).toBe(200);
    expect(earlierRes.body.days[0].missed).toBe(0);
    expect(earlierRes.body.days[0].prayers.fajr).toBe('before_join');
  });

  it('defaults to the last 365 days ending today when the account is over a year old', async () => {
    const { cookie } = await createAndLoginUser();

    const res = await request(app)
      .get('/api/tracking/history')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.status).toBe(200);
    expect(res.body.to).toBe('2026-12-26');
    expect(res.body.days).toHaveLength(365);
  });

  it('rejects bad dates, reversed ranges, and ranges over 366 days with 400', async () => {
    const { cookie } = await createAndLoginUser();

    const badQueries = [
      'from=2026-02-30&to=2026-03-01',
      'from=2026-12-27&to=2026-12-20',
      'from=2025-01-01&to=2026-12-26', // > 366 days
    ];

    for (const query of badQueries) {
      const res = await request(app)
        .get(`/api/tracking/history?${query}`)
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
      expect(res.status).toBe(400);
    }
  });

  it('requires login and isolates each user history', async () => {
    expect((await request(app).get('/api/tracking/history')).status).toBe(401);

    const userA = await createAndLoginUser('a@example.com');
    const userB = await createAndLoginUser('b@example.com');

    await prisma.prayerLog.create({
      data: { userId: userA.user.id, date: '2026-12-24', prayer: 'fajr', status: 'on_time' },
    });

    const bRes = await request(app)
      .get('/api/tracking/history?from=2026-12-24&to=2026-12-24')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userB.cookie}`);

    expect(bRes.status).toBe(200);
    expect(bRes.body.days[0].onTime).toBe(0);
    expect(bRes.body.days[0].missed).toBe(5);
  });
});
