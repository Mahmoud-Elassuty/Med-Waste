import { Router, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import { Prisma, type PaymentCheckout } from '@prisma/client';
import { createGuestOrderInputSchema, createOrderInputSchema, chooseSubscriptionInputSchema } from '@medwaste/shared';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getDatabase } from '../db/client.js';
import { requireRole, type Identity } from '../auth/identity.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import { createOrderInTransaction, type OrderOwner } from './shop.js';
import { stripeAmount, stripeClient, stripeMode, stripeReady } from '../services/stripe.js';

const checkoutLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false });
const sessionIdSchema = z.string().regex(/^cs_(test|live)_[A-Za-z0-9]+$/);
const db = () => getDatabase() ?? (() => { throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); })();

function customerIdentity(res: { locals: Record<string, unknown> }): Identity {
  return res.locals.identity as Identity;
}

function checkoutUrls(kind: 'order' | 'plan', plan?: string) {
  const base = `${env.CLIENT_ORIGIN}/checkout`;
  const query = plan ? `plan=${encodeURIComponent(plan)}&` : '';
  return {
    success_url: `${base}?${query}payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}?${query}payment=cancelled`,
  };
}

async function makeSession(attempt: PaymentCheckout, lines: { name: string; amount: number; quantity: number }[], email: string, plan?: string) {
  let createdSessionId: string | null = null;
  try {
    const session = await stripeClient().checkout.sessions.create({
      mode: 'payment',
      customer_email: email,
      client_reference_id: attempt.id,
      metadata: { checkoutId: attempt.id, kind: attempt.kind },
      line_items: lines.map((line) => ({ price_data: { currency: 'egp', unit_amount: line.amount,
        product_data: { name: line.name } }, quantity: line.quantity })),
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      ...checkoutUrls(attempt.kind, plan),
    }, { idempotencyKey: `medwaste-checkout-${attempt.id}` });
    createdSessionId = session.id;
    if (!session.url) throw new Error('Stripe did not return a Checkout URL.');
    await db().paymentCheckout.update({ where: { id: attempt.id }, data: { stripeSessionId: session.id } });
    return { url: session.url, sessionId: session.id, mode: stripeMode() };
  } catch (error) {
    if (createdSessionId) {
      try {
        await stripeClient().checkout.sessions.expire(createdSessionId);
        await db().paymentCheckout.updateMany({ where: { id: attempt.id, status: 'pending' }, data: { status: 'failed' } });
      } catch { /* Keep the attempt pending if Stripe might still accept payment. */ }
    } else {
      await db().paymentCheckout.updateMany({ where: { id: attempt.id, status: 'pending' }, data: { status: 'failed' } }).catch(() => undefined);
    }
    throw error;
  }
}

