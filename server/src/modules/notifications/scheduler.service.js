import crypto from 'node:crypto';
import cron from 'node-cron';
import prisma from '../../db/prisma.js';
import { hashToken } from '../auth/emailVerification.service.js';
import { getDefaultPrayerSettings } from '../prayer/prayer.validation.js';
import { calculatePrayerTimes, getTodayDateString } from '../prayer/prayerTimes.service.js';
import { createUnsubscribeToken, sendEmail } from './email.service.js';
import { buildEndingSoonTemplate, buildPrayerStartTemplate } from './emailTemplates.js';

const START_WINDOW_MS = 5 * 60 * 1000; // Send start email within 5 min after prayer begins
const ENDING_WINDOW_TOLERANCE_MS = 5 * 60 * 1000; // Safe tolerance window for reminder tick
const ACTION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // "I have prayed" link expires in 24h

// Create a hashed one-time token for the "I have prayed" email confirmation page.
export async function createPrayerActionToken({ userId, date, prayer, now = new Date() }) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + ACTION_TOKEN_TTL_MS);

  await prisma.prayerActionToken.create({
    data: {
      userId,
      date,
      prayer,
      tokenHash,
      expiresAt,
    },
  });

  return rawToken;
}

// Consumes a one-time confirmation token via POST (never GET) and marks the prayer.
export async function confirmPrayerWithToken(rawToken, requestedStatus = 'on_time', now = new Date()) {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    return { ok: false, error: 'Invalid confirmation link' };
  }

  const allowedStatuses = ['on_time', 'late'];
  const status = allowedStatuses.includes(requestedStatus) ? requestedStatus : 'on_time';
  const tokenHash = hashToken(rawToken.trim());

  return prisma.$transaction(async (tx) => {
    const tokenRecord = await tx.prayerActionToken.findUnique({
      where: { tokenHash },
    });

    if (!tokenRecord) {
      return { ok: false, error: 'This confirmation link is invalid or expired' };
    }

    const claimed = await tx.prayerActionToken.updateMany({
      where: {
        id: tokenRecord.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (claimed.count === 0) {
      return { ok: false, error: 'This confirmation link is expired or already used' };
    }

    const log = await tx.prayerLog.upsert({
      where: {
        userId_date_prayer: {
          userId: tokenRecord.userId,
          date: tokenRecord.date,
          prayer: tokenRecord.prayer,
        },
      },
      update: { status },
      create: {
        userId: tokenRecord.userId,
        date: tokenRecord.date,
        prayer: tokenRecord.prayer,
        status,
      },
    });

    return { ok: true, log };
  });
}

async function tryClaimNotificationLog({ userId, date, prayer, type, initialStatus = 'sent' }) {
  try {
    return await prisma.notificationLog.create({
      data: {
        userId,
        date,
        prayer,
        type,
        status: initialStatus,
      },
    });
  } catch (error) {
    // P2002 means this exact (user, date, prayer, type) notification was already recorded.
    if (error.code === 'P2002') {
      return null;
    }
    throw error;
  }
}

function buildUrls({ confirmToken, userId }) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const confirmUrl = `${clientUrl}/confirm-prayer?token=${encodeURIComponent(confirmToken)}`;
  const unsubToken = createUnsubscribeToken(userId);
  const unsubscribeUrl = unsubToken
    ? `${clientUrl}/unsubscribe?token=${encodeURIComponent(unsubToken)}`
    : null;
  return { confirmUrl, unsubscribeUrl };
}

// Processes a single scheduler tick. Accepts `now` so tests can drive it with a fake clock.
export async function runNotificationTick(now = new Date()) {
  const stats = { checkedUsers: 0, sent: 0, skipped: 0, failed: 0 };
  const nowMs = now.getTime();

  const users = await prisma.user.findMany({
    where: {
      emailVerified: true,
      latitude: { not: null },
      longitude: { not: null },
      timeZone: { not: null },
      OR: [{ notifyPrayerStart: true }, { notifyEndingSoon: true }],
    },
    select: {
      id: true,
      name: true,
      email: true,
      latitude: true,
      longitude: true,
      timeZone: true,
      countryCode: true,
      calculationMethod: true,
      asrSchool: true,
      ishaEndPreference: true,
      notifyPrayerStart: true,
      notifyEndingSoon: true,
      earlyReminderPrayer: true,
      earlyReminderMinutes: true,
    },
  });

  for (const user of users) {
    stats.checkedUsers += 1;
    const todayInZone = getTodayDateString(user.timeZone, now);
    const defaults = getDefaultPrayerSettings(user.countryCode);

    const schedule = calculatePrayerTimes({
      latitude: user.latitude,
      longitude: user.longitude,
      timeZone: user.timeZone,
      dateString: todayInZone,
      calculationMethod: user.calculationMethod || defaults.calculationMethod,
      asrSchool: user.asrSchool || defaults.asrSchool,
      ishaEndPreference: user.ishaEndPreference || defaults.ishaEndPreference,
    });

    for (const prayer of schedule.prayers) {
      const startMs = new Date(prayer.start).getTime();
      const endMs = new Date(prayer.end).getTime();

      // Email 1: prayer time has started
      if (user.notifyPrayerStart && nowMs >= startMs && nowMs < startMs + START_WINDOW_MS) {
        const claimed = await tryClaimNotificationLog({
          userId: user.id,
          date: todayInZone,
          prayer: prayer.key,
          type: 'prayer_start',
        });

        if (!claimed) {
          stats.skipped += 1;
        } else {
          const token = await createPrayerActionToken({
            userId: user.id,
            date: todayInZone,
            prayer: prayer.key,
            now,
          });
          const { confirmUrl, unsubscribeUrl } = buildUrls({ confirmToken: token, userId: user.id });
          const template = buildPrayerStartTemplate({
            name: user.name,
            prayerName: prayer.name,
            startLocal: prayer.startLocal,
            endLocal: prayer.endLocal,
            confirmUrl,
            unsubscribeUrl,
          });

          const result = await sendEmail({
            to: user.email,
            toName: user.name,
            ...template,
          });

          if (result.ok) {
            stats.sent += 1;
          } else {
            stats.failed += 1;
            const nextStatus = result.reason === 'daily_limit' ? 'skipped_limit' : 'failed';
            await prisma.notificationLog.update({
              where: { id: claimed.id },
              data: { status: nextStatus, errorMessage: result.error?.slice(0, 200) || null },
            });
          }
        }
      }

      // Email 2: 15 minutes (or smart early reminder offset) before prayer ends, ONLY if unmarked.
      const leadMinutes =
        user.earlyReminderPrayer === prayer.key && user.earlyReminderMinutes > 15
          ? user.earlyReminderMinutes
          : 15;
      const reminderStartMs = endMs - leadMinutes * 60 * 1000;
      const reminderEndMs = Math.min(endMs, reminderStartMs + ENDING_WINDOW_TOLERANCE_MS);

      if (user.notifyEndingSoon && nowMs >= reminderStartMs && nowMs < reminderEndMs) {
        // Re-check PrayerLog right before claiming/sending so a prayer just marked is skipped.
        const existingLog = await prisma.prayerLog.findUnique({
          where: {
            userId_date_prayer: {
              userId: user.id,
              date: todayInZone,
              prayer: prayer.key,
            },
          },
          select: { id: true },
        });

        if (existingLog) {
          const skipRecord = await tryClaimNotificationLog({
            userId: user.id,
            date: todayInZone,
            prayer: prayer.key,
            type: 'ending_soon',
            initialStatus: 'skipped_already_prayed',
          });
          if (skipRecord) {
            stats.skipped += 1;
          }
          continue;
        }

        const claimed = await tryClaimNotificationLog({
          userId: user.id,
          date: todayInZone,
          prayer: prayer.key,
          type: 'ending_soon',
        });

        if (!claimed) {
          stats.skipped += 1;
        } else {
          const token = await createPrayerActionToken({
            userId: user.id,
            date: todayInZone,
            prayer: prayer.key,
            now,
          });
          const { confirmUrl, unsubscribeUrl } = buildUrls({ confirmToken: token, userId: user.id });
          const minutesLeft = Math.max(1, Math.round((endMs - nowMs) / 60000));
          const resolvedIshaEnd = user.ishaEndPreference || defaults.ishaEndPreference;
          const template = buildEndingSoonTemplate({
            name: user.name,
            prayerName: prayer.name,
            minutesLeft,
            endLocal: prayer.endLocal,
            confirmUrl,
            unsubscribeUrl,
            isIslamicMidnight: prayer.key === 'isha' && resolvedIshaEnd === 'midnight',
          });

          const result = await sendEmail({
            to: user.email,
            toName: user.name,
            ...template,
          });

          if (result.ok) {
            stats.sent += 1;
          } else {
            stats.failed += 1;
            const nextStatus = result.reason === 'daily_limit' ? 'skipped_limit' : 'failed';
            await prisma.notificationLog.update({
              where: { id: claimed.id },
              data: { status: nextStatus, errorMessage: result.error?.slice(0, 200) || null },
            });
          }
        }
      }
    }
  }

  return stats;
}

let scheduledTask = null;

// Starts the every-minute cron job only from server.js (never during tests).
export function startNotificationScheduler() {
  if (scheduledTask) {
    return scheduledTask;
  }

  scheduledTask = cron.schedule('* * * * *', async () => {
    try {
      await runNotificationTick(new Date());
    } catch (error) {
      console.error('Notification scheduler tick failed:', error.message);
    }
  });

  console.log('Notification scheduler started (runs every minute).');
  return scheduledTask;
}
