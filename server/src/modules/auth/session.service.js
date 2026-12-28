import crypto from 'node:crypto';
import prisma from '../../db/prisma.js';
import { hashToken } from './emailVerification.service.js';

export const SESSION_COOKIE_NAME = 'nt_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Pick cookie flags carefully so browser JS cannot read the cookie and HTTPS is used in prod.
function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

// Shared safe user fields returned by both /api/auth/login and /api/auth/me.
// Never exposes passwordHash or secret token hashes.
export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  phoneNumber: true,
  phoneVerified: true,
  latitude: true,
  longitude: true,
  timeZone: true,
  locationLabel: true,
  countryCode: true,
  calculationMethod: true,
  asrSchool: true,
  ishaEndPreference: true,
  language: true,
  theme: true,
  notifyPrayerStart: true,
  notifyEndingSoon: true,
  earlyReminderPrayer: true,
  earlyReminderMinutes: true,
  createdAt: true,
};

export function pickSafeUser(user) {
  const safe = {};
  for (const key of Object.keys(SAFE_USER_SELECT)) {
    safe[key] = user[key];
  }
  return safe;
}

export async function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return rawToken;
}

export async function getSessionUser(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  if (!session || session.expiresAt <= now) {
    return null;
  }

  return session.user;
}

export async function deleteSession(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    return;
  }

  const tokenHash = hashToken(rawToken);
  await prisma.session.deleteMany({
    where: { tokenHash },
  });
}

export function setSessionCookie(res, rawToken) {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    ...getCookieOptions(),
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
}

// Reusable guard middleware for every protected route in later modules.
export async function requireAuth(req, res, next) {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];

  try {
    const user = await getSessionUser(rawToken);

    if (!user) {
      return res.status(401).json({
        error: 'Please log in to continue',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error('Auth check failed:', error.message);
    return res.status(500).json({
      error: 'Could not verify your session right now',
    });
  }
}
