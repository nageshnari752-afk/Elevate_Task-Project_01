import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Bid, Contract, Job, Notification } from '../src/models/index.js';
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

async function seedJobAndTwoBids() {
  const client = await registerAndAuth(app, {
    name: 'Client Owner',
    email: 'owner@example.test',
    password: 'Password#1234',
    role: 'client',
  });
  const f1 = await registerAndAuth(app, {
    name: 'Freelancer One',
    email: 'f1@example.test',
    password: 'Password#1234',
    role: 'freelancer',
  });
  const f2 = await registerAndAuth(app, {
    name: 'Freelancer Two',
    email: 'f2@example.test',
    password: 'Password#1234',
    role: 'freelancer',
  });

  const jobRes = await client.agent
    .post('/api/v1/jobs')
    .set('X-CSRF-Token', client.csrfToken)
    .send({
      title: 'E-commerce Checkout API',
      description: 'Develop Node.js REST APIs with MongoDB transactions and tests.',
      category: 'Web Development',
      skills: ['Node.js', 'MongoDB'],
      budgetMinMinor: 700000,
      budgetMaxMinor: 1400000,
      durationDays: 10,
      experienceLevel: 'intermediate',
    });

  const jobId = jobRes.body.data.id;

  const b1 = await f1.agent
    .post(`/api/v1/jobs/${jobId}/bids`)
    .set('X-CSRF-Token', f1.csrfToken)
    .send({
      proposal: 'I will deliver clean Express services with Supertest coverage.',
      amountMinor: 900000,
      deliveryDays: 8,
    });

  const b2 = await f2.agent
    .post(`/api/v1/jobs/${jobId}/bids`)
    .set('X-CSRF-Token', f2.csrfToken)
    .send({
      proposal: 'Experienced MERN backend engineer ready to start today.',
      amountMinor: 1000000,
      deliveryDays: 7,
    });

  return {
    client,
    f1,
    f2,
    jobId,
    bid1Id: b1.body.data.id,
    bid2Id: b2.body.data.id,
  };
}

