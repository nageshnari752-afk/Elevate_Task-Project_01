import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { loadEnv } from '../config/env.js';
import { Session, User } from '../models/index.js';
import {
  deriveCsrfToken,
  hashTokenId,
  signSessionJwt,
} from '../middleware/auth.js';
import { conflict, notFound, unauthorized } from '../utils/errors.js';
import { disconnectSessionSockets } from '../sockets/realtime.js';

const BCRYPT_ROUNDS = 12;

async function createSessionForUser(user) {
  const env = loadEnv();
  const tokenId = crypto.randomUUID();
  const tokenIdHash = hashTokenId(tokenId);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

  await Session.create({
    userId: user._id,
    tokenIdHash,
    expiresAt,
  });

  const jwtToken = signSessionJwt({
    userId: user._id,
    role: user.role,
    tokenId,
  });

  const csrfToken = deriveCsrfToken(tokenId, env.JWT_SECRET);

  return {
    jwtToken,
    csrfToken,
    user: user.toSafeJSON(),
  };
}

export async function registerUser({ name, email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).select('_id');
  if (existing) {
    throw conflict('An account with this email already exists.', 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role,
  });

  return createSessionForUser(user);
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  // Perform constant-ish time check to avoid email enumeration timing leaks
  if (!user) {
    await bcrypt.compare(password, '$2b$12$invalidhashplaceholder0000000000000000000000000000000');
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  return createSessionForUser(user);
}

export async function logoutSession(session) {
  if (!session) return;
  await Session.updateOne(
    { _id: session._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  disconnectSessionSockets(session._id);
}

export async function updateMyProfile(user, updates) {
  const allowedFields =
    user.role === 'freelancer'
      ? ['name', 'bio', 'location', 'skills', 'experienceLevel', 'portfolioLinks', 'displayHourlyRateMinor']
      : ['name', 'bio', 'location'];

  const sanitizedUpdate = {};
  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      sanitizedUpdate[field] = updates[field];
    }
  }

  // Deduplicate skills if provided
  if (sanitizedUpdate.skills) {
    sanitizedUpdate.skills = Array.from(new Set(sanitizedUpdate.skills.map((s) => s.trim()).filter(Boolean)));
  }

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: sanitizedUpdate },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw notFound('User account not found.');
  }

  return updated.toSafeJSON();
}

export async function getPublicFreelancerProfile(freelancerId) {
  const user = await User.findOne({ _id: freelancerId, role: 'freelancer' });
  if (!user) {
    throw notFound('Freelancer profile not found.');
  }
  return user.toPublicSummary();
}
