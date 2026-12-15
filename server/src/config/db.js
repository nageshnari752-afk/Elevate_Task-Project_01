import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

export async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 8000,
  });

  // Verify replica set primary readiness (required for multi-document ACID transactions)
  const adminDb = mongoose.connection.db.admin();
  const hello = await adminDb.command({ hello: 1 });
  if (!hello.setName) {
    await mongoose.disconnect();
    throw new Error(
      'MongoDB must be configured as a replica set (e.g., --replSet rs0 or MongoDB Atlas) to support transactions.'
    );
  }
  if (!hello.isWritablePrimary) {
    await mongoose.disconnect();
    throw new Error('MongoDB replica set member is not primary yet. Wait for election or check rs.status().');
  }

  logger.info('Connected to MongoDB replica set', {
    dbName: mongoose.connection.name,
    setName: hello.setName,
  });

  return mongoose.connection;
}

export async function initDatabaseIndexes(models) {
  for (const model of models) {
    await model.createCollection().catch(() => {
      // Ignore if collection already exists
    });
    await model.syncIndexes();
  }
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Execute a unit of work inside a MongoDB ACID transaction.
 * Any post-commit hooks registered via `onCommit(fn)` are collected per attempt
 * and executed strictly ONCE after the transaction commits.
 */
export async function runInTransaction(work) {
  const session = await mongoose.startSession();
  let result;
  let commitCallbacks = [];

  try {
    await session.withTransaction(
      async () => {
        // Reset callbacks on each retry attempt so retries never duplicate side effects
        commitCallbacks = [];
        const onCommit = (fn) => {
          if (typeof fn === 'function') {
            commitCallbacks.push(fn);
          }
        };
        result = await work(session, onCommit);
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
      }
    );
  } finally {
    await session.endSession();
  }

  for (const fn of commitCallbacks) {
    try {
      await fn();
    } catch (err) {
      logger.error('Post-commit callback failed', { error: err?.message });
    }
  }

  return result;
}
