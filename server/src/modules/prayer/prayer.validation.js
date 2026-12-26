import { z } from 'zod';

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
