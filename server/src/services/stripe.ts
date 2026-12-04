import Stripe from 'stripe';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errors.js';

let client: Stripe | null = null;

export function stripeMode(): 'test' | 'live' | 'unconfigured' {
  if (env.STRIPE_SECRET_KEY.startsWith('sk_test_')) return 'test';
  if (env.STRIPE_SECRET_KEY.startsWith('sk_live_')) return 'live';
  return 'unconfigured';
}

export function stripeReady(): boolean {
  return stripeMode() !== 'unconfigured' && env.STRIPE_WEBHOOK_SECRET.startsWith('whsec_');
}

export function stripeClient(): Stripe {
  if (!stripeReady())
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Stripe Checkout is not configured.');
  client ??= new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2, timeout: 20_000 });
  return client;
}

export function stripeAmount(piasters: bigint): number {
  if (piasters <= 0n || piasters > 99_999_999n)
    throw new ApiError(422, 'VALIDATION_ERROR', 'This amount cannot be charged by card.');
  return Number(piasters);
}
