import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';
import { SESSION_COOKIE_NAME } from '../auth/session.service.js';
import { calculateQibla, getCardinalDirection } from './qibla.service.js';

function extractCookieValue(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((entry) =>
    entry.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  return header ? header.split(';')[0].split('=')[1] : null;
}

describe('Module 5: Qibla calculation and API', () => {
  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('calculates accurate bearings and cardinals for major cities worldwide', () => {
    const lahore = calculateQibla(31.5204, 74.3587);
    expect(lahore.bearing).toBeGreaterThan(258);
    expect(lahore.bearing).toBeLessThan(262);
    expect(lahore.cardinal).toBe('W');
    expect(lahore.distanceKm).toBeGreaterThan(3400);

    const newYork = calculateQibla(40.7128, -74.006);
    expect(newYork.bearing).toBeGreaterThan(56);
    expect(newYork.bearing).toBeLessThan(61);
    expect(newYork.cardinal).toBe('ENE');

    const london = calculateQibla(51.5072, -0.1276);
    expect(london.bearing).toBeGreaterThan(116);
    expect(london.bearing).toBeLessThan(122);

    const tokyo = calculateQibla(35.6762, 139.6503);
    expect(tokyo.bearing).toBeGreaterThan(290);
    expect(tokyo.bearing).toBeLessThan(296);

    const sydney = calculateQibla(-33.8688, 151.2093);
    expect(sydney.bearing).toBeGreaterThan(274);
    expect(sydney.bearing).toBeLessThan(280);

    expect(getCardinalDirection(0)).toBe('N');
    expect(getCardinalDirection(359.9)).toBe('N');
  });

  it('serves public preview and rejects invalid coordinates', async () => {
    const ok = await request(app).get('/api/prayer/qibla/preview?latitude=31.5204&longitude=74.3587');
    expect(ok.status).toBe(200);
    expect(ok.body.bearing).toBeGreaterThan(258);

    const badLat = await request(app).get('/api/prayer/qibla/preview?latitude=99&longitude=74');
    expect(badLat.status).toBe(400);

    const badLng = await request(app).get('/api/prayer/qibla/preview?latitude=31&longitude=220');
    expect(badLng.status).toBe(400);
  });

  it('requires login and saved location for GET /api/prayer/qibla', async () => {
    expect((await request(app).get('/api/prayer/qibla')).status).toBe(401);

    const passwordHash = await bcrypt.hash('password-123', 4);
    await prisma.user.create({
      data: {
        name: 'Zainab',
        email: 'zainab@example.com',
        passwordHash,
        emailVerified: true,
        latitude: 31.5204,
        longitude: 74.3587,
        timeZone: 'Asia/Karachi',
        locationLabel: 'Lahore, Pakistan',
      },
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'zainab@example.com', password: 'password-123' });
    const cookie = extractCookieValue(loginRes.headers['set-cookie']);

    const res = await request(app)
      .get('/api/prayer/qibla')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${cookie}`);

    expect(res.status).toBe(200);
    expect(res.body.locationLabel).toBe('Lahore, Pakistan');
    expect(res.body.bearing).toBeGreaterThan(258);
  });
});
