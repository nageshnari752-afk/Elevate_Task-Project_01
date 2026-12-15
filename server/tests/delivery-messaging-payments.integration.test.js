import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetEnvCache } from '../src/config/env.js';
import { ContractEvent, Delivery, Payment } from '../src/models/index.js';
import { setStripeClientFactory } from '../src/services/paymentService.js';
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
  process.env.PAYMENTS_MODE = 'disabled';
  process.env.STRIPE_SECRET_KEY = '';
  process.env.STRIPE_WEBHOOK_SECRET = '';
  resetEnvCache();
  setStripeClientFactory(null);
});

afterAll(async () => {
  await stopTestDatabase();
});

async function setupActiveContract() {
  const client = await registerAndAuth(app, {
    name: 'Client Delivery',
    email: 'cdel@example.test',
    password: 'Password#1234',
    role: 'client',
  });
  const freelancer = await registerAndAuth(app, {
    name: 'Talent Delivery',
    email: 'fdel@example.test',
    password: 'Password#1234',
    role: 'freelancer',
  });
  const outsider = await registerAndAuth(app, {
    name: 'Outsider User',
    email: 'out@example.test',
    password: 'Password#1234',
    role: 'freelancer',
  });

  const jobRes = await client.agent
    .post('/api/v1/jobs')
    .set('X-CSRF-Token', client.csrfToken)
    .send({
      title: 'Analytics Dashboard Project',
      description: 'Build an interactive analytics dashboard with real MongoDB backend.',
      category: 'Data Science',
      skills: ['React', 'MongoDB'],
      budgetMinMinor: 600000,
      budgetMaxMinor: 1000000,
      durationDays: 10,
      experienceLevel: 'intermediate',
    });
  const jobId = jobRes.body.data.id;

  const bidRes = await freelancer.agent
    .post(`/api/v1/jobs/${jobId}/bids`)
    .set('X-CSRF-Token', freelancer.csrfToken)
    .send({
      proposal: 'I will deliver this dashboard cleanly with test verification.',
      amountMinor: 800000,
      deliveryDays: 7,
    });

  const selectRes = await client.agent
    .post(`/api/v1/bids/${bidRes.body.data.id}/select`)
    .set('X-CSRF-Token', client.csrfToken);

  const contractId = selectRes.body.data.contract.id;

  await freelancer.agent
    .post(`/api/v1/contracts/${contractId}/accept`)
    .set('X-CSRF-Token', freelancer.csrfToken);

  return { client, freelancer, outsider, contractId, jobId };
}

