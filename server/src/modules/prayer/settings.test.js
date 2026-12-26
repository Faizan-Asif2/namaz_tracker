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

async function createAndLoginUser({ email = 'maryam@example.com', countryCode = null } = {}) {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: { name: 'Maryam', email, passwordHash, emailVerified: true, countryCode },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

describe('GET/PUT /api/prayer/settings', () => {
  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('defaults to Karachi and Hanafi for Pakistan users', async () => {
    const { cookie } = await createAndLoginUser({ countryCode: 'PK' });

    const res = await request(app)
      .get('/api/prayer/settings')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.status).toBe(200);
    expect(res.body.settings).toEqual({
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
      ishaEndPreference: 'midnight',
    });
    expect(res.body.explanations.ishaEndPreference.midnight).toMatch(/halfway/i);
    expect(res.body.explanations.ishaEndPreference.fajr).toMatch(/outer end limit/i);
  });

  it('defaults to MuslimWorldLeague and Shafi outside Pakistan', async () => {
    const gbUser = await createAndLoginUser({ email: 'gb@example.com', countryCode: 'GB' });
    const noCountryUser = await createAndLoginUser({ email: 'none@example.com', countryCode: null });

    for (const user of [gbUser, noCountryUser]) {
      const res = await request(app)
        .get('/api/prayer/settings')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${user.cookie}`);

      expect(res.status).toBe(200);
      expect(res.body.settings).toEqual({
        calculationMethod: 'MuslimWorldLeague',
        asrSchool: 'Shafi',
        ishaEndPreference: 'midnight',
      });
    }
  });

  it('lets a Pakistan user override defaults with their own choices', async () => {
    const { cookie } = await createAndLoginUser({ countryCode: 'PK' });

    const updateRes = await request(app)
      .put('/api/prayer/settings')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({
        calculationMethod: 'ISNA',
        asrSchool: 'Shafi',
        ishaEndPreference: 'fajr',
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.settings).toEqual({
      calculationMethod: 'ISNA',
      asrSchool: 'Shafi',
      ishaEndPreference: 'fajr',
    });

    const getRes = await request(app)
      .get('/api/prayer/settings')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(getRes.body.settings).toEqual({
      calculationMethod: 'ISNA',
      asrSchool: 'Shafi',
      ishaEndPreference: 'fajr',
    });
  });

  it('rejects unsupported methods, Asr schools, and Isha preferences with 400', async () => {
    const { cookie } = await createAndLoginUser();

    const invalidPayloads = [
      { calculationMethod: 'Unknown', asrSchool: 'Hanafi', ishaEndPreference: 'midnight' },
      { calculationMethod: 'Karachi', asrSchool: 'Wrong', ishaEndPreference: 'midnight' },
      { calculationMethod: 'Karachi', asrSchool: 'Hanafi', ishaEndPreference: 'noon' },
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .put('/api/prayer/settings')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  it('requires login and keeps settings isolated per user', async () => {
    expect((await request(app).get('/api/prayer/settings')).status).toBe(401);
    expect(
      (
        await request(app)
          .put('/api/prayer/settings')
          .send({ calculationMethod: 'Karachi', asrSchool: 'Hanafi', ishaEndPreference: 'midnight' })
      ).status
    ).toBe(401);

    const userA = await createAndLoginUser({ email: 'a@example.com', countryCode: 'PK' });
    const userB = await createAndLoginUser({ email: 'b@example.com', countryCode: 'PK' });

    await request(app)
      .put('/api/prayer/settings')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({ calculationMethod: 'Egyptian', asrSchool: 'Shafi', ishaEndPreference: 'fajr' });

    const bSettings = await request(app)
      .get('/api/prayer/settings')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userB.cookie}`);

    expect(bSettings.body.settings).toEqual({
      calculationMethod: 'Karachi',
      asrSchool: 'Hanafi',
      ishaEndPreference: 'midnight',
    });
  });
});
