import { z } from 'zod';
import { CONTRACT_STATUSES } from '../models/Contract.js';
import { httpUrlSchema, objectIdSchema } from '../middleware/validate.js';

export const listContractsQuerySchema = z.object({
  status: z.enum(['', ...CONTRACT_STATUSES]).optional().default(''),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

export const updateProgressSchema = z
  .object({
    progress: z.number().int('Progress must be an integer percentage.').min(0).max(99),
    note: z.string().trim().min(2, 'Add a brief progress note.').max(500),
  })
  .strict();

export const createDeliverySchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(10, 'Delivery note must be at least 10 characters.')
      .max(3000),
    deliveryUrl: z.union([z.literal(''), httpUrlSchema]).optional().default(''),
  })
  .strict();

export const approveDeliverySchema = z
  .object({
    deliveryId: objectIdSchema,
  })
  .strict();

export const requestRevisionSchema = z
  .object({
    deliveryId: objectIdSchema,
    reason: z
      .string()
      .trim()
      .min(10, 'Please provide a revision reason of at least 10 characters.')
      .max(2000),
  })
  .strict();

export const createMessageSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty.')
      .max(2000, 'Message cannot exceed 2,000 characters.'),
  })
  .strict();

export const messagesQuerySchema = z.object({
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(30),
});

export const notificationsQuerySchema = z.object({
  unread: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});
