import crypto from 'node:crypto';
import { logger } from '../utils/logger.js';

export function requestIdMiddleware(req, res, next) {
  const incoming = req.get('x-request-id');
  const requestId = incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  const start = Date.now();
  res.on('finish', () => {
    logger.info('HTTP request', {
      requestId,
      method: req.method,
      path: req.originalUrl?.split('?')[0],
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      userId: req.auth?.user?._id?.toString(),
    });
  });

  next();
}
