import { Router } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../../db/prisma.js';
import {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  phoneUpdateSchema,
} from './auth.validation.js';
import {
  createVerificationToken,
  sendVerificationEmail,
  verifyEmailToken,
} from './emailVerification.service.js';
import {
  createPasswordResetToken,
  resetPasswordWithToken,
  sendPasswordResetEmail,
} from './passwordReset.service.js';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createSession,
  deleteSession,
  requireAuth,
  setSessionCookie,
} from './session.service.js';

const router = Router();

// Cost factor 12 makes guessing passwords slow for attackers while staying fast for users.
const BCRYPT_SALT_ROUNDS = 12;

// Same reply for missing, verified, or unverified emails so strangers cannot probe accounts.
const RESEND_MESSAGE =
  'If an unverified account exists for that email, a verification link has been sent.';
const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, a password reset link has been sent.';

// Mounted at POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const parsed = signupSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your sign-up details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, email, password, phoneNumber } = parsed.data;

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        phoneNumber: phoneNumber ?? null,
        // Format-only check does not prove ownership, so always start false.
        phoneVerified: false,
      },
      // Select only safe fields so passwordHash is never sent back to the browser.
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        phoneNumber: true,
        phoneVerified: true,
        createdAt: true,
      },
    });

    const token = await createVerificationToken(user.id);
    await sendVerificationEmail({ to: user.email, name: user.name, token });

    return res.status(201).json({ user });
  } catch (error) {
    // Prisma error P2002 means PostgreSQL blocked a duplicate email.
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'An account with this email already exists',
      });
    }

    console.error('Sign-up failed:', error.message);
    return res.status(500).json({
      error: 'Could not create account right now',
    });
  }
});

// Mounted at POST /api/auth/verify-email
// Uses POST instead of GET so email scanners cannot automatically verify links.
router.post('/verify-email', async (req, res) => {
  const token = req.body?.token;

  if (typeof token !== 'string' || token.trim().length === 0) {
    return res.status(400).json({
      error: 'Verification token is required',
    });
  }

  try {
    const result = await verifyEmailToken(token.trim());

    if (!result.ok) {
      return res.status(400).json({
        error: 'This verification link is invalid, expired, or already used',
      });
    }

    return res.status(200).json({
      message: 'Email verified successfully',
    });
  } catch (error) {
    console.error('Email verification failed:', error.message);
    return res.status(500).json({
      error: 'Could not verify email right now',
    });
  }
});

// Mounted at POST /api/auth/resend-verification
router.post('/resend-verification', async (req, res) => {
  const email = typeof req.body?.email === 'string'
    ? req.body.email.trim().toLowerCase()
    : '';

  if (!email) {
    return res.status(400).json({
      error: 'Email is required',
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, emailVerified: true },
    });

    if (user && !user.emailVerified) {
      const token = await createVerificationToken(user.id);
      await sendVerificationEmail({ to: user.email, name: user.name, token });
    }

    return res.status(200).json({ message: RESEND_MESSAGE });
  } catch (error) {
    console.error('Resend verification failed:', error.message);
    return res.status(500).json({
      error: 'Could not send verification email right now',
    });
  }
});

// Mounted at POST /api/auth/login
router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your login details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Invalid email or password',
      });
    }

    // Check emailVerified only AFTER confirming the password so strangers cannot probe accounts.
    if (!user.emailVerified) {
      return res.status(403).json({
        error: 'Please verify your email before logging in',
      });
    }

    const sessionToken = await createSession(user.id);
    setSessionCookie(res, sessionToken);

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        phoneNumber: user.phoneNumber,
        phoneVerified: user.phoneVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Login failed:', error.message);
    return res.status(500).json({
      error: 'Could not log in right now',
    });
  }
});

// Mounted at POST /api/auth/logout
router.post('/logout', async (req, res) => {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];

  try {
    await deleteSession(rawToken);
    clearSessionCookie(res);
    return res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout failed:', error.message);
    return res.status(500).json({
      error: 'Could not log out right now',
    });
  }
});

// Mounted at GET /api/auth/me — returns the currently logged-in user.
router.get('/me', requireAuth, (req, res) => {
  return res.status(200).json({ user: req.user });
});

// Mounted at PATCH /api/auth/phone — validates E.164 format only (no SMS/WhatsApp OTP yet).
router.patch('/phone', requireAuth, async (req, res) => {
  const parsed = phoneUpdateSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your phone number format',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        phoneNumber: parsed.data.phoneNumber,
        // Always reset phoneVerified when changing/clearing the number so a user
        // cannot keep an old verified badge after switching numbers (for future OTP).
        phoneVerified: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        phoneNumber: true,
        phoneVerified: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      user,
      note: 'Phone number format validated only; SMS/WhatsApp verification is not enabled yet.',
    });
  } catch (error) {
    console.error('Phone update failed:', error.message);
    return res.status(500).json({
      error: 'Could not update phone number right now',
    });
  }
});

// Mounted at POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please enter a valid email address',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { email } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });

    if (user) {
      const token = await createPasswordResetToken(user.id);
      await sendPasswordResetEmail({ to: user.email, name: user.name, token });
    }

    return res.status(200).json({ message: FORGOT_PASSWORD_MESSAGE });
  } catch (error) {
    console.error('Forgot password failed:', error.message);
    return res.status(500).json({
      error: 'Could not process password reset right now',
    });
  }
});

// Mounted at POST /api/auth/reset-password
// Uses POST instead of GET so email scanners cannot automatically trigger it.
router.post('/reset-password', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your reset details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { token, password } = parsed.data;

  try {
    const newPasswordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const result = await resetPasswordWithToken(token, newPasswordHash);

    if (!result.ok) {
      return res.status(400).json({
        error: 'This reset link is invalid, expired, or already used',
      });
    }

    clearSessionCookie(res);
    return res.status(200).json({
      message: 'Password updated successfully. Please log in again.',
    });
  } catch (error) {
    console.error('Password reset failed:', error.message);
    return res.status(500).json({
      error: 'Could not reset password right now',
    });
  }
});

export default router;
