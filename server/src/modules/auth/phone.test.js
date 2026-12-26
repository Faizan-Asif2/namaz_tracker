import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from './session.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

async function createAndLoginUser({
  name = 'Zara Ahmed',
  email = 'zara@example.com',
  password = 'strong-password-123',
  phoneNumber = null,
  phoneVerified = false,
} = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.user.create({
    data: { name, email, passwordHash, emailVerified: true, phoneNumber, phoneVerified },
  });

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  const cookie = extractCookieValue(loginRes.headers['set-cookie']);
  return { user, cookie };
}

describe('Phone number format validation (E.164)', () => {
  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('accepts valid E.164 phone numbers on signup and PATCH /phone with phoneVerified false', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Ali',
      email: 'ali@example.com',
      password: 'strong-password-123',
      phoneNumber: '  +923001234567  ',
    });

    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user.phoneNumber).toBe('+923001234567');
    expect(signupRes.body.user.phoneVerified).toBe(false);

    const { cookie } = await createAndLoginUser();

    for (const validPhone of ['+923001234567', '+442071838750', '+14155552671']) {
      const updateRes = await request(app)
        .patch('/api/auth/phone')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
        .send({ phoneNumber: validPhone });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.user.phoneNumber).toBe(validPhone);
      expect(updateRes.body.user.phoneVerified).toBe(false);
      expect(updateRes.body.note).toMatch(/format validated only/i);
    }
  });

  it('rejects invalid phone formats with 400', async () => {
    const { cookie } = await createAndLoginUser();

    const invalidNumbers = [
      '03001234567',       // local format, missing + and country code
      '923001234567',      // missing leading +
      '+03001234567',      // country code cannot start with 0
      '+92 300 1234567',   // spaces not allowed
      '+92-300-1234567',   // dashes not allowed
      '+92abc12345',       // letters not allowed
      '+12345',            // too short
      '+1234567890123456', // 16 digits (too long for E.164)
      '',                  // empty string
    ];

    for (const phoneNumber of invalidNumbers) {
      const res = await request(app)
        .patch('/api/auth/phone')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
        .send({ phoneNumber });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/phone number format/i);
    }
  });

  it('allows clearing phoneNumber with null and resets phoneVerified when changed', async () => {
    // Simulate a user who was verified earlier via a future SMS/WhatsApp OTP.
    const { user, cookie } = await createAndLoginUser({
      phoneNumber: '+923001111111',
      phoneVerified: true,
    });

    const changeRes = await request(app)
      .patch('/api/auth/phone')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ phoneNumber: '+923002222222' });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.user.phoneNumber).toBe('+923002222222');
    expect(changeRes.body.user.phoneVerified).toBe(false);

    const clearRes = await request(app)
      .patch('/api/auth/phone')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({ phoneNumber: null });

    expect(clearRes.status).toBe(200);
    expect(clearRes.body.user.phoneNumber).toBeNull();
    expect(clearRes.body.user.phoneVerified).toBe(false);

    const savedUser = await prisma.user.findUnique({ where: { id: user.id } });
    expect(savedUser.phoneNumber).toBeNull();
    expect(savedUser.phoneVerified).toBe(false);
  });

  it('requires login and only updates the logged-in user', async () => {
    const unauthRes = await request(app)
      .patch('/api/auth/phone')
      .send({ phoneNumber: '+923001234567' });
    expect(unauthRes.status).toBe(401);

    const userA = await createAndLoginUser({ email: 'a@example.com' });
    const userB = await createAndLoginUser({
      email: 'b@example.com',
      phoneNumber: '+442071838750',
    });

    await request(app)
      .patch('/api/auth/phone')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({ phoneNumber: '+923009999999' });

    const reloadedB = await prisma.user.findUnique({ where: { id: userB.user.id } });
    expect(reloadedB.phoneNumber).toBe('+442071838750');
  });
});
