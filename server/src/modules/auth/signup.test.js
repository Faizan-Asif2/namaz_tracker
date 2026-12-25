import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../app.js';
import prisma from '../../db/prisma.js';

describe('POST /api/auth/signup', () => {
  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('creates a user, lowercases email, hashes password, and hides passwordHash', async () => {
    const response = await request(app).post('/api/auth/signup').send({
      name: '  Amina Khan  ',
      email: '  Amina@Example.COM  ',
      password: 'strong-password-123',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Amina Khan',
      email: 'amina@example.com',
      emailVerified: false,
      phoneNumber: null,
      phoneVerified: false,
    });
    expect(response.body.user.id).toBeTruthy();
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const savedUser = await prisma.user.findUnique({
      where: { email: 'amina@example.com' },
    });

    expect(savedUser).not.toBeNull();
    expect(savedUser.passwordHash).not.toBe('strong-password-123');
    expect(await bcrypt.compare('strong-password-123', savedUser.passwordHash)).toBe(true);
  });

  it('returns 409 for a duplicate email even with different capital letters', async () => {
    const first = await request(app).post('/api/auth/signup').send({
      name: 'Amina',
      email: 'Amina@Example.com',
      password: 'strong-password-123',
    });
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/auth/signup').send({
      name: 'Amina Again',
      email: 'amina@example.com',
      password: 'another-password-456',
    });

    expect(second.status).toBe(409);
    expect(second.body).toEqual({
      error: 'An account with this email already exists',
    });

    const count = await prisma.user.count();
    expect(count).toBe(1);
  });

  it('returns 400 and saves nothing for invalid or missing inputs', async () => {
    const badInputs = [
      {},
      { name: 'A', email: 'valid@example.com', password: 'strong-password-123' },
      { name: 'Amina', email: 'not-an-email', password: 'strong-password-123' },
      { name: 'Amina', email: 'valid@example.com', password: 'short' },
    ];

    for (const payload of badInputs) {
      const response = await request(app).post('/api/auth/signup').send(payload);
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Please check your sign-up details');
      expect(response.body.details).toBeDefined();
    }

    const count = await prisma.user.count();
    expect(count).toBe(0);
  });

  it('keeps spaces inside passwords instead of trimming them', async () => {
    const passwordWithSpaces = '  my safe pass  ';

    const response = await request(app).post('/api/auth/signup').send({
      name: 'Tariq',
      email: 'tariq@example.com',
      password: passwordWithSpaces,
    });

    expect(response.status).toBe(201);

    const savedUser = await prisma.user.findUnique({
      where: { email: 'tariq@example.com' },
    });

    expect(await bcrypt.compare(passwordWithSpaces, savedUser.passwordHash)).toBe(true);
    expect(await bcrypt.compare(passwordWithSpaces.trim(), savedUser.passwordHash)).toBe(false);
  });

  it('returns a safe 500 JSON error if the database fails unexpectedly', async () => {
    vi.spyOn(prisma.user, 'create').mockRejectedValueOnce(new Error('Database crashed'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post('/api/auth/signup').send({
      name: 'Zain',
      email: 'zain@example.com',
      password: 'strong-password-123',
    });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: 'Could not create account right now',
    });
  });
});
