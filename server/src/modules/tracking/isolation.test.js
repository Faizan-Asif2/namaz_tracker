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

async function createAndLoginUser(email, overrides = {}) {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: {
      name: email.split('@')[0],
      email,
      passwordHash,
      emailVerified: true,
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      countryCode: 'PK',
      ...overrides,
    },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

describe('Cross-user data isolation (IDOR protection)', () => {
  const testDate = '2026-12-26';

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

  it('ignores spoofed userId when marking a prayer', async () => {
    const userA = await createAndLoginUser('attacker@example.com');
    const userB = await createAndLoginUser('victim@example.com');

    const res = await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({
        userId: userB.user.id,
        date: testDate,
        prayer: 'fajr',
        status: 'excused',
      });

    expect(res.status).toBe(200);
    expect(res.body.log.userId).toBe(userA.user.id);
    expect(await prisma.prayerLog.count({ where: { userId: userB.user.id } })).toBe(0);
    expect(await prisma.prayerLog.count({ where: { userId: userA.user.id } })).toBe(1);
  });

  it('ignores spoofed userId when reading day or history (keeps excused private)', async () => {
    const userA = await createAndLoginUser('reader-a@example.com');
    const userB = await createAndLoginUser('owner-b@example.com');

    await prisma.prayerLog.create({
      data: { userId: userB.user.id, date: testDate, prayer: 'fajr', status: 'excused' },
    });

    const dayRes = await request(app)
      .get(`/api/tracking/day?date=${testDate}&userId=${userB.user.id}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`);
    expect(dayRes.status).toBe(200);
    expect(dayRes.body.prayers.find((p) => p.key === 'fajr').marked).toBe(false);
    expect(dayRes.body.summary.excused).toBe(0);

    const historyRes = await request(app)
      .get(`/api/tracking/history?from=${testDate}&to=${testDate}&userId=${userB.user.id}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.days[0].excused).toBe(0);
    expect(historyRes.body.days[0].prayers.fajr).not.toBe('excused');
  });

  it('blocks deleting another user mark even when userId is spoofed', async () => {
    const userA = await createAndLoginUser('del-a@example.com');
    const userB = await createAndLoginUser('del-b@example.com');

    await prisma.prayerLog.create({
      data: { userId: userB.user.id, date: testDate, prayer: 'dhuhr', status: 'on_time' },
    });

    const res = await request(app)
      .delete(`/api/tracking/logs/${testDate}/dhuhr?userId=${userB.user.id}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`);

    expect(res.status).toBe(404);
    expect(await prisma.prayerLog.count({ where: { userId: userB.user.id } })).toBe(1);
  });

  it('ignores spoofed userId on location, settings, and phone updates', async () => {
    const userA = await createAndLoginUser('prof-a@example.com');
    const userB = await createAndLoginUser('prof-b@example.com', {
      phoneNumber: '+442071838750',
      calculationMethod: 'MuslimWorldLeague',
      asrSchool: 'Shafi',
    });

    await request(app)
      .put('/api/prayer/location')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({
        userId: userB.user.id,
        latitude: 35.6762,
        longitude: 139.6503,
        timeZone: 'Asia/Tokyo',
        countryCode: 'JP',
      });

    await request(app)
      .put('/api/prayer/settings')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({
        userId: userB.user.id,
        calculationMethod: 'ISNA',
        asrSchool: 'Hanafi',
        ishaEndPreference: 'fajr',
      });

    await request(app)
      .patch('/api/auth/phone')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({
        userId: userB.user.id,
        phoneNumber: '+923001112233',
      });

    const reloadedB = await prisma.user.findUnique({ where: { id: userB.user.id } });
    expect(reloadedB.timeZone).toBe('Asia/Karachi');
    expect(reloadedB.countryCode).toBe('PK');
    expect(reloadedB.calculationMethod).toBe('MuslimWorldLeague');
    expect(reloadedB.asrSchool).toBe('Shafi');
    expect(reloadedB.phoneNumber).toBe('+442071838750');
  });

  it('rejects a forged session cookie on every protected endpoint', async () => {
    const forged = `${SESSION_COOKIE_NAME}=forged-invalid-token`;

    const checks = [
      request(app).get('/api/auth/me').set('Cookie', forged),
      request(app).patch('/api/auth/phone').set('Cookie', forged).send({ phoneNumber: '+923001234567' }),
      request(app).get('/api/prayer/location').set('Cookie', forged),
      request(app).put('/api/prayer/location').set('Cookie', forged).send({ latitude: 24.8, longitude: 67, timeZone: 'UTC' }),
      request(app).get('/api/prayer/settings').set('Cookie', forged),
      request(app).put('/api/prayer/settings').set('Cookie', forged).send({ calculationMethod: 'Karachi', asrSchool: 'Hanafi', ishaEndPreference: 'midnight' }),
      request(app).get('/api/prayer/times').set('Cookie', forged),
      request(app).get('/api/tracking/day').set('Cookie', forged),
      request(app).put('/api/tracking/logs').set('Cookie', forged).send({ date: testDate, prayer: 'fajr', status: 'on_time' }),
      request(app).delete(`/api/tracking/logs/${testDate}/fajr`).set('Cookie', forged),
      request(app).get('/api/tracking/history').set('Cookie', forged),
    ];

    for (const check of checks) {
      expect((await check).status).toBe(401);
    }
  });
});
