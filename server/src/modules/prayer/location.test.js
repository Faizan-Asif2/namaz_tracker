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

async function createAndLoginUser(email = 'salma@example.com') {
  const passwordHash = await bcrypt.hash('strong-password-123', 4);
  const user = await prisma.user.create({
    data: { name: 'Salma', email, passwordHash, emailVerified: true },
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'strong-password-123' });

  return { user, cookie: extractCookieValue(loginRes.headers['set-cookie']) };
}

describe('GET/PUT /api/prayer/location', () => {
  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('saves and reads back latitude, longitude, timeZone, and countryCode', async () => {
    const { cookie } = await createAndLoginUser();

    const saveRes = await request(app)
      .put('/api/prayer/location')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({
        latitude: 24.8608,
        longitude: 67.0104,
        timeZone: 'Asia/Karachi',
        locationLabel: '  Karachi, Sindh, Pakistan  ',
        countryCode: 'pk',
      });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.location).toEqual({
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      locationLabel: 'Karachi, Sindh, Pakistan',
      countryCode: 'PK',
    });

    const getRes = await request(app)
      .get('/api/prayer/location')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.location).toEqual(saveRes.body.location);
  });

  it('rejects out-of-range or non-number coordinates with 400', async () => {
    const { cookie } = await createAndLoginUser();

    const badPayloads = [
      { latitude: 91, longitude: 67, timeZone: 'Asia/Karachi' },
      { latitude: -91, longitude: 67, timeZone: 'Asia/Karachi' },
      { latitude: 24, longitude: 181, timeZone: 'Asia/Karachi' },
      { latitude: 24, longitude: -181, timeZone: 'Asia/Karachi' },
      { latitude: '24.86', longitude: 67, timeZone: 'Asia/Karachi' },
    ];

    for (const payload of badPayloads) {
      const res = await request(app)
        .put('/api/prayer/location')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  it('rejects a fake IANA time zone with 400', async () => {
    const { cookie } = await createAndLoginUser();

    const res = await request(app)
      .put('/api/prayer/location')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
      .send({
        latitude: 24.8608,
        longitude: 67.0104,
        timeZone: 'Mars/Crater',
      });

    expect(res.status).toBe(400);
    expect(res.body.details.timeZone).toBeDefined();
  });

  it('requires login and keeps each user location separate', async () => {
    expect((await request(app).get('/api/prayer/location')).status).toBe(401);
    expect(
      (
        await request(app)
          .put('/api/prayer/location')
          .send({ latitude: 24.86, longitude: 67.01, timeZone: 'Asia/Karachi' })
      ).status
    ).toBe(401);

    const userA = await createAndLoginUser('a@example.com');
    const userB = await createAndLoginUser('b@example.com');

    await request(app)
      .put('/api/prayer/location')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userA.cookie}`)
      .send({ latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London', countryCode: 'GB' });

    const bLocation = await request(app)
      .get('/api/prayer/location')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${userB.cookie}`);

    expect(bLocation.status).toBe(200);
    expect(bLocation.body.location.latitude).toBeNull();
    expect(bLocation.body.location.timeZone).toBeNull();
  });

  it('accepts exact boundary coordinates (-90/90 and -180/180)', async () => {
    const { cookie } = await createAndLoginUser();

    for (const [latitude, longitude] of [
      [-90, -180],
      [90, 180],
    ]) {
      const res = await request(app)
        .put('/api/prayer/location')
        .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`)
        .send({ latitude, longitude, timeZone: 'UTC' });

      expect(res.status).toBe(200);
      expect(res.body.location.latitude).toBe(latitude);
      expect(res.body.location.longitude).toBe(longitude);
    }
  });
});
