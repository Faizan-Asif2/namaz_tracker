import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import app from '../../app.js';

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
