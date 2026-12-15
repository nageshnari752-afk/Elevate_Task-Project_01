import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import {
  clearTestDatabase,
  registerAndAuth,
  startTestDatabase,
  stopTestDatabase,
} from './helpers/testDb.js';

let app;

beforeAll(async () => {
  await startTestDatabase();
  app = createApp();
});

beforeEach(async () => {
  await clearTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

describe('Auth, profiles, jobs, and security checks (T01–T05, T16)', () => {
  it('T01 & T02: registers both roles, hashes passwords, restores session, and revokes on logout', async () => {
    const clientAuth = await registerAndAuth(app, {
      name: 'Client One',
      email: 'Client@Example.Test',
      password: 'Password#1234',
      role: 'client',
    });
    expect(clientAuth.user.email).toBe('client@example.test');
    expect(clientAuth.user.role).toBe('client');
    expect(clientAuth.user.passwordHash).toBeUndefined();

    const dbUser = await User.findById(clientAuth.user.id).select('+passwordHash');
    expect(dbUser.passwordHash).toBeDefined();
    expect(dbUser.passwordHash).not.toBe('Password#1234');
    expect(dbUser.passwordHash.startsWith('$2b$')).toBe(true);

    // Session restores via /auth/me
    const meRes = await clientAuth.agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.id).toBe(clientAuth.user.id);

    // Duplicate email rejected with 409
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Dup Client',
      email: 'client@example.test',
      password: 'Password#1234',
      role: 'freelancer',
    });
    expect(dupRes.status).toBe(409);

    // Wrong password returns generic 401
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'client@example.test',
      password: 'WrongPassword#123',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.message).toBe('Invalid email or password.');

    // Logout revokes session and clears cookie
    const logoutRes = await clientAuth.agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', clientAuth.csrfToken);
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await clientAuth.agent.get('/api/v1/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  });

  it('T03, T04, T05, T16: enforces role checks, job ownership, search/filter, CSRF, and mass assignment protection', async () => {
    const client1 = await registerAndAuth(app, {
      name: 'Client One',
      email: 'c1@example.test',
      password: 'Password#1234',
      role: 'client',
    });
    const client2 = await registerAndAuth(app, {
      name: 'Client Two',
      email: 'c2@example.test',
      password: 'Password#1234',
      role: 'client',
    });
    const freelancer = await registerAndAuth(app, {
      name: 'Talent One',
      email: 'f1@example.test',
      password: 'Password#1234',
      role: 'freelancer',
    });

    // T16: Missing CSRF token rejected
    const missingCsrfRes = await client1.agent.post('/api/v1/jobs').send({
      title: 'Blocked without CSRF',
      description: 'This request has no CSRF token header and should be rejected.',
      category: 'Web Development',
      skills: ['React'],
      budgetMinMinor: 500000,
      budgetMaxMinor: 900000,
      durationDays: 7,
      experienceLevel: 'entry',
    });
    expect(missingCsrfRes.status).toBe(403);
    expect(missingCsrfRes.body.error.code).toBe('INVALID_CSRF_TOKEN');

    // T16: Role injection on profile update rejected
    const roleInjectRes = await freelancer.agent
      .patch('/api/v1/users/me')
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({ name: 'Hacker', role: 'client' });
    expect(roleInjectRes.status).toBe(400);

    // T03: Freelancer cannot create a job
    const freelancerPostJob = await freelancer.agent
      .post('/api/v1/jobs')
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({
        title: 'Freelancer cannot post',
        description: 'Freelancer should receive 403 forbidden for job creation.',
        category: 'Web Development',
        skills: ['React'],
        budgetMinMinor: 500000,
        budgetMaxMinor: 800000,
        durationDays: 10,
        experienceLevel: 'entry',
      });
    expect(freelancerPostJob.status).toBe(403);

    // T04: Invalid budget rejected
    const badBudget = await client1.agent
      .post('/api/v1/jobs')
      .set('X-CSRF-Token', client1.csrfToken)
      .send({
        title: 'Bad budget job',
        description: 'Min budget higher than max budget should fail validation.',
        category: 'Web Development',
        skills: ['React'],
        budgetMinMinor: 1000000,
        budgetMaxMinor: 500000,
        durationDays: 10,
        experienceLevel: 'entry',
      });
    expect(badBudget.status).toBe(400);

    // T04: Valid job posted & searchable
    const createJob = await client1.agent
      .post('/api/v1/jobs')
      .set('X-CSRF-Token', client1.csrfToken)
      .send({
        title: 'Build a React SaaS Portal',
        description: 'Need a clean React dashboard with Tailwind CSS and REST integration.',
        category: 'Web Development',
        skills: ['React', 'Tailwind CSS'],
        budgetMinMinor: 600000,
        budgetMaxMinor: 1200000,
        durationDays: 14,
        experienceLevel: 'intermediate',
      });
    expect(createJob.status).toBe(201);
    const jobId = createJob.body.data.id;

    const searchRes = await request(app).get('/api/v1/jobs?q=SaaS&category=Web%20Development');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].id).toBe(jobId);

    // T05: Another client cannot edit job they do not own
    const forbiddenEdit = await client2.agent
      .patch(`/api/v1/jobs/${jobId}`)
      .set('X-CSRF-Token', client2.csrfToken)
      .send({ title: 'Hijacked Job Title' });
    expect(forbiddenEdit.status).toBe(403);

    // T16: Invalid ObjectId returns 400
    const badIdRes = await request(app).get('/api/v1/jobs/not-a-valid-object-id');
    expect(badIdRes.status).toBe(400);
  });
});
