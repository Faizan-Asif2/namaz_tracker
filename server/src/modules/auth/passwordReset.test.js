import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import prisma from '../../db/prisma.js';
import { hashToken } from './emailVerification.service.js';
import { SESSION_COOKIE_NAME } from './session.service.js';

// Capture reset tokens in tests without sending real emails.
const sentResets = [];
vi.mock('./passwordReset.service.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    sendPasswordResetEmail: vi.fn(async (payload) => {
      sentResets.push(payload);
    }),
  };
});

import app from '../../app.js';

function extractSessionCookie(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  if (!header) {
    return null;
  }
  return header.split(';')[0].split('=')[1];
}

async function createVerifiedUser({
  name = 'Yusuf Raza',
  email = 'yusuf@example.com',
  password = 'old-password-123',
} = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  return prisma.user.create({
    data: { name, email, passwordHash, emailVerified: true },
  });
}

describe('Forgot and reset password flow', () => {
  const startTime = new Date('2026-12-26T09:00:00.000Z');

  beforeEach(async () => {
    sentResets.length = 0;
    await prisma.passwordResetToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.passwordResetToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('stores only tokenHash, updates password, and kicks out existing sessions', async () => {
    const user = await createVerifiedUser();

    // Log in first so we have an active session cookie to verify it gets invalidated.
    const loginBefore = await request(app).post('/api/auth/login').send({
      email: 'yusuf@example.com',
      password: 'old-password-123',
    });
    const oldCookie = extractSessionCookie(loginBefore.headers['set-cookie']);
    expect(oldCookie).toBeTruthy();

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: '  YUSUF@Example.com ' });
    expect(forgotRes.status).toBe(200);
    expect(sentResets).toHaveLength(1);

    const rawToken = sentResets[0].token;
    const savedToken = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id },
    });
    expect(savedToken.tokenHash).not.toBe(rawToken);
    expect(savedToken.tokenHash).toBe(hashToken(rawToken));

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'new-strong-password-456' });
    expect(resetRes.status).toBe(200);

    // Old session cookie must stop working immediately after password reset.
    const meAfterReset = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${oldCookie}`);
    expect(meAfterReset.status).toBe(401);

    // Old password fails, new password works.
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'yusuf@example.com',
      password: 'old-password-123',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'yusuf@example.com',
      password: 'new-strong-password-456',
    });
    expect(newLogin.status).toBe(200);
  });

  it('rejects reusing a password reset link a second time', async () => {
    await createVerifiedUser();

    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'yusuf@example.com' });
    const rawToken = sentResets[0].token;

    const first = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'new-strong-password-456' });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'another-password-789' });
    expect(second.status).toBe(400);
  });

  it('rejects an expired reset link after 1 hour', async () => {
    await createVerifiedUser();

    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'yusuf@example.com' });
    const rawToken = sentResets[0].token;

    // Move fake clock forward 61 minutes (past the 1-hour expiry).
    vi.setSystemTime(new Date(startTime.getTime() + 61 * 60 * 1000));

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'new-strong-password-456' });
    expect(resetRes.status).toBe(400);

    // Old password still works because the expired reset was rejected.
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'yusuf@example.com',
      password: 'old-password-123',
    });
    expect(oldLogin.status).toBe(200);
  });

  it('returns the same 200 reply for unknown emails and replaces old unused links', async () => {
    await createVerifiedUser();

    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(unknownRes.status).toBe(200);
    expect(sentResets).toHaveLength(0);

    const firstReq = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'yusuf@example.com' });
    expect(firstReq.status).toBe(200);
    expect(firstReq.body).toEqual(unknownRes.body);
    const firstToken = sentResets[0].token;

    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'yusuf@example.com' });
    const secondToken = sentResets[1].token;

    const oldAttempt = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: firstToken, password: 'new-strong-password-456' });
    expect(oldAttempt.status).toBe(400);

    const newAttempt = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: secondToken, password: 'new-strong-password-456' });
    expect(newAttempt.status).toBe(200);
  });

  it('returns 400 for invalid forgot/reset inputs', async () => {
    const badForgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'not-an-email' });
    expect(badForgot.status).toBe(400);

    const missingToken = await request(app)
      .post('/api/auth/reset-password')
      .send({ password: 'new-strong-password-456' });
    expect(missingToken.status).toBe(400);

    const shortPassword = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'some-token', password: 'short' });
    expect(shortPassword.status).toBe(400);
  });
});
