import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { loadEnv } from '../config/env.js';
import { Session, User } from '../models/index.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export const SESSION_COOKIE_NAME = 'skillbid_session';

export function hashTokenId(tokenId) {
  return crypto.createHash('sha256').update(String(tokenId)).digest('hex');
}

export function deriveCsrfToken(tokenId, jwtSecret) {
  return crypto.createHmac('sha256', jwtSecret).update(`csrf:${tokenId}`).digest('hex');
}

export function signSessionJwt({ userId, role, tokenId }) {
  const env = loadEnv();
  const expiresInSeconds = Math.round(env.SESSION_TTL_HOURS * 3600);
  return jwt.sign({ role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    subject: userId.toString(),
    jwtid: tokenId,
    expiresIn: expiresInSeconds,
  });
}

export function verifySessionJwt(token) {
  const env = loadEnv();
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

export function getCookieOptions() {
  const env = loadEnv();
  const maxAgeMs = Math.round(env.SESSION_TTL_HOURS * 3600 * 1000);
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export async function resolveAuthFromToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return null;
  }

  let payload;
  try {
    payload = verifySessionJwt(rawToken);
  } catch {
    return null;
  }

  if (!payload?.sub || !payload?.jti) {
    return null;
  }

  const tokenIdHash = hashTokenId(payload.jti);
  const now = new Date();
  const session = await Session.findOne({
    tokenIdHash,
    userId: payload.sub,
    revokedAt: null,
    expiresAt: { $gt: now },
  });

  if (!session) {
    return null;
  }

  const user = await User.findById(session.userId);
  if (!user) {
    return null;
  }

  const env = loadEnv();
  const csrfToken = deriveCsrfToken(payload.jti, env.JWT_SECRET);

  return {
    user,
    session,
    tokenId: payload.jti,
    csrfToken,
  };
}

export function authenticate({ optional = false } = {}) {
  return async (req, _res, next) => {
    try {
      const token = req.cookies?.[SESSION_COOKIE_NAME];
      const auth = await resolveAuthFromToken(token);
      if (!auth) {
        if (optional) {
          req.auth = null;
          return next();
        }
        return next(unauthorized('Authentication required. Please sign in.'));
      }
      req.auth = auth;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.auth?.user) {
      return next(unauthorized());
    }
    if (!allowedRoles.includes(req.auth.user.role)) {
      return next(forbidden('Your account role cannot perform this action.'));
    }
    return next();
  };
}

export function getAllowedOrigins() {
  const env = loadEnv();
  const origins = new Set([env.APP_ORIGIN]);
  if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add(`http://localhost:${env.PORT}`);
    origins.add(`http://127.0.0.1:${env.PORT}`);
  }
  return origins;
}

export function verifyOrigin(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  // Stripe webhook verifies its own cryptographic signature using raw request body
  if (req.originalUrl?.split('?')[0] === '/api/v1/payments/webhook') {
    return next();
  }

  const env = loadEnv();
  const allowedOrigins = getAllowedOrigins();
  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  let requestOrigin = originHeader || null;
  if (!requestOrigin && refererHeader) {
    try {
      requestOrigin = new URL(refererHeader).origin;
    } catch {
      return next(forbidden('Invalid request referer.', 'INVALID_ORIGIN'));
    }
  }

  if (!requestOrigin) {
    // Direct non-browser API test clients in Vitest/Supertest may omit Origin
    if (env.NODE_ENV === 'test') {
      return next();
    }
    return next(forbidden('Missing Origin header for state-changing request.', 'INVALID_ORIGIN'));
  }

  if (!allowedOrigins.has(requestOrigin)) {
    return next(forbidden('Request origin is not permitted.', 'INVALID_ORIGIN'));
  }

  return next();
}

export function requireCsrf(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  if (!req.auth?.csrfToken) {
    return next(unauthorized());
  }

  const provided = req.get('x-csrf-token');
  if (!provided || typeof provided !== 'string') {
    return next(forbidden('Missing CSRF token.', 'INVALID_CSRF_TOKEN'));
  }

  const expectedBuf = Buffer.from(req.auth.csrfToken, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return next(forbidden('Invalid CSRF token.', 'INVALID_CSRF_TOKEN'));
  }

  return next();
}
