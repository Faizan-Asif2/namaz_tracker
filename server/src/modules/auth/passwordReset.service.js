import crypto from 'node:crypto';
import prisma from '../../db/prisma.js';
import { hashToken } from './emailVerification.service.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

// Create a fresh 1-hour password reset token and remove any older unused links for this user.
export async function createPasswordResetToken(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({
      where: { userId, usedAt: null },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  return rawToken;
}

// Claim a valid reset token, save the new password hash, and log out all old sessions atomically.
export async function resetPasswordWithToken(rawToken, newPasswordHash) {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    return { ok: false };
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const tokenRecord = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!tokenRecord) {
      return { ok: false };
    }

    // updateMany with usedAt: null ensures two simultaneous clicks cannot reuse one link.
    const claimed = await tx.passwordResetToken.updateMany({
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
      data: { passwordHash: newPasswordHash },
    });

    // Kick out all existing sessions so a stolen old cookie stops working immediately.
    await tx.session.deleteMany({
      where: { userId: tokenRecord.userId },
    });

    return { ok: true };
  });
}

// Temporary email sender until Brevo is plugged in during Module 6.
export async function sendPasswordResetEmail({ to, name, token }) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;

  if (process.env.NODE_ENV === 'test') {
    return;
  }

  console.info(
    `[DEV EMAIL] Password reset link for ${name} <${to}>: ${resetUrl}`
  );
}
