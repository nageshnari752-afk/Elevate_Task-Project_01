import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_ENV_PATH = path.resolve(__dirname, '../../../.env');

const PLACEHOLDER_SECRETS = new Set([
  'replace_with_long_random_secret',
  'changeme',
  'secret',
  'jwt_secret',
  'your_jwt_secret',
  'supersecret',
  '1234567890',
]);

let cachedEnv = null;

export function loadEnv({ forceReload = false } = {}) {
  if (cachedEnv && !forceReload) {
    return cachedEnv;
  }

  if (process.env.NODE_ENV !== 'test') {
    dotenv.config({ path: ROOT_ENV_PATH });
  }

  const schema = z
    .object({
      NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
      PORT: z.coerce.number().int().min(1).max(65535).default(5000),
      APP_ORIGIN: z.string().url().default('http://localhost:5173'),
      MONGODB_URI: z.string().optional().default(''),
      JWT_SECRET: z
        .string()
        .min(32, 'JWT_SECRET must be at least 32 characters long')
        .refine(
          (val) => !PLACEHOLDER_SECRETS.has(val.trim().toLowerCase()),
          'JWT_SECRET must not use a placeholder or weak value'
        ),
      JWT_ISSUER: z.string().min(1).default('skillbid'),
      JWT_AUDIENCE: z.string().min(1).default('skillbid-web'),
      SESSION_TTL_HOURS: z.coerce.number().min(1).max(168).default(8),
      PAYMENTS_MODE: z.enum(['disabled', 'stripe_test']).default('disabled'),
      STRIPE_SECRET_KEY: z.string().optional().default(''),
      STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
      DEMO_SEED_ENABLED: z
        .enum(['true', 'false'])
        .optional()
        .default('false')
        .transform((v) => v === 'true'),
    })
    .superRefine((data, ctx) => {
      if (data.NODE_ENV !== 'test' && !data.MONGODB_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI is required (configure MongoDB Atlas or local replica set rs0)',
        });
      }
      if (data.PAYMENTS_MODE === 'stripe_test') {
        if (!data.STRIPE_SECRET_KEY || !data.STRIPE_SECRET_KEY.startsWith('sk_test_')) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['STRIPE_SECRET_KEY'],
            message: 'PAYMENTS_MODE=stripe_test requires a test key starting with sk_test_',
          });
        }
        if (data.STRIPE_SECRET_KEY.startsWith('sk_live_')) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['STRIPE_SECRET_KEY'],
            message: 'Live Stripe keys (sk_live_) are strictly forbidden in SkillBid MVP',
          });
        }
      }
    });

  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  cachedEnv = Object.freeze(parsed.data);
  return cachedEnv;
}

export function resetEnvCache() {
  cachedEnv = null;
}
