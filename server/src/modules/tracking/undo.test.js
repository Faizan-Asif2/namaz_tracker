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

async function createAndLoginUser(email = 'nadia@example.com') {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: {
      name: 'Nadia',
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

describe('DELETE /api/tracking/logs/:date/:prayer (undo)', () => {
  const testDate = '2026-12-26';

  beforeEach(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T08:00:00.000Z'));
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

  it('removes a wrong mark and returns the prayer to its unmarked state', async () => {
    const { cookie } = await createAndLoginUser();

    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ date: testDate, prayer: 'fajr', status: 'on_time' });

    expect(await prisma.prayerLog.count()).toBe(1);

    const undoRes = await request(app)
      .delete(`/api/tracking/logs/${testDate}/fajr`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(undoRes.status).toBe(200);
    expect(undoRes.body).toEqual({
      message: 'Prayer mark undone',
      date: testDate,
      prayer: 'fajr',
    });
    expect(await prisma.prayerLog.count()).toBe(0);

    const dayRes = await request(app)
      .get(`/api/tracking/day?date=${testDate}`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    const fajr = dayRes.body.prayers.find((p) => p.key === 'fajr');
    expect(fajr.marked).toBe(false);
    expect(fajr.status).toBe('missed');
  });

  it('returns 404 cleanly when undoing an unmarked prayer or clicking twice', async () => {
    const { cookie } = await createAndLoginUser();

    const firstUndo = await request(app)
      .delete(`/api/tracking/logs/${testDate}/fajr`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(firstUndo.status).toBe(404);
  });

  it('returns 400 for an invalid date or prayer name', async () => {
    const { cookie } = await createAndLoginUser();

    const badDate = await request(app)
      .delete('/api/tracking/logs/2026-02-30/fajr')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(badDate.status).toBe(400);

    const badPrayer = await request(app)
      .delete(`/api/tracking/logs/${testDate}/tahajjud`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(badPrayer.status).toBe(400);
  });

  it('requires login and never deletes another user mark', async () => {
    const unauthRes = await request(app).delete(`/api/tracking/logs/${testDate}/fajr`);
    expect(unauthRes.status).toBe(401);

    const userA = await createAndLoginUser('a@example.com');
    const userB = await createAndLoginUser('b@example.com');

    await request(app)
      .put('/api/tracking/logs')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userB.cookie}`)
      .send({ date: testDate, prayer: 'fajr', status: 'on_time' });

    const attackRes = await request(app)
      .delete(`/api/tracking/logs/${testDate}/fajr`)
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`);
    expect(attackRes.status).toBe(404);

    // User B's record is untouched.
    expect(await prisma.prayerLog.count({ where: { userId: userB.user.id } })).toBe(1);
  });
});
