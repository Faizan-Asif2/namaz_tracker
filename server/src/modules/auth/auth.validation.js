import { z } from 'zod';

// E.164 international phone format: "+" followed by country code (1-9) and 7-14 more digits (8-15 total).
// This checks the format ONLY — it does not prove the user owns the number.
export const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

const e164PhoneString = z
  .string()
  .trim()
  .regex(
    E164_PHONE_REGEX,
    'Use international E.164 format with no spaces or dashes, e.g. +923001234567'
  );

// Rules for creating a new account.
// Emails are lowercased so "Ali@Mail.com" and "ali@mail.com" match the same account.
// Passwords are NOT trimmed because spaces can be part of someone's real password.
export const signupSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be 80 characters or less'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or less'),
  phoneNumber: e164PhoneString.optional().nullable(),
});

// Rules for logging in. We do not enforce min(8) here so wrong passwords simply return 401.
export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
});

// Keep password spaces intact just like sign-up.
export const resetPasswordSchema = z.object({
  token: z
    .string({ required_error: 'Reset token is required' })
    .trim()
    .min(1, 'Reset token is required'),
  password: z
    .string({ required_error: 'New password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or less'),
});

// Allow a valid E.164 phone number, or null to remove a saved number.
export const phoneUpdateSchema = z.object({
  phoneNumber: e164PhoneString.nullable(),
});
