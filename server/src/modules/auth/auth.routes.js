import { Router } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../../db/prisma.js';
import { signupSchema } from './auth.validation.js';

const router = Router();

// Cost factor 12 makes guessing passwords slow for attackers while staying fast for users.
const BCRYPT_SALT_ROUNDS = 12;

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

export default router;
