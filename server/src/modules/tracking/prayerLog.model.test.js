import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import prisma from '../../db/prisma.js';

async function createUser(email = 'tracker@example.com') {
  return prisma.user.create({
    data: {
      name: 'Tracker User',
      email,
      passwordHash: 'fake-hash-for-model-test',
    },
  });
}

describe('PrayerLog model', () => {
  beforeEach(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.prayerLog.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('creates a prayer log row with timestamps', async () => {
    const user = await createUser();

    const log = await prisma.prayerLog.create({
      data: {
        userId: user.id,
        date: '2026-12-26',
        prayer: 'fajr',
        status: 'on_time',
      },
    });

    expect(log.id).toBeTruthy();
    expect(log.userId).toBe(user.id);
    expect(log.date).toBe('2026-12-26');
    expect(log.prayer).toBe('fajr');
    expect(log.status).toBe('on_time');
    expect(log.markedAt).toBeInstanceOf(Date);
    expect(log.updatedAt).toBeInstanceOf(Date);
  });

  it('enforces one row per user, date, and prayer', async () => {
    const user = await createUser();

    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-26', prayer: 'dhuhr', status: 'on_time' },
    });

    await expect(
      prisma.prayerLog.create({
        data: { userId: user.id, date: '2026-12-26', prayer: 'dhuhr', status: 'late' },
      })
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('allows different prayers, different dates, and different users', async () => {
    const userA = await createUser('a@example.com');
    const userB = await createUser('b@example.com');

    await prisma.prayerLog.createMany({
      data: [
        { userId: userA.id, date: '2026-12-26', prayer: 'fajr', status: 'on_time' },
        { userId: userA.id, date: '2026-12-26', prayer: 'dhuhr', status: 'late' },
        { userId: userA.id, date: '2026-12-27', prayer: 'fajr', status: 'qada' },
        { userId: userB.id, date: '2026-12-26', prayer: 'fajr', status: 'excused' },
      ],
    });

    expect(await prisma.prayerLog.count()).toBe(4);
  });

  it('rejects storing "missed" or invalid status values', async () => {
    const user = await createUser();

    await expect(
      prisma.prayerLog.create({
        data: { userId: user.id, date: '2026-12-26', prayer: 'asr', status: 'missed' },
      })
    ).rejects.toThrow();

    await expect(
      prisma.prayerLog.create({
        data: { userId: user.id, date: '2026-12-26', prayer: 'asr', status: 'invalid' },
      })
    ).rejects.toThrow();
  });

  it('deletes a user prayer logs automatically when the user is deleted', async () => {
    const user = await createUser();

    await prisma.prayerLog.create({
      data: { userId: user.id, date: '2026-12-26', prayer: 'maghrib', status: 'on_time' },
    });
    expect(await prisma.prayerLog.count()).toBe(1);

    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.prayerLog.count()).toBe(0);
  });
});
