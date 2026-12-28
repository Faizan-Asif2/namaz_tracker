import crypto from 'node:crypto';
import prisma from '../../db/prisma.js';
import { sendEmail } from '../notifications/email.service.js';
import { buildVerificationEmailTemplate } from '../notifications/emailTemplates.js';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Turn a raw link token into a fixed-length SHA-256 hash so the real token is never stored in DB.
export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

// Create a fresh one-time verification token and clear any older unused links for this user.
export async function createVerificationToken(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({
      where: { userId, usedAt: null },
    }),
    prisma.emailVerificationToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  return rawToken;
}

// Check a token and mark both the token as used and the user as verified in one safe transaction.
export async function verifyEmailToken(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    return { ok: false };
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const tokenRecord = await tx.emailVerificationToken.findUnique({
      where: { tokenHash },
    });

    if (!tokenRecord) {
      return { ok: false };
    }

    // updateMany with usedAt: null prevents two simultaneous clicks from reusing one link.
    const claimed = await tx.emailVerificationToken.updateMany({
      where: {
        id: tokenRecord.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (claimed.count === 0) {
      return { ok: false };
    }

    await tx.user.update({
      where: { id: tokenRecord.userId },
      data: { emailVerified: true },
    });

    return { ok: true };
  });
}

// Routes verification emails through the single sendEmail() service (Brevo in prod).
export async function sendVerificationEmail({ to, name, token }) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const verifyUrl = `${clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const template = buildVerificationEmailTemplate({ name, verifyUrl });
  return sendEmail({ to, toName: name, ...template });
}