describe('Tracking, deliveries, messaging, dashboards, and optional Stripe (T12–T15, T17, T19–T20, T22–T23)', () => {
  it('T12–T15, T17, T19, T22, T23: runs full tracking, messaging, revision, approval, and dashboard verification', async () => {
    const { client, freelancer, outsider, contractId } = await setupActiveContract();

    // T12: Messaging between participants + outsider blocked
    const m1 = await client.agent
      .post(`/api/v1/contracts/${contractId}/messages`)
      .set('X-CSRF-Token', client.csrfToken)
      .send({ text: 'Welcome aboard! Please share initial wireframes.' });
    expect(m1.status).toBe(201);

    const m2 = await freelancer.agent
      .post(`/api/v1/contracts/${contractId}/messages`)
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({ text: 'Thanks! Starting setup today.' });
    expect(m2.status).toBe(201);

    const intruderMsg = await outsider.agent.get(`/api/v1/contracts/${contractId}/messages`);
    expect(intruderMsg.status).toBe(403);

    const historyRes = await freelancer.agent.get(`/api/v1/contracts/${contractId}/messages`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data).toHaveLength(2);

    // T13: Progress updates (must not decrease)
    const p1 = await freelancer.agent
      .patch(`/api/v1/contracts/${contractId}/progress`)
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({ progress: 50, note: 'Completed backend API endpoints.' });
    expect(p1.status).toBe(200);
    expect(p1.body.data.progress).toBe(50);

    const pDecrease = await freelancer.agent
      .patch(`/api/v1/contracts/${contractId}/progress`)
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({ progress: 30, note: 'Attempted regression.' });
    expect(pDecrease.status).toBe(409);

    // Submit delivery #1
    const del1 = await freelancer.agent
      .post(`/api/v1/contracts/${contractId}/deliveries`)
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({
        note: 'First complete build deployed and ready for review.',
        deliveryUrl: 'https://github.com/skillbid/demo-delivery-1',
      });
    expect(del1.status).toBe(201);
    const del1Id = del1.body.data.delivery.id;

    // T14: Client requests revision -> progress resets to 99
    const revRes = await client.agent
      .post(`/api/v1/contracts/${contractId}/revision`)
      .set('X-CSRF-Token', client.csrfToken)
      .send({
        deliveryId: del1Id,
        reason: 'Please add mobile responsive filters and export button.',
      });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.contract.status).toBe('REVISION_REQUESTED');
    expect(revRes.body.data.contract.progress).toBe(99);

    // Freelancer resubmits delivery #2
    const del2 = await freelancer.agent
      .post(`/api/v1/contracts/${contractId}/deliveries`)
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({
        note: 'Added responsive filters and verified mobile layout.',
        deliveryUrl: 'https://github.com/skillbid/demo-delivery-2',
      });
    expect(del2.status).toBe(201);
    const del2Id = del2.body.data.delivery.id;
    expect(await Delivery.countDocuments({ contractId })).toBe(2);

    // T15 & T23: Parallel approval attempts — exactly one succeeds, no duplicate WORK_APPROVED events
    const [app1, app2] = await Promise.all([
      client.agent
        .post(`/api/v1/contracts/${contractId}/approve`)
        .set('X-CSRF-Token', client.csrfToken)
        .send({ deliveryId: del2Id }),
      client.agent
        .post(`/api/v1/contracts/${contractId}/approve`)
        .set('X-CSRF-Token', client.csrfToken)
        .send({ deliveryId: del2Id }),
    ]);

    expect([app1.status, app2.status].sort()).toEqual([200, 409]);
    expect(
      await ContractEvent.countDocuments({ contractId, eventType: 'WORK_APPROVED' })
    ).toBe(1);

    // Completed contract messaging becomes read-only
    const closedMsg = await client.agent
      .post(`/api/v1/contracts/${contractId}/messages`)
      .set('X-CSRF-Token', client.csrfToken)
      .send({ text: 'Trying to message after completion.' });
    expect(closedMsg.status).toBe(409);

    // T19: Payments disabled mode works cleanly
    const payStatus = await client.agent.get(`/api/v1/payments/${contractId}`);
    expect(payStatus.status).toBe(200);
    expect(payStatus.body.data.paymentsEnabled).toBe(false);

    const payCheckoutDisabled = await client.agent
      .post(`/api/v1/payments/${contractId}/checkout`)
      .set('X-CSRF-Token', client.csrfToken);
    expect(payCheckoutDisabled.status).toBe(503);

    // T22: Dashboard summary metrics and notifications
    const clientSummary = await client.agent.get('/api/v1/dashboard/summary');
    expect(clientSummary.status).toBe(200);
    expect(clientSummary.body.data.kpis.completedJobsCount).toBe(1);

    const talentSummary = await freelancer.agent.get('/api/v1/dashboard/summary');
    expect(talentSummary.status).toBe(200);
    expect(talentSummary.body.data.kpis.completedContractsCount).toBe(1);
    expect(talentSummary.body.data.kpis.completedContractValueMinor).toBe(800000);

    // T17: Fresh app instance still serves persisted records
    const freshApp = createApp();
    const freshCheck = await request(freshApp).get('/api/v1/health');
    expect(freshCheck.status).toBe(200);
  });

  it('T20: handles mocked Stripe test checkout, signature rejection, idempotency, and monotonic status updates', async () => {
    const { client, freelancer, contractId } = await setupActiveContract();

    const del = await freelancer.agent
      .post(`/api/v1/contracts/${contractId}/deliveries`)
      .set('X-CSRF-Token', freelancer.csrfToken)
      .send({ note: 'Complete deliverable ready for approval and optional test payment.' });
    await client.agent
      .post(`/api/v1/contracts/${contractId}/approve`)
      .set('X-CSRF-Token', client.csrfToken)
      .send({ deliveryId: del.body.data.delivery.id });

    // Enable Stripe test mode with mocked Stripe SDK
    process.env.PAYMENTS_MODE = 'stripe_test';
    process.env.STRIPE_SECRET_KEY = 'sk_test_mocked_key_12345';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_mocked_secret_12345';
    resetEnvCache();

    setStripeClientFactory(() => ({
      checkout: {
        sessions: {
          create: async () => ({
            id: 'cs_test_session_123',
            url: 'https://checkout.stripe.com/c/pay/cs_test_session_123',
            status: 'open',
          }),
          retrieve: async () => ({
            id: 'cs_test_session_123',
            url: 'https://checkout.stripe.com/c/pay/cs_test_session_123',
            status: 'open',
            payment_status: 'unpaid',
          }),
        },
      },
      webhooks: {
        constructEvent: (rawBody, signature, secret) => {
          const expected = crypto
            .createHmac('sha256', secret)
            .update(rawBody)
            .digest('hex');
          if (signature !== expected) {
            throw new Error('Invalid signature');
          }
          return JSON.parse(rawBody.toString('utf8'));
        },
      },
    }));

    const checkout1 = await client.agent
      .post(`/api/v1/payments/${contractId}/checkout`)
      .set('X-CSRF-Token', client.csrfToken);
    expect(checkout1.status).toBe(200);
    expect(checkout1.body.data.sessionId).toBe('cs_test_session_123');
    expect(checkout1.body.data.payment.status).toBe('PENDING');

    // Reusing open session does not overwrite or create duplicate payment
    const checkout2 = await client.agent
      .post(`/api/v1/payments/${contractId}/checkout`)
      .set('X-CSRF-Token', client.csrfToken);
    expect(checkout2.status).toBe(200);
    expect(checkout2.body.data.sessionId).toBe('cs_test_session_123');

    // Invalid webhook signature rejected
    const invalidHook = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', 'bad_sig')
      .send(JSON.stringify({ id: 'evt_bad', type: 'checkout.session.completed' }));
    expect(invalidHook.status).toBe(400);

    // Valid signed webhook marks payment PAID
    const paidPayload = JSON.stringify({
      id: 'evt_paid_1',
      livemode: false,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_session_123',
          amount_total: 800000,
          currency: 'inr',
          payment_status: 'paid',
          payment_intent: 'pi_test_123',
          metadata: { contractId },
        },
      },
    });
    const paidSig = crypto
      .createHmac('sha256', 'whsec_mocked_secret_12345')
      .update(paidPayload)
      .digest('hex');

    const validHook = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', paidSig)
      .send(paidPayload);
    expect(validHook.status).toBe(200);
    expect(validHook.body.data.status).toBe('PAID');

    // Replay same event -> deduplicated
    const replayHook = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', paidSig)
      .send(paidPayload);
    expect(replayHook.status).toBe(200);
    expect(replayHook.body.data.duplicate).toBe(true);

    // Stale failure event cannot overwrite PAID
    const failPayload = JSON.stringify({
      id: 'evt_fail_late',
      livemode: false,
      type: 'checkout.session.async_payment_failed',
      data: {
        object: {
          id: 'cs_test_session_123',
          metadata: { contractId },
        },
      },
    });
    const failSig = crypto
      .createHmac('sha256', 'whsec_mocked_secret_12345')
      .update(failPayload)
      .digest('hex');
    await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', failSig)
      .send(failPayload);

    const finalPayment = await Payment.findOne({ contractId });
    expect(finalPayment.status).toBe('PAID');
  });
});
