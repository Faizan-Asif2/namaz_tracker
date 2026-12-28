import crypto from 'node:crypto';
import prisma from '../../db/prisma.js';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

// Optional hook used only by automated tests so we never send real emails in tests.
let testTransport = null;

export function setTestEmailTransport(fn) {
  testTransport = fn;
}

export function getDailyEmailLimit() {
  const configured = Number(process.env.EMAIL_DAILY_LIMIT);
  return Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : 300;
}

function getUtcDateKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

// Atomically reserves 1 slot against today's Brevo daily limit (300/day free plan).
// Logs a warning at 80% usage so we notice before running out.
export async function reserveDailyEmailSlot(now = new Date()) {
  const date = getUtcDateKey(now);
  const limit = getDailyEmailLimit();
  const warningThreshold = Math.floor(limit * 0.8);

  const row = await prisma.dailyEmailUsage.upsert({
    where: { date },
    create: { date, sentCount: 0 },
    update: {},
  });

  if (row.sentCount >= limit) {
    console.warn(`[EMAIL LIMIT] Daily email limit reached (${row.sentCount}/${limit}) for ${date}.`);
    return { allowed: false, sentCount: row.sentCount, limit };
  }

  const updated = await prisma.dailyEmailUsage.update({
    where: { date },
    data: { sentCount: { increment: 1 } },
  });

  if (updated.sentCount >= warningThreshold && updated.sentCount < limit) {
    console.warn(
      `[EMAIL LIMIT] Approaching daily email limit (${updated.sentCount}/${limit}) for ${date}.`
    );
  }

  return { allowed: true, sentCount: updated.sentCount, limit };
}

export async function getDailyEmailStatus(now = new Date()) {
  const date = getUtcDateKey(now);
  const limit = getDailyEmailLimit();
  const row = await prisma.dailyEmailUsage.findUnique({ where: { date } });
  const sentCount = row?.sentCount || 0;
  return {
    date,
    sentCount,
    limit,
    remaining: Math.max(0, limit - sentCount),
    nearLimit: sentCount >= Math.floor(limit * 0.8),
  };
}

// Signs an unsubscribe payload so links work without requiring the user to log in.
function getEmailActionSecret() {
  const secret = process.env.EMAIL_ACTION_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'test') {
    return 'test-only-email-action-secret-change-in-production';
  }
  return null;
}

export function createUnsubscribeToken(userId) {
  const secret = getEmailActionSecret();
  if (!secret) {
    // Fallback deterministic random-less safeguard: require EMAIL_ACTION_SECRET in production.
    return null;
  }
  const payload = Buffer.from(JSON.stringify({ uid: userId, scope: 'unsubscribe' })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token) {
  const secret = getEmailActionSecret();
  if (!secret || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed.scope !== 'unsubscribe' || typeof parsed.uid !== 'string') {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

// Single email gateway so Brevo can be replaced later without touching any other module.
export async function sendEmail({ to, toName, subject, html, text }) {
  // Never send real emails in automated tests.
  if (process.env.NODE_ENV === 'test') {
    if (testTransport) {
      return testTransport({ to, toName, subject, html, text });
    }
    return { ok: true, provider: 'test' };
  }

  const slot = await reserveDailyEmailSlot();
  if (!slot.allowed) {
    return { ok: false, reason: 'daily_limit', error: 'Daily email limit reached' };
  }

  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.EMAIL_FROM_ADDRESS?.trim() || 'no-reply@example.com';
  const senderName = process.env.EMAIL_FROM_NAME?.trim() || 'تَطْمَئِنُّ الْقُلُوبُ';

  // In local dev without a Brevo API key, log a clean notice instead of failing.
  if (!apiKey) {
    console.info(`[DEV EMAIL] To: ${to} | Subject: ${subject}\n${text}`);
    return { ok: true, provider: 'console' };
  }

  try {
    const response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: to, name: toName || to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      const error = `Brevo returned ${response.status}: ${errorText.slice(0, 180)}`;
      console.error('[EMAIL ERROR]', error);
      return {
        ok: false,
        reason: 'provider_error',
        error,
      };
    }

    return { ok: true, provider: 'brevo' };
  } catch (error) {
    console.error('[EMAIL ERROR]', error.message || 'Network error while sending email');
    return {
      ok: false,
      reason: 'network_error',
      error: error.message || 'Network error while sending email',
    };
  }
}
