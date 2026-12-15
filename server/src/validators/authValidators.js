import { z } from 'zod';
import { EXPERIENCE_LEVELS, USER_ROLES } from '../models/User.js';
import { MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';
import { httpUrlSchema } from '../middleware/validate.js';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name must be at most 80 characters.'),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters.')
      .refine(
        (val) => Buffer.byteLength(val, 'utf8') <= 72,
        'Password must not exceed 72 UTF-8 bytes.'
      ),
    role: z.enum(USER_ROLES, {
      errorMap: () => ({ message: 'Role must be either client or freelancer.' }),
    }),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
    password: z.string().min(1, 'Password is required.').max(256),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    bio: z.string().trim().max(1200).optional(),
    location: z.string().trim().max(120).optional(),
    skills: z
      .array(z.string().trim().min(1).max(40))
      .max(20, 'Maximum 20 skills allowed.')
      .optional(),
    experienceLevel: z.enum([...EXPERIENCE_LEVELS, '']).optional(),
    portfolioLinks: z.array(httpUrlSchema).max(5, 'Maximum 5 portfolio links allowed.').optional(),
    displayHourlyRateMinor: z
      .number()
      .int()
      .min(MIN_AMOUNT_MINOR)
      .max(MAX_AMOUNT_MINOR)
      .nullable()
      .optional(),
  })
  .strict();
