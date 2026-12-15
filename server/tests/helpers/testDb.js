import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase, initDatabaseIndexes } from '../../src/config/db.js';
import { resetEnvCache } from '../../src/config/env.js';
import { ALL_MODELS } from '../../src/models/index.js';

let replSet = null;

export function configureTestEnv(overrides = {}) {
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5055';
  process.env.APP_ORIGIN = 'http://localhost:5173';
  process.env.JWT_SECRET = 'test_super_long_secret_key_for_skillbid_vitest_suite_999';
  process.env.JWT_ISSUER = 'skillbid';
  process.env.JWT_AUDIENCE = 'skillbid-web';
  process.env.SESSION_TTL_HOURS = '8';
  process.env.PAYMENTS_MODE = 'disabled';
  process.env.STRIPE_SECRET_KEY = '';
  process.env.STRIPE_WEBHOOK_SECRET = '';
  process.env.DEMO_SEED_ENABLED = 'false';
  for (const [k, v] of Object.entries(overrides)) {
    process.env[k] = v;
  }
  resetEnvCache();
}

export async function startTestDatabase() {
  configureTestEnv();
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, name: 'rs0' },
    instanceOpts: [{ launchTimeout: 45000 }],
  });
  const uri = replSet.getUri();
  process.env.MONGODB_URI = uri;
  await connectDatabase(uri);
  await initDatabaseIndexes(ALL_MODELS);
}

export async function clearTestDatabase() {
  for (const model of ALL_MODELS) {
    await model.deleteMany({});
  }
}

export async function stopTestDatabase() {
  await disconnectDatabase();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

export async function registerAndAuth(app, { name, email, password, role }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/register').send({ name, email, password, role });
  if (res.status !== 201) {
    throw new Error(`Failed to register test user ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    agent,
    user: res.body.data.user,
    csrfToken: res.body.data.csrfToken,
  };
}
