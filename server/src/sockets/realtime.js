import { Server } from 'socket.io';
import { parse as parseCookies } from 'node:querystring';
import { Contract, Session } from '../models/index.js';
import { getAllowedOrigins, resolveAuthFromToken, SESSION_COOKIE_NAME } from '../middleware/auth.js';
import { objectIdSchema } from '../middleware/validate.js';
import { logger } from '../utils/logger.js';

let ioInstance = null;

function extractCookie(cookieHeader, name) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function setupSocketServer(httpServer) {
  const allowedOrigins = Array.from(getAllowedOrigins());

  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed'));
      },
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (origin && !allowedOrigins.includes(origin)) {
        return next(new Error('ORIGIN_FORBIDDEN'));
      }

      const cookieHeader = socket.handshake.headers.cookie;
      const rawToken = extractCookie(cookieHeader, SESSION_COOKIE_NAME) || parseCookies(cookieHeader || '')[SESSION_COOKIE_NAME];
      const auth = await resolveAuthFromToken(rawToken);
      if (!auth) {
        return next(new Error('UNAUTHORIZED'));
      }

      socket.data.userId = auth.user._id.toString();
      socket.data.role = auth.user.role;
      socket.data.sessionId = auth.session._id.toString();
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { userId, sessionId } = socket.data;
    socket.join(`user:${userId}`);
    socket.join(`session:${sessionId}`);

    socket.on('contract:join', async (payload, ack) => {
      try {
        const contractId = payload?.contractId;
        if (!objectIdSchema.safeParse(contractId).success) {
          ack?.({ ok: false, error: 'INVALID_ID' });
          return;
        }

        // Re-verify session is still active
        const activeSession = await Session.findOne({
          _id: sessionId,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        });
        if (!activeSession) {
          socket.disconnect(true);
          return;
        }

        const contract = await Contract.findById(contractId).select('clientId freelancerId');
        if (!contract) {
          ack?.({ ok: false, error: 'NOT_FOUND' });
          return;
        }

        const isParticipant =
          contract.clientId.toString() === userId || contract.freelancerId.toString() === userId;
        if (!isParticipant) {
          ack?.({ ok: false, error: 'FORBIDDEN' });
          return;
        }

        await socket.join(`contract:${contractId}`);
        ack?.({ ok: true });
      } catch (err) {
        logger.warn('Socket contract:join failed', { error: err?.message });
        ack?.({ ok: false, error: 'INTERNAL_ERROR' });
      }
    });

    socket.on('contract:leave', (payload) => {
      const contractId = payload?.contractId;
      if (objectIdSchema.safeParse(contractId).success) {
        socket.leave(`contract:${contractId}`);
      }
    });
  });

  return ioInstance;
}

export function getIo() {
  return ioInstance;
}

export function closeSocketServer() {
  if (ioInstance) {
    ioInstance.close();
    ioInstance = null;
  }
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

export function emitToContract(contractId, event, payload) {
  if (!ioInstance || !contractId) return;
  ioInstance.to(`contract:${contractId.toString()}`).emit(event, payload);
}

export function disconnectSessionSockets(sessionId) {
  if (!ioInstance || !sessionId) return;
  ioInstance.in(`session:${sessionId.toString()}`).disconnectSockets(true);
}
