import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import prisma from '../../db/prisma.js';

describe('User model', () => {
  beforeEach(async () => {
    // Clean only the test database table so every test starts fresh.
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('creates a user with safe default values', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Amina Test',
        email: 'amina@example.com',
        passwordHash: 'fake-hash-for-model-test',
      },
    });

    expect(user.id).toBeTruthy();
    expect(user.name).toBe('Amina Test');
    expect(user.email).toBe('amina@example.com');
    expect(user.passwordHash).toBe('fake-hash-for-model-test');
    expect(user.emailVerified).toBe(false);
    expect(user.phoneNumber).toBeNull();
    expect(user.phoneVerified).toBe(false);
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('blocks creating two users with the same email', async () => {
    await prisma.user.create({
      data: {
        name: 'First User',
        email: 'same@example.com',
        passwordHash: 'hash-one',
      },
    });

    await expect(
      prisma.user.create({
        data: {
          name: 'Second User',
          email: 'same@example.com',
          passwordHash: 'hash-two',
        },
      })
    ).rejects.toMatchObject({
      // Prisma error code P2002 means a unique rule was broken in PostgreSQL.
      code: 'P2002',
    });
  });

  it('rejects creating a user when a required field like email is missing', async () => {
    await expect(
      prisma.user.create({
        data: {
          name: 'Missing Email User',
          passwordHash: 'hash-three',
        },
      })
    ).rejects.toThrow();
  });
});
