import { z } from 'zod';
import { BID_STATUSES } from '../models/Bid.js';
import { MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';

export const createBidSchema = z
  .object({
    proposal: z
      .string()
      .trim()
      .min(20, 'Cover letter must be at least 20 characters.')
      .max(3000, 'Cover letter cannot exceed 3,000 characters.'),
    amountMinor: z
      .number()
      .int('Proposed price must be an integer in paise.')
      .min(MIN_AMOUNT_MINOR, 'Bid amount must be at least ₹1.')
      .max(MAX_AMOUNT_MINOR, 'Bid amount cannot exceed ₹10,00,000.'),
    deliveryDays: z.number().int().min(1, 'Delivery days must be at least 1.').max(365),
  })
  .strict();

export const updateBidSchema = z
  .object({
    proposal: z.string().trim().min(20).max(3000).optional(),
    amountMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR).optional(),
    deliveryDays: z.number().int().min(1).max(365).optional(),
  })
  .strict()
  .refine((val) => Object.keys(val).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const listBidsQuerySchema = z.object({
  status: z.enum(['', ...BID_STATUSES]).optional().default(''),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});
