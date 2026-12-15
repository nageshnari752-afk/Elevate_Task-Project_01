import Stripe from 'stripe';
import { loadEnv } from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import { Contract, Payment, StripeEvent } from '../models/index.js';
import { badRequest, conflict, forbidden, notFound, serviceUnavailable } from '../utils/errors.js';
import { assertContractParticipant } from './contractService.js';

let customStripeFactory = null;

export function setStripeClientFactory(factory) {
  customStripeFactory = factory;
}

function getStripeClient() {
  const env = loadEnv();
  if (env.PAYMENTS_MODE !== 'stripe_test') {
    throw serviceUnavailable('Test payments are disabled in this environment.', 'PAYMENTS_DISABLED');
  }
  if (customStripeFactory) {
    return customStripeFactory(env);
  }
  return new Stripe(env.STRIPE_SECRET_KEY);
}

export function serializePayment(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    contractId: doc.contractId.toString(),
    clientId: doc.clientId.toString(),
    amountMinor: doc.amountMinor,
    currency: doc.currency,
    status: doc.status,
    stripeSessionId: doc.stripeSessionId || null,
    paidAt: doc.paidAt || null,
    updatedAt: doc.updatedAt,
  };
}

export async function getContractPayment(contractId, userId) {
  const env = loadEnv();
  await assertContractParticipant(contractId, userId);

  const payment = await Payment.findOne({ contractId });
  return {
    paymentsEnabled: env.PAYMENTS_MODE === 'stripe_test',
    payment: serializePayment(payment),
  };
}

export async function createOrReuseCheckoutSession(contractId, clientId) {
  const env = loadEnv();
  const stripe = getStripeClient();

  const contract = await Contract.findById(contractId);
  if (!contract) {
    throw notFound('Contract not found.');
  }
  if (contract.clientId.toString() !== clientId.toString()) {
    throw forbidden('Only the project client can initiate a test payment.');
  }
  if (contract.status !== 'COMPLETED') {
    throw conflict('Test checkout is only available after the contract is approved and completed.', 'INVALID_STATE_TRANSITION');
  }

  let payment = await Payment.findOne({ contractId: contract._id });
  if (payment?.status === 'PAID') {
    throw conflict('This contract has already been marked as paid in test mode.', 'ALREADY_PAID');
  }

  // If a pending session exists, inspect Stripe before creating a new session
  if (payment?.status === 'PENDING' && payment.stripeSessionId) {
    try {
      const existingSession = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
      if (existingSession.status === 'open' && existingSession.url) {
        return {
          checkoutUrl: existingSession.url,
          sessionId: existingSession.id,
          payment: serializePayment(payment),
        };
      }
      if (existingSession.payment_status === 'paid') {
        throw conflict('Checkout session already completed; awaiting webhook confirmation.', 'PAYMENT_PENDING_CONFIRMATION');
      }
    } catch (err) {
      if (err?.statusCode === 409) throw err;
    }
  }

  if (!payment) {
    try {
      payment = await Payment.create({
        contractId: contract._id,
        clientId,
        amountMinor: contract.amountMinor,
        currency: 'INR',
        status: 'UNPAID',
      });
    } catch (err) {
      if (err?.code === 11000) {
        payment = await Payment.findOne({ contractId: contract._id });
      } else {
        throw err;
      }
    }
  }

  if (payment.status === 'PAID') {
    throw conflict('This contract has already been marked as paid.', 'ALREADY_PAID');
  }

  const attemptKey = `${contract._id.toString()}-${payment.updatedAt.getTime()}`;
  const successUrl = `${env.APP_ORIGIN}/contracts/${contract._id.toString()}?checkout=success`;
  const cancelUrl = `${env.APP_ORIGIN}/contracts/${contract._id.toString()}?checkout=cancelled`;

  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      currency: 'inr',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'inr',
            unit_amount: contract.amountMinor,
            product_data: {
              name: `SkillBid Test Payment: ${contract.titleSnapshot}`,
              description: `Contract ${contract._id.toString()} (Stripe Test Mode)`,
            },
          },
        },
      ],
      metadata: {
        contractId: contract._id.toString(),
        clientId: clientId.toString(),
        amountMinor: String(contract.amountMinor),
        currency: 'INR',
      },
      success_url: successUrl,
      cancel_url: cancelUrl,
    },
    { idempotencyKey: `skillbid-checkout-${attemptKey}` }
  );

  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $in: ['UNPAID', 'FAILED', 'PENDING'] } },
    {
      $set: {
        status: 'PENDING',
        stripeSessionId: session.id,
      },
    },
    { new: true }
  );

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
    payment: serializePayment(updatedPayment),
  };
}

