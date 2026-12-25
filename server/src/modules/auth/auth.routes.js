import { Router } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../../db/prisma.js';
import { signupSchema } from './auth.validation.js';
import {
  createVerificationToken,
  sendVerificationEmail,
  verifyEmailToken,
} from './emailVerification.service.js';

const router = Router();

// Cost factor 12 makes guessing passwords slow for attackers while staying fast for users.
const BCRYPT_SALT_ROUNDS = 12;

// Same reply for missing, verified, or unverified emails so strangers cannot probe accounts.
const RESEND_MESSAGE =
  'If an unverified account exists for that email, a verification link has been sent.';

// Mounted at POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const parsed = signupSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your sign-up details',
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, email, password } = parsed.data;

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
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

export default router;
