import { describe, it, expect, beforeEach, afterAll } from 'vitest';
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

describe('Module 8: Security headers, preferences, account export and deletion', () => {
  beforeEach(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  async function createAndLoginUser() {
    const passwordHash = await bcrypt.hash('my-secret-password', 4);
    const user = await prisma.user.create({
      data: {
        name: 'Hamza',
        email: 'hamza@example.com',
        passwordHash,
        emailVerified: true,
        timeZone: 'Asia/Karachi',
      },
    });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'hamza@example.com', password: 'my-secret-password' });
    return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
  }

  it('sends helmet security headers on API responses', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
  });

  it('exports only the user data and never exposes passwordHash', async () => {
    const { user, cookie } = await createAndLoginUser();
    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-25', prayer: 'fajr', status: 'on_time' },
    });

    const res = await request(app)
      .get('/api/account/export')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);
    expect(res.status).toBe(200);
    expect(res.body.profile.email).toBe('hamza@example.com');
    expect(res.body.profile.passwordHash).toBeUndefined();
    expect(res.body.prayerLogs).toHaveLength(1);
  });

  it('updates display preferences and validates language enum', async () => {
    const { cookie } = await createAndLoginUser();

    const bad = await request(app)
      .put('/api/account/preferences')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ language: 'klingon' });
    expect(bad.status).toBe(400);

    const ok = await request(app)
      .put('/api/account/preferences')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ language: 'roman_ur', theme: 'light' });
    expect(ok.status).toBe(200);
    expect(ok.body.preferences.language).toBe('roman_ur');
    expect(ok.body.preferences.theme).toBe('light');
  });

  it('deletes account only with correct password and cascades all data', async () => {
    const { user, cookie } = await createAndLoginUser();
    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-25', prayer: 'fajr', status: 'on_time' },
    });

    const wrong = await request(app)
      .delete('/api/account')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);

    const right = await request(app)
      .delete('/api/account')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ password: 'my-secret-password' });
    expect(right.status).toBe(200);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(0);
    expect(await prisma.prayerLog.count({ where: { userId: user.id } })).toBe(0);
  });
});
