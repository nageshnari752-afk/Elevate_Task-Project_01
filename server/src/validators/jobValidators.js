import { z } from 'zod';
import { JOB_CATEGORIES, JOB_STATUSES } from '../models/Job.js';
import { EXPERIENCE_LEVELS } from '../models/User.js';
import { MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';

const budgetField = z
  .number()
  .int('Budget must be an integer amount in paise.')
  .min(MIN_AMOUNT_MINOR, 'Budget must be at least ₹1.')
  .max(MAX_AMOUNT_MINOR, 'Budget cannot exceed ₹10,00,000.');

const skillsField = z
  .array(z.string().trim().min(1, 'Skill cannot be empty.').max(40, 'Skill too long.'))
  .min(1, 'Add at least 1 required skill.')
  .max(15, 'Maximum 15 skills allowed.');

export const createJobSchema = z
  .object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters.').max(140),
    description: z.string().trim().min(20, 'Description must be at least 20 characters.').max(5000),
    category: z.enum(JOB_CATEGORIES, {
      errorMap: () => ({ message: 'Select a valid project category.' }),
    }),
    skills: skillsField,
    budgetMinMinor: budgetField,
    budgetMaxMinor: budgetField,
    durationDays: z.number().int().min(1, 'Duration must be at least 1 day.').max(365),
    experienceLevel: z.enum(EXPERIENCE_LEVELS),
  })
  .strict()
  .refine((data) => data.budgetMaxMinor >= data.budgetMinMinor, {
    message: 'Maximum budget must be greater than or equal to minimum budget.',
    path: ['budgetMaxMinor'],
  });

export const updateJobSchema = z
  .object({
    title: z.string().trim().min(5).max(140).optional(),
    description: z.string().trim().min(20).max(5000).optional(),
    category: z.enum(JOB_CATEGORIES).optional(),
    skills: skillsField.optional(),
    budgetMinMinor: budgetField.optional(),
    budgetMaxMinor: budgetField.optional(),
    durationDays: z.number().int().min(1).max(365).optional(),
    experienceLevel: z.enum(EXPERIENCE_LEVELS).optional(),
  })
  .strict();

export const listJobsQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(''),
  category: z.enum(['', ...JOB_CATEGORIES]).optional().default(''),
  minBudgetMinor: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : Number(v)),
    z.number().int().min(0).max(MAX_AMOUNT_MINOR).optional()
  ),
  maxBudgetMinor: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : Number(v)),
    z.number().int().min(0).max(MAX_AMOUNT_MINOR).optional()
  ),
  experienceLevel: z.enum(['', ...EXPERIENCE_LEVELS]).optional().default(''),
  sort: z.enum(['newest', 'budget_asc', 'budget_desc']).optional().default('newest'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

export const clientJobsQuerySchema = z.object({
  status: z.enum(['', ...JOB_STATUSES]).optional().default(''),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});
