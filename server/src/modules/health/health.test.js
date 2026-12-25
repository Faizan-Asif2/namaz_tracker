import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import prisma from '../../db/prisma.js';

describe('GET /api/health', () => {
  const fixedNow = new Date('2026-12-23T12:00:00.000Z');

  beforeEach(() => {
    // Freeze time so the timestamp assertion is predictable and never flaky.
    vi.useFakeTimers();
    vi.setSystemTime(fixedNow);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns 200 with ok status and current ISO timestamp', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      status: 'ok',
      timestamp: '2026-12-23T12:00:00.000Z',
    });
  });

  it('returns 404 JSON for an unknown route', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      error: 'Route not found',
    });
  });

  it('returns 404 JSON when called with the wrong HTTP method', async () => {
    const response = await request(app).post('/api/health');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      error: 'Route not found',
    });
  });
});

describe('GET /api/health/db', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    // Close the database connection pool cleanly when this test file finishes.
    await prisma.$disconnect();
  });

  it('uses the separate test database and never the main database', () => {
    expect(process.env.DATABASE_URL).toBe(process.env.TEST_DATABASE_URL);
    expect(process.env.DATABASE_URL).not.toBe(process.env.MAIN_DATABASE_URL_BEFORE_TEST);
  });

  it('returns 200 when PostgreSQL responds', async () => {
    const response = await request(app).get('/api/health/db');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      status: 'ok',
      database: 'connected',
    });
  });

  it('returns 503 with a safe JSON error when the database query fails', async () => {
    vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('Connection refused'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/api/health/db');

    expect(response.status).toBe(503);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      status: 'error',
      database: 'disconnected',
    });
  });
});
