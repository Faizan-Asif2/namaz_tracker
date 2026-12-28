import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { hashToken } from './emailVerification.service.js';
import { SESSION_COOKIE_NAME } from './session.service.js';

// Extract the raw cookie value from the Set-Cookie header so tests can inspect and replay it.
function extractSessionCookie(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  if (!header) {
    return null;
  }
  const value = header.split(';')[0].split('=')[1];
  return { header, value };
}

async function createTestUser({
  name = 'Fatima Noor',
  email = 'fatima@example.com',
  password = 'correct-horse-battery',
  emailVerified = true,
} = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  return prisma.user.create({
    data: { name, email, passwordHash, emailVerified },
  });
}

describe('Login, logout, and session cookie', () => {
  const startTime = new Date('2026-12-25T10:00:00.000Z');

  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('logs in a verified user, sets HttpOnly cookie, stores only hash, and allows GET /me', async () => {
    await createTestUser();

    const loginRes = await request(app).post('/api/auth/login').send({
      email: '  FATIMA@Example.com ',
      password: 'correct-horse-battery',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('fatima@example.com');
    expect(loginRes.body.user.passwordHash).toBeUndefined();

    const cookie = extractSessionCookie(loginRes.headers['set-cookie']);
    expect(cookie).not.toBeNull();
    expect(cookie.header).toMatch(/HttpOnly/i);
    expect(cookie.header).toMatch(/SameSite=Lax/i);

    const savedSession = await prisma.session.findFirst();
    expect(savedSession.tokenHash).not.toBe(cookie.value);
    expect(savedSession.tokenHash).toBe(hashToken(cookie.value));

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie.value}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('fatima@example.com');
    expect(meRes.body.user.passwordHash).toBeUndefined();
  });

  it('returns the same 401 message for wrong email or wrong password', async () => {
    await createTestUser();

    const wrongEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'correct-horse-battery',
    });
    const wrongPasswordRes = await request(app).post('/api/auth/login').send({
      email: 'fatima@example.com',
      password: 'wrong-password',
    });

    expect(wrongEmailRes.status).toBe(401);
    expect(wrongPasswordRes.status).toBe(401);
    expect(wrongEmailRes.body).toEqual(wrongPasswordRes.body);
  });

  it('returns 403 when password is right but email is not verified yet', async () => {
    await createTestUser({ emailVerified: false });

    const res = await request(app).post('/api/auth/login').send({
      email: 'fatima@example.com',
      password: 'correct-horse-battery',
    });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/verify your email/i);
  });

  it('deletes the session on logout so the old cookie stops working', async () => {
    await createTestUser();

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'fatima@example.com',
      password: 'correct-horse-battery',
    });
    const cookie = extractSessionCookie(loginRes.headers['set-cookie']);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie.value}`);

    expect(logoutRes.status).toBe(200);
    expect(await prisma.session.count()).toBe(0);

    const meAfterLogout = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie.value}`);
    expect(meAfterLogout.status).toBe(401);
  });

  it('rejects an expired session after 7 days', async () => {
    await createTestUser();

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'fatima@example.com',
      password: 'correct-horse-battery',
    });
    const cookie = extractSessionCookie(loginRes.headers['set-cookie']);

    // Move fake clock forward 8 days (past the 7-day expiry).
    vi.setSystemTime(new Date(startTime.getTime() + 8 * 24 * 60 * 60 * 1000));

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie.value}`);
    expect(meRes.status).toBe(401);
  });

  it('returns saved location and prayer settings immediately on login without exposing secrets', async () => {
    const passwordHash = await bcrypt.hash('correct-horse-battery', 4);
    await prisma.user.create({
      data: {
        name: 'Amina',
        email: 'amina@example.com',
        passwordHash,
        emailVerified: true,
        latitude: 31.5204,
        longitude: 74.3587,
        timeZone: 'Asia/Karachi',
        locationLabel: 'Lahore, Pakistan',
        calculationMethod: 'Karachi',
        asrSchool: 'Hanafi',
        language: 'roman_ur',
        theme: 'light',
      },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'amina@example.com',
      password: 'correct-horse-battery',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.latitude).toBe(31.5204);
    expect(loginRes.body.user.timeZone).toBe('Asia/Karachi');
    expect(loginRes.body.user.locationLabel).toBe('Lahore, Pakistan');
    expect(loginRes.body.user.calculationMethod).toBe('Karachi');
    expect(loginRes.body.user.language).toBe('roman_ur');
    expect(loginRes.body.user.theme).toBe('light');
    expect(loginRes.body.user.passwordHash).toBeUndefined();
    expect(loginRes.body.user.unsubscribeTokenHash).toBeUndefined();
  });

  it('returns 400 for empty login input and 401 when /me has no cookie', async () => {
    const emptyLogin = await request(app).post('/api/auth/login').send({});
    expect(emptyLogin.status).toBe(400);

    const noCookie = await request(app).get('/api/auth/me');
    expect(noCookie.status).toBe(401);
  });
});
