import { z } from 'zod';

// Supported calculation methods matching the `adhan` library names.
export const CALCULATION_METHODS = [
  'Karachi',
  'MuslimWorldLeague',
  'ISNA',
  'Egyptian',
  'UmmAlQura',
  'Dubai',
  'MoonsightingCommittee',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Tehran',
  'Turkey',
];

export const ASR_SCHOOLS = ['Hanafi', 'Shafi'];
export const ISHA_END_PREFERENCES = ['midnight', 'fajr'];

export const ISHA_END_EXPLANATION = {
  midnight:
    'Islamic midnight is halfway between Maghrib (sunset) and the next Fajr. Many scholars recommend praying Isha before this time, so we remind you before Islamic midnight by default.',
  fajr:
    'Fajr is the outer end limit for Isha prayer. Choose this if you prefer reminders based on the final boundary before morning prayer begins.',
};

// Pakistan defaults to Karachi method and Hanafi Asr school; users can always change both.
export function getDefaultPrayerSettings(countryCode) {
  const isPakistan = typeof countryCode === 'string' && countryCode.toUpperCase() === 'PK';
  return {
    calculationMethod: isPakistan ? 'Karachi' : 'MuslimWorldLeague',
    asrSchool: isPakistan ? 'Hanafi' : 'Shafi',
    ishaEndPreference: 'midnight',
  };
}

// Built-in check: throws a RangeError if the IANA time zone name is not real.
export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || timeZone.trim().length === 0) {
    return false;
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const locationSchema = z.object({
  latitude: z
    .number({ required_error: 'Latitude is required', invalid_type_error: 'Latitude must be a number' })
    .finite('Latitude must be a valid number')
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  longitude: z
    .number({ required_error: 'Longitude is required', invalid_type_error: 'Longitude must be a number' })
    .finite('Longitude must be a valid number')
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
  timeZone: z
    .string({ required_error: 'Time zone is required' })
    .trim()
    .refine(isValidTimeZone, 'Please enter a valid IANA time zone, e.g. Asia/Karachi'),
  locationLabel: z
    .string()
    .trim()
    .min(1, 'Location label cannot be empty')
    .max(120, 'Location label must be 120 characters or less')
    .optional()
    .nullable(),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Country code must be 2 letters, e.g. PK')
    .optional()
    .nullable(),
});

export const settingsSchema = z.object({
  calculationMethod: z.enum(CALCULATION_METHODS, {
    errorMap: () => ({ message: 'Please choose a supported calculation method' }),
  }),
  asrSchool: z.enum(ASR_SCHOOLS, {
    errorMap: () => ({ message: 'Asr school must be Hanafi or Shafi' }),
  }),
  ishaEndPreference: z.enum(ISHA_END_PREFERENCES, {
    errorMap: () => ({ message: 'Isha end preference must be midnight or fajr' }),
  }),
});