export async function handleStripeWebhook({ rawBody, signature }) {
  const env = loadEnv();
  const stripe = getStripeClient();

  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw serviceUnavailable('Stripe webhook secret is not configured.', 'WEBHOOK_NOT_CONFIGURED');
  }
  if (!signature) {
    throw badRequest('Missing Stripe-Signature header.', 'INVALID_WEBHOOK_SIGNATURE');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw badRequest('Invalid Stripe webhook signature.', 'INVALID_WEBHOOK_SIGNATURE');
  }

  if (event.livemode === true) {
    throw badRequest('Live Stripe events are rejected in SkillBid test mode.', 'LIVE_MODE_REJECTED');
  }

  // Fast-path idempotency check before opening a transaction
  const alreadyProcessed = await StripeEvent.findOne({ stripeEventId: event.id }).select('_id');
  if (alreadyProcessed) {
    return { duplicate: true, eventId: event.id };
  }

  class DuplicateStripeEventError extends Error {}

  try {
    return await runInTransaction(async (session) => {
      try {
        await StripeEvent.create(
          [{ stripeEventId: event.id, processedAt: new Date() }],
          { session }
        );
      } catch (err) {
        if (err?.code === 11000) {
          throw new DuplicateStripeEventError();
        }
        throw err;
      }

      const sessionObj = event.data?.object;
      const contractId = sessionObj?.metadata?.contractId;

      if (!contractId) {
        return { ignored: true, reason: 'missing_contract_metadata' };
      }

      const payment = await Payment.findOne({ contractId }).session(session);
      if (!payment) {
        return { ignored: true, reason: 'payment_record_not_found' };
      }

      if (
        event.type === 'checkout.session.completed' ||
        event.type === 'checkout.session.async_payment_succeeded'
      ) {
        const amountMatches = sessionObj.amount_total === payment.amountMinor;
        const currencyMatches = String(sessionObj.currency || '').toLowerCase() === 'inr';
        const paid = sessionObj.payment_status === 'paid';
        const sessionMatches = !payment.stripeSessionId || payment.stripeSessionId === sessionObj.id;

        if (!amountMatches || !currencyMatches || !paid || !sessionMatches) {
          return { ignored: true, reason: 'mismatch_or_unpaid' };
        }

        // Monotonic transition: only transition from UNPAID/PENDING/FAILED -> PAID
        await Payment.findOneAndUpdate(
          { _id: payment._id, status: { $ne: 'PAID' } },
          {
            $set: {
              status: 'PAID',
              stripeSessionId: sessionObj.id,
              stripePaymentIntentId: sessionObj.payment_intent || null,
              paidAt: new Date(),
            },
          },
          { session }
        );

        return { processed: true, status: 'PAID' };
      }

      if (
        event.type === 'checkout.session.async_payment_failed' ||
        event.type === 'checkout.session.expired'
      ) {
        // Stale failure/expiry cannot overwrite PAID
        await Payment.findOneAndUpdate(
          { _id: payment._id, status: { $in: ['UNPAID', 'PENDING'] } },
          { $set: { status: 'FAILED' } },
          { session }
        );
        return { processed: true, status: 'FAILED' };
      }

      return { ignored: true, eventType: event.type };
    });
  } catch (err) {
    if (err instanceof DuplicateStripeEventError) {
      return { duplicate: true, eventId: event.id };
    }
    throw err;
  }
}
