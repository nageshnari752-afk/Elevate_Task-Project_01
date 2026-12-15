import { describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCache } from '../src/config/env.js';
import { assertValidMinorAmount, formatInrFromPaise, rupeesToPaise } from '../src/utils/money.js';
import { registerSchema, updateProfileSchema } from '../src/validators/authValidators.js';
import { createJobSchema } from '../src/validators/jobValidators.js';
import { httpUrlSchema } from '../src/middleware/validate.js';

describe('Money and validation utilities', () => {
  it('validates integer paise amounts and rejects floats/negatives/over-max', () => {
    expect(assertValidMinorAmount(500000)).toBe(500000);
    expect(() => assertValidMinorAmount(500.5)).toThrow();
    expect(() => assertValidMinorAmount(0)).toThrow();
    expect(() => assertValidMinorAmount(-100)).toThrow();
    expect(() => assertValidMinorAmount(200_000_000)).toThrow();

    expect(rupeesToPaise('7500')).toBe(750000);
    expect(rupeesToPaise(0)).toBeNull();
    expect(formatInrFromPaise(500000)).toContain('5,000');
  });

  it('rejects weak or placeholder JWT secrets and live Stripe keys in env config', () => {
    const prevSecret = process.env.JWT_SECRET;
    const prevPayMode = process.env.PAYMENTS_MODE;
    const prevStripeKey = process.env.STRIPE_SECRET_KEY;

    try {
      process.env.NODE_ENV = 'test';
      process.env.JWT_SECRET = 'replace_with_long_random_secret';
      resetEnvCache();
      expect(() => loadEnv({ forceReload: true })).toThrow(/placeholder/i);

      process.env.JWT_SECRET = 'valid_secret_value_with_more_than_thirty_two_characters_1234';
      process.env.PAYMENTS_MODE = 'stripe_test';
      process.env.STRIPE_SECRET_KEY = 'sk_live_not_allowed';
      resetEnvCache();
      expect(() => loadEnv({ forceReload: true })).toThrow(/sk_test_/i);
    } finally {
      process.env.JWT_SECRET = prevSecret;
      process.env.PAYMENTS_MODE = prevPayMode;
      process.env.STRIPE_SECRET_KEY = prevStripeKey;
      resetEnvCache();
    }
  });

  it('enforces password 72-byte limit, HTTP(S) URLs, budget ordering, and blocks role injection', () => {
    const longUtf8 = 'a'.repeat(73);
    expect(
      registerSchema.safeParse({
        name: 'Test User',
        email: 'user@example.test',
        password: longUtf8,
        role: 'client',
      }).success
    ).toBe(false);

    expect(httpUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(httpUrlSchema.safeParse('https://github.com/skillbid/demo').success).toBe(true);

    expect(
      createJobSchema.safeParse({
        title: 'Build an app',
        description: 'Detailed project scope with at least twenty characters.',
        category: 'Web Development',
        skills: ['React'],
        budgetMinMinor: 900000,
        budgetMaxMinor: 500000,
        durationDays: 10,
        experienceLevel: 'intermediate',
      }).success
    ).toBe(false);

    expect(
      updateProfileSchema.safeParse({
        name: 'Updated Name',
        role: 'client',
      }).success
    ).toBe(false);
  });
});