async function orderCheckout(input: unknown, identity?: Identity) {
  const parsed = identity ? createOrderInputSchema.parse(input) : createGuestOrderInputSchema.parse(input);
  if (parsed.items.length > 100 || parsed.items.some((item) => item.quantity > 10_000))
    throw new ApiError(422, 'VALIDATION_ERROR', 'The cart contains too many items.');
  const quantities = new Map<string, number>();
  for (const item of parsed.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if ([...quantities.values()].some((quantity) => quantity > 10_000))
    throw new ApiError(422, 'VALIDATION_ERROR', 'The cart contains too many items.');
  const products = await db().product.findMany({ where: { OR: [...quantities.keys()].flatMap((key) => [{ id: key }, { sku: key }]), isActive: true } });
  const seenProducts = new Set<string>();
  const lines = [...quantities].map(([key, quantity]) => {
    const product = products.find((row) => row.id === key || row.sku === key);
    if (!product || product.stock < quantity) throw new ApiError(409, 'VALIDATION_ERROR', 'One or more products are out of stock.');
    if (seenProducts.has(product.id)) throw new ApiError(422, 'VALIDATION_ERROR', 'The cart contains the same product more than once.');
    seenProducts.add(product.id);
    return { name: product.name, amount: stripeAmount(product.pricePiasters), quantity };
  });
  const amountPiasters = lines.reduce((sum, line) => sum + BigInt(line.amount) * BigInt(line.quantity), 0n);
  stripeAmount(amountPiasters);
  const customer = identity ? await db().customer.findUnique({ where: { userId: identity.id } }) : null;
  if (identity && !customer) throw new ApiError(404, 'NOT_FOUND', 'Customer profile was not found.');
  const email = identity?.user.email ?? createGuestOrderInputSchema.parse(input).guestContact.email;
  const attempt = await db().paymentCheckout.create({ data: {
    kind: 'order', customerId: customer?.id, userId: identity?.id,
    payload: parsed as Prisma.InputJsonValue, amountPiasters,
  } });
  return makeSession(attempt, lines, email);
}

async function planCheckout(input: unknown, identity: Identity) {
  const { packageId } = chooseSubscriptionInputSchema.parse(input);
  const customer = await db().customer.findUnique({ where: { userId: identity.id } });
  if (!customer) throw new ApiError(404, 'NOT_FOUND', 'Customer profile was not found.');
  const current = await db().subscription.findUnique({ where: { customerId: customer.id } });
  if (current && ['active', 'pending'].includes(current.status))
    throw new ApiError(409, 'VALIDATION_ERROR', 'This customer already has an active or pending plan.');
  const planCode = ['basic', 'standard', 'premium', 'custom'].includes(packageId)
    ? packageId as 'basic' | 'standard' | 'premium' | 'custom' : undefined;
  const plan = await db().package.findFirst({ where: { OR: [{ id: packageId }, ...(planCode ? [{ code: planCode }] : [])], isActive: true } });
  if (!plan || plan.code === 'custom') throw new ApiError(404, 'NOT_FOUND', 'This plan is not available for online payment.');
  const pending = await db().paymentCheckout.findFirst({ where: { customerId: customer.id, kind: 'plan', status: 'pending' }, orderBy: { createdAt: 'desc' } });
  if (pending && Date.now() - pending.createdAt.getTime() > 60 * 60 * 1000) {
    await db().paymentCheckout.updateMany({ where: { id: pending.id, status: 'pending' }, data: { status: 'failed' } });
    return planCheckout(input, identity);
  }
  if (pending && !pending.stripeSessionId)
    throw new ApiError(409, 'VALIDATION_ERROR', 'Your payment session is being prepared. Please try again shortly.');
  if (pending?.stripeSessionId) {
    const session = await stripeClient().checkout.sessions.retrieve(pending.stripeSessionId);
    if (session.status === 'open' && session.url) {
      if ((pending.payload as { packageId?: string }).packageId !== plan.id)
        throw new ApiError(409, 'VALIDATION_ERROR', 'Finish or cancel your existing plan checkout first.');
      return { url: session.url, sessionId: session.id, mode: stripeMode() };
    }
    await db().paymentCheckout.update({ where: { id: pending.id }, data: { status: 'failed' } });
  }
  const amountPiasters = plan.priceMonthlyPiasters;
  const unitAmount = stripeAmount(amountPiasters);
  const attempt = await db().paymentCheckout.create({ data: {
    kind: 'plan', customerId: customer.id, userId: identity.id,
    payload: { packageId: plan.id }, amountPiasters,
  } });
  return makeSession(attempt, [{ name: `${plan.name} — one month`, amount: unitAmount, quantity: 1 }], identity.user.email, plan.code);
}

async function fulfillPaidSession(session: import('stripe').Stripe.Checkout.Session) {
  if (!session.client_reference_id || session.payment_status !== 'paid') return;
  const attemptId = session.client_reference_id;
  const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  await db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM public."PaymentCheckout" WHERE id = ${attemptId} FOR UPDATE`;
    const row = await tx.paymentCheckout.findUnique({ where: { id: attemptId } });
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Checkout attempt was not found.');
    if (row.status === 'paid' || row.status === 'refunded') return row;
    if (row.status !== 'pending') throw new ApiError(409, 'VALIDATION_ERROR', 'This checkout cannot be fulfilled.');
    if (row.stripeSessionId && row.stripeSessionId !== session.id) throw new ApiError(409, 'VALIDATION_ERROR', 'Checkout session mismatch.');
    if (session.currency !== row.currency || session.amount_total !== Number(row.amountPiasters) ||
      session.metadata?.checkoutId !== row.id || session.metadata?.kind !== row.kind)
      throw new ApiError(409, 'VALIDATION_ERROR', 'Checkout amount or identity mismatch.');
    if (row.kind === 'order') {
      const input = row.customerId ? createOrderInputSchema.parse(row.payload) : createGuestOrderInputSchema.parse(row.payload);
      const user = row.userId ? await tx.user.findUnique({ where: { id: row.userId } }) : null;
      if (row.userId && (!user || user.role !== 'customer')) throw new ApiError(409, 'VALIDATION_ERROR', 'Customer account is unavailable.');
      const guestContact = row.customerId ? undefined : createGuestOrderInputSchema.parse(row.payload).guestContact;
      const owner: OrderOwner = row.customerId && user
        ? { customerId: row.customerId, userId: user.id, name: user.name, actorId: user.id }
        : { customerId: null, userId: null, guestContact,
          name: guestContact?.name ?? 'Guest', actorId: 'guest-checkout' };
      const order = await createOrderInTransaction(tx, input, owner, 'stripe');
      if (BigInt(order.totalPiasters) !== row.amountPiasters)
        throw new ApiError(409, 'VALIDATION_ERROR', 'Product prices changed before payment confirmation.');
      return tx.paymentCheckout.update({ where: { id: row.id }, data: { status: 'paid', orderId: order.id,
        stripeSessionId: session.id, stripePaymentIntentId: paymentIntent } });
    }
    if (!row.customerId || !row.userId) throw new ApiError(409, 'VALIDATION_ERROR', 'Customer account is unavailable.');
    await tx.$queryRaw`SELECT id FROM public."Customer" WHERE id = ${row.customerId} FOR UPDATE`;
    const payload = z.object({ packageId: z.string() }).parse(row.payload);
    const plan = await tx.package.findUnique({ where: { id: payload.packageId } });
    const current = await tx.subscription.findUnique({ where: { customerId: row.customerId } });
    if (!plan || !plan.isActive || plan.priceMonthlyPiasters !== row.amountPiasters || (current && ['active', 'pending'].includes(current.status)))
      throw new ApiError(409, 'VALIDATION_ERROR', 'The plan is no longer available for this payment.');
    await tx.subscription.upsert({ where: { customerId: row.customerId }, create: {
      customerId: row.customerId, packageId: plan.id, status: 'pending', requestedAt: new Date(), checkoutMode: 'stripe',
    }, update: { packageId: plan.id, status: 'pending', requestedAt: new Date(), currentPeriodStart: null,
      currentPeriodEnd: null, cancelReason: null, checkoutMode: 'stripe' } });
    return tx.paymentCheckout.update({ where: { id: row.id }, data: { status: 'paid', stripeSessionId: session.id,
      stripePaymentIntentId: paymentIntent } });
  }, { maxWait: 30_000, timeout: 30_000 });
}

async function refundUnfulfillable(session: import('stripe').Stripe.Checkout.Session) {
  const attemptId = session.client_reference_id;
  const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (!attemptId || !paymentIntent) throw new Error('Paid Checkout session is missing a payment intent.');
  const attempt = await db().paymentCheckout.findUnique({ where: { id: attemptId } });
  if (!attempt || attempt.status === 'paid' || attempt.status === 'refunded') return;
  if (attempt.status !== 'refund_pending') await db().paymentCheckout.update({ where: { id: attemptId }, data: { status: 'refund_pending' } });
  const refund = await stripeClient().refunds.create({ payment_intent: paymentIntent }, { idempotencyKey: `medwaste-refund-${attemptId}` });
  await db().paymentCheckout.update({ where: { id: attemptId }, data: { status: 'refunded', refundId: refund.id,
    stripePaymentIntentId: paymentIntent, stripeSessionId: session.id } });
}

export function createPaymentRouter() {
  const router = Router();
  router.get('/config', (_req, res) => res.json({ data: { mode: stripeMode(), enabled: stripeReady() } }));
  router.get('/sessions/:id', async (req, res) => {
    const id = sessionIdSchema.parse(req.params.id);
    const attempt = await db().paymentCheckout.findUnique({ where: { stripeSessionId: id } });
    if (!attempt) throw new ApiError(404, 'NOT_FOUND', 'Checkout session was not found.');
    const order = attempt.orderId ? await db().order.findUnique({ where: { id: attempt.orderId }, select: { number: true } }) : null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ data: { status: attempt.status, kind: attempt.kind, orderNumber: order?.number ?? null } });
  });
  router.post('/guest/orders', checkoutLimit, validateBody(createGuestOrderInputSchema), async (req, res) =>
    res.status(201).json({ data: await orderCheckout(req.body) }));
  router.post('/me/orders', requireRole('customer'), checkoutLimit, validateBody(createOrderInputSchema), async (req, res) =>
    res.status(201).json({ data: await orderCheckout(req.body, customerIdentity(res)) }));
  router.post('/me/plans', requireRole('customer'), checkoutLimit, validateBody(chooseSubscriptionInputSchema), async (req, res) =>
    res.status(201).json({ data: await planCheckout(req.body, customerIdentity(res)) }));
  return router;
}

export function createStripeWebhookRouter() {
  const router = Router();
  router.post('/', async (req: Request, res) => {
    if (!env.STRIPE_WEBHOOK_SECRET) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Stripe webhook is not configured.');
    const signature = req.get('stripe-signature');
    if (!signature || !Buffer.isBuffer(req.body)) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid Stripe webhook request.');
    let event: import('stripe').Stripe.Event;
    try { event = stripeClient().webhooks.constructEvent(req.body, signature, env.STRIPE_WEBHOOK_SECRET); }
    catch { throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid Stripe webhook signature.'); }
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object as import('stripe').Stripe.Checkout.Session;
      try { await fulfillPaidSession(session); }
      catch (error) {
        if (!(error instanceof ApiError) || error.status >= 500) throw error;
        await refundUnfulfillable(session);
      }
    } else if (event.type === 'checkout.session.async_payment_failed' || event.type === 'checkout.session.expired') {
      const session = event.data.object as import('stripe').Stripe.Checkout.Session;
      if (session.client_reference_id) await db().paymentCheckout.updateMany({ where: {
        id: session.client_reference_id, status: 'pending', stripeSessionId: session.id }, data: { status: 'failed' } });
    }
    res.json({ received: true });
  });
  return router;
}
