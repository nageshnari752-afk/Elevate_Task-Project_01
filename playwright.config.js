import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5055',
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node server/src/server.js',
    url: 'http://127.0.0.1:5055/api/v1/health',
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      NODE_ENV: 'test',
      PORT: '5055',
      APP_ORIGIN: 'http://127.0.0.1:5055',
      JWT_SECRET: 'e2e_playwright_super_long_secret_key_for_skillbid_testing_12345',
      JWT_ISSUER: 'skillbid',
      JWT_AUDIENCE: 'skillbid-web',
      SESSION_TTL_HOURS: '8',
      PAYMENTS_MODE: 'disabled',
      DEMO_SEED_ENABLED: 'true',
      USE_IN_MEMORY_REPLSET: 'true',
      SEED_ON_BOOT: 'true',
      SERVE_CLIENT_DIST: 'true',
    },
  },
});
