import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { loadEnv } from './config/env.js';
import { isDatabaseReady } from './config/db.js';
import { authenticate, requireRole, verifyOrigin } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { writeLimiter } from './middleware/rateLimit.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { validateQuery } from './middleware/validate.js';
import authRoutes from './routes/authRoutes.js';
import bidRoutes from './routes/bidRoutes.js';
import contractRoutes from './routes/contractRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import userRoutes from './routes/userRoutes.js';
import { listFreelancerBids } from './services/bidService.js';
import { getDashboardSummary } from './services/dashboardService.js';
import { listClientJobs } from './services/jobService.js';
import { handleStripeWebhook } from './services/paymentService.js';
import { listBidsQuerySchema } from './validators/bidValidators.js';
import { clientJobsQuerySchema } from './validators/jobValidators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const env = loadEnv();
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'ws:', 'wss:', env.APP_ORIGIN],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  app.use(requestIdMiddleware);

  // Stripe webhook requires raw body BEFORE express.json()
  app.post(
    '/api/v1/payments/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req, res, next) => {
      try {
        const signature = req.get('stripe-signature');
        const result = await handleStripeWebhook({ rawBody: req.body, signature });
        res.status(200).json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
  app.use(cookieParser());
  app.use(verifyOrigin);
  app.use('/api/v1', writeLimiter);

  app.get('/api/v1/health', (_req, res) => {
    if (!isDatabaseReady()) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'DB_UNAVAILABLE',
          message: 'Database connection is not ready.',
        },
      });
    }
    return res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        database: 'connected',
        paymentsMode: env.PAYMENTS_MODE,
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/jobs', jobRoutes);

  app.get(
    '/api/v1/client/jobs',
    authenticate(),
    requireRole('client'),
    validateQuery(clientJobsQuerySchema),
    async (req, res, next) => {
      try {
        const result = await listClientJobs(req.auth.user._id, req.validatedQuery);
        res.status(200).json({
          success: true,
          data: result.data,
          pagination: result.pagination,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    '/api/v1/freelancer/bids',
    authenticate(),
    requireRole('freelancer'),
    validateQuery(listBidsQuerySchema),
    async (req, res, next) => {
      try {
        const result = await listFreelancerBids(req.auth.user._id, req.validatedQuery);
        res.status(200).json({
          success: true,
          data: result.data,
          pagination: result.pagination,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use('/api/v1/bids', bidRoutes);
  app.use('/api/v1/contracts', contractRoutes);
  app.use('/api/v1/notifications', notificationRoutes);

  app.get('/api/v1/dashboard/summary', authenticate(), async (req, res, next) => {
    try {
      const summary = await getDashboardSummary(req.auth.user);
      res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/v1/payments', paymentRoutes);

  // API 404 before static fallback
  app.use('/api', notFoundHandler);

  // Serve built React app in production (or when SERVE_CLIENT_DIST=true in E2E tests)
  if (env.NODE_ENV === 'production' || process.env.SERVE_CLIENT_DIST === 'true') {
    const clientDistDir = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDistDir)) {
      app.use(express.static(clientDistDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
          return next();
        }
        return res.sendFile(path.join(clientDistDir, 'index.html'));
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
