import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import prisma from '../../db/prisma.js';
import { hashToken } from './emailVerification.service.js';

// Capture sent verification tokens in tests without sending real emails.
const sentEmails = [];
vi.mock('./emailVerification.service.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    sendVerificationEmail: vi.fn(async (payload) => {
      sentEmails.push(payload);
    }),
  };
});

import app from '../../app.js';

describe('Email verification flow', () => {
  const startTime = new Date('2026-12-25T10:00:00.000Z');

  beforeEach(async () => {
    sentEmails.length = 0;
    await prisma.emailVerificationToken.deleteMany();
    await prisma.user.deleteMany();
    vi.useFakeTimers();
    vi.setSystemTime(startTime);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.emailVerificationToken.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('stores only the hashed token on signup and verifies the user once', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Hira Ali',
      email: 'hira@example.com',
      password: 'strong-password-123',
    });

    expect(signupRes.status).toBe(201);
    expect(sentEmails).toHaveLength(1);

    const rawToken = sentEmails[0].token;
    const savedToken = await prisma.emailVerificationToken.findFirst({
      where: { userId: signupRes.body.user.id },
    });

    // The raw link token must never be stored directly in the database.
    expect(savedToken.tokenHash).not.toBe(rawToken);
    expect(savedToken.tokenHash).toBe(hashToken(rawToken));
    expect(savedToken.usedAt).toBeNull();

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: rawToken });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body).toEqual({ message: 'Email verified successfully' });

    const updatedUser = await prisma.user.findUnique({
      where: { id: signupRes.body.user.id },
    });
    const updatedToken = await prisma.emailVerificationToken.findUnique({
      where: { id: savedToken.id },
    });

    expect(updatedUser.emailVerified).toBe(true);
    expect(updatedToken.usedAt).toEqual(startTime);
  });

  it('rejects reusing a verification link a second time', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Bilal',
      email: 'bilal@example.com',
      password: 'strong-password-123',
    });

    const rawToken = sentEmails[0].token;

    const first = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: rawToken });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: rawToken });
    expect(second.status).toBe(400);
    expect(second.body.error).toMatch(/invalid, expired, or already used/i);
  });

  it('rejects an expired verification link after 24 hours', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Sana',
      email: 'sana@example.com',
      password: 'strong-password-123',
    });

    const rawToken = sentEmails[0].token;

    // Move fake clock forward 25 hours (past the 24-hour expiry).
    vi.setSystemTime(new Date(startTime.getTime() + 25 * 60 * 60 * 1000));

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: rawToken });

    expect(verifyRes.status).toBe(400);

    const user = await prisma.user.findUnique({
      where: { id: signupRes.body.user.id },
    });
    expect(user.emailVerified).toBe(false);
  });

  it('returns 400 for a missing or fake verification token', async () => {
    const missingRes = await request(app).post('/api/auth/verify-email').send({});
    expect(missingRes.status).toBe(400);

    const fakeRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: 'totally-fake-token' });
    expect(fakeRes.status).toBe(400);
  });

  it('replaces the old token on resend and returns the same message for unknown emails', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Omar',
      email: 'omar@example.com',
      password: 'strong-password-123',
    });

    const firstToken = sentEmails[0].token;

    const resendRes = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: '  OMAR@Example.com ' });
    expect(resendRes.status).toBe(200);
    expect(sentEmails).toHaveLength(2);

    const secondToken = sentEmails[1].token;

    // Old link should stop working; only the newest link works.
    const oldAttempt = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: firstToken });
    expect(oldAttempt.status).toBe(400);

    const newAttempt = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: secondToken });
    expect(newAttempt.status).toBe(200);

    // Unknown or already-verified email gets the exact same friendly message.
    const unknownRes = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: 'nobody@example.com' });
    expect(unknownRes.status).toBe(200);
    expect(unknownRes.body).toEqual(resendRes.body);
    expect(sentEmails).toHaveLength(2);

    const alreadyVerifiedRes = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: 'omar@example.com' });
    expect(alreadyVerifiedRes.status).toBe(200);
    expect(alreadyVerifiedRes.body).toEqual(resendRes.body);
    expect(sentEmails).toHaveLength(2);
  });
});