describe('Bidding & contract transactions (T06–T11, T21)', () => {
  it('T06: enforces unique bid per freelancer per job and locks material job edits once bids exist', async () => {
    const { client, f1, jobId } = await seedJobAndTwoBids();

    const dupBid = await f1.agent
      .post(`/api/v1/jobs/${jobId}/bids`)
      .set('X-CSRF-Token', f1.csrfToken)
      .send({
        proposal: 'Attempting duplicate proposal on same job should be rejected.',
        amountMinor: 850000,
        deliveryDays: 9,
      });
    expect(dupBid.status).toBe(409);

    const editLocked = await client.agent
      .patch(`/api/v1/jobs/${jobId}`)
      .set('X-CSRF-Token', client.csrfToken)
      .send({ budgetMaxMinor: 2000000 });
    expect(editLocked.status).toBe(409);
    expect(editLocked.body.error.code).toBe('MATERIAL_EDIT_LOCKED');
  });

  it('T07 & T08: handles parallel bid selection atomically without duplicate current contracts', async () => {
    const { client, bid1Id, bid2Id, jobId } = await seedJobAndTwoBids();

    const [res1, res2] = await Promise.all([
      client.agent.post(`/api/v1/bids/${bid1Id}/select`).set('X-CSRF-Token', client.csrfToken),
      client.agent.post(`/api/v1/bids/${bid2Id}/select`).set('X-CSRF-Token', client.csrfToken),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const currentContracts = await Contract.find({ jobId, isCurrent: true });
    expect(currentContracts).toHaveLength(1);
    const job = await Job.findById(jobId);
    expect(job.status).toBe('OFFERED');
  });

  it('T09 & T10: supports decline/revoke reopening, retains contract history, and activates on accept', async () => {
    const { client, f1, f2, jobId, bid1Id, bid2Id } = await seedJobAndTwoBids();

    // Select bid 1 -> OFFERED
    const select1 = await client.agent
      .post(`/api/v1/bids/${bid1Id}/select`)
      .set('X-CSRF-Token', client.csrfToken);
    expect(select1.status).toBe(201);
    const contract1Id = select1.body.data.contract.id;

    // Freelancer 1 declines -> job reopens OPEN, contract1 retained with isCurrent: false
    const declineRes = await f1.agent
      .post(`/api/v1/contracts/${contract1Id}/decline`)
      .set('X-CSRF-Token', f1.csrfToken);
    expect(declineRes.status).toBe(200);
    expect(declineRes.body.data.status).toBe('DECLINED');
    expect(declineRes.body.data.isCurrent).toBe(false);

    const reopenedJob = await Job.findById(jobId);
    expect(reopenedJob.status).toBe('OPEN');

    // Now select bid 2 -> OFFERED
    const select2 = await client.agent
      .post(`/api/v1/bids/${bid2Id}/select`)
      .set('X-CSRF-Token', client.csrfToken);
    expect(select2.status).toBe(201);
    const contract2Id = select2.body.data.contract.id;

    // Client revokes offer -> job reopens OPEN, contract2 retained as CANCELLED
    const revokeRes = await client.agent
      .post(`/api/v1/contracts/${contract2Id}/revoke`)
      .set('X-CSRF-Token', client.csrfToken);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.status).toBe('CANCELLED');
    expect(revokeRes.body.data.isCurrent).toBe(false);

    // Register third freelancer, bid, select, and accept
    const f3 = await registerAndAuth(app, {
      name: 'Freelancer Three',
      email: 'f3@example.test',
      password: 'Password#1234',
      role: 'freelancer',
    });
    const b3 = await f3.agent
      .post(`/api/v1/jobs/${jobId}/bids`)
      .set('X-CSRF-Token', f3.csrfToken)
      .send({
        proposal: 'Ready to deliver complete project with full documentation.',
        amountMinor: 1100000,
        deliveryDays: 6,
      });
    expect(b3.status).toBe(201);

    // Fourth freelancer leaves a competing pending bid
    const f4 = await registerAndAuth(app, {
      name: 'Freelancer Four',
      email: 'f4@example.test',
      password: 'Password#1234',
      role: 'freelancer',
    });
    const b4 = await f4.agent
      .post(`/api/v1/jobs/${jobId}/bids`)
      .set('X-CSRF-Token', f4.csrfToken)
      .send({
        proposal: 'Competing proposal that should be auto-rejected upon acceptance.',
        amountMinor: 1200000,
        deliveryDays: 9,
      });
    expect(b4.status).toBe(201);

    const select3 = await client.agent
      .post(`/api/v1/bids/${b3.body.data.id}/select`)
      .set('X-CSRF-Token', client.csrfToken);
    const contract3Id = select3.body.data.contract.id;

    // T11: Unrelated freelancer f2 cannot view contract3 or bids for job
    const intruderContract = await f2.agent.get(`/api/v1/contracts/${contract3Id}`);
    expect(intruderContract.status).toBe(403);
    const intruderJobBids = await f2.agent.get(`/api/v1/jobs/${jobId}/bids`);
    expect(intruderJobBids.status).toBe(403);

    // T10: f3 accepts contract3
    const acceptRes = await f3.agent
      .post(`/api/v1/contracts/${contract3Id}/accept`)
      .set('X-CSRF-Token', f3.csrfToken);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe('ACTIVE');
    expect(acceptRes.body.data.dueAt).toBeTruthy();

    const acceptedBid = await Bid.findById(b3.body.data.id);
    const rejectedOtherBid = await Bid.findById(b4.body.data.id);
    expect(acceptedBid.status).toBe('ACCEPTED');
    expect(rejectedOtherBid.status).toBe('REJECTED');

    // Verify historical contracts are preserved (total 3 contracts for this job, 1 current)
    expect(await Contract.countDocuments({ jobId })).toBe(3);
    expect(await Contract.countDocuments({ jobId, isCurrent: true })).toBe(1);
  });

  it('T21: prevents bid creation from racing into a concurrently cancelled job', async () => {
    const client = await registerAndAuth(app, {
      name: 'Client Race',
      email: 'racec@example.test',
      password: 'Password#1234',
      role: 'client',
    });
    const freelancer = await registerAndAuth(app, {
      name: 'Freelancer Race',
      email: 'racef@example.test',
      password: 'Password#1234',
      role: 'freelancer',
    });

    const jobRes = await client.agent
      .post('/api/v1/jobs')
      .set('X-CSRF-Token', client.csrfToken)
      .send({
        title: 'Race Condition Test Job',
        description: 'Testing concurrent cancellation vs bid creation inside transactions.',
        category: 'Other',
        skills: ['Testing'],
        budgetMinMinor: 500000,
        budgetMaxMinor: 900000,
        durationDays: 5,
        experienceLevel: 'entry',
      });
    const jobId = jobRes.body.data.id;

    const [cancelRes, bidRes] = await Promise.all([
      client.agent.post(`/api/v1/jobs/${jobId}/cancel`).set('X-CSRF-Token', client.csrfToken),
      freelancer.agent
        .post(`/api/v1/jobs/${jobId}/bids`)
        .set('X-CSRF-Token', freelancer.csrfToken)
        .send({
          proposal: 'Trying to submit a bid simultaneously with job cancellation.',
          amountMinor: 600000,
          deliveryDays: 5,
        }),
    ]);

    expect(cancelRes.status).toBe(200);
    const finalJob = await Job.findById(jobId);
    expect(finalJob.status).toBe('CANCELLED');

    // Either bid failed with 409 or if bid committed first, cancellation atomically rejected it
    const pendingBids = await Bid.countDocuments({ jobId, status: 'PENDING' });
    expect(pendingBids).toBe(0);
    expect([201, 409]).toContain(bidRes.status);

    // Notifications created accurately
    const notifs = await Notification.find({ recipientId: freelancer.user.id });
    if (bidRes.status === 201) {
      expect(notifs.some((n) => n.type === 'JOB_CANCELLED')).toBe(true);
    }
  });
});
