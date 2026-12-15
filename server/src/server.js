import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, initDatabaseIndexes } from './config/db.js';
import { loadEnv } from './config/env.js';
import { ALL_MODELS } from './models/index.js';
import { closeSocketServer, setupSocketServer } from './sockets/realtime.js';
import { logger } from './utils/logger.js';

let memoryReplSet = null;

async function start() {
  const env = loadEnv();
  let mongoUri = env.MONGODB_URI;

  if (process.env.USE_IN_MEMORY_REPLSET === 'true' && env.NODE_ENV !== 'production') {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    memoryReplSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: 'rs0' },
      instanceOpts: [{ launchTimeout: 45000 }],
    });
    mongoUri = memoryReplSet.getUri();
    logger.warn('Started ephemeral in-memory MongoDB replica set (data will not persist after exit)');
  }

  await connectDatabase(mongoUri);
  await initDatabaseIndexes(ALL_MODELS);

  if (process.env.SEED_ON_BOOT === 'true' && env.NODE_ENV !== 'production') {
    const { seedDemoData } = await import('./scripts/seed.js');
    await seedDemoData({ skipConnection: true });
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  setupSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info(`SkillBid API listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
      paymentsMode: env.PAYMENTS_MODE,
    });
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    closeSocketServer();
    await new Promise((resolve) => httpServer.close(resolve));
    await disconnectDatabase();
    if (memoryReplSet) {
      await memoryReplSet.stop();
    }
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Fatal startup error:', err.message);
  process.exit(1);
});
