import type { CreateGuestOrderInput, CreateOrderInput } from '@medwaste/shared';
import { api } from './api';

export type PaymentConfig = { enabled: boolean; mode: 'test' | 'live' | 'unconfigured' };
export type PaymentSessionStatus = { status: 'pending' | 'paid' | 'failed' | 'refund_pending' | 'refunded'; kind: 'order' | 'plan'; orderNumber: string | null };
type CheckoutSession = { url: string; sessionId: string; mode: 'test' | 'live' };

export function getPaymentConfig() { return api<PaymentConfig>('/payments/config'); }
export function getPaymentSessionStatus(id: string) { return api<PaymentSessionStatus>(`/payments/sessions/${encodeURIComponent(id)}`); }
export function createStripeOrder(input: CreateOrderInput, customer: true): Promise<CheckoutSession>;
export function createStripeOrder(input: CreateGuestOrderInput, customer: false): Promise<CheckoutSession>;
export function createStripeOrder(input: CreateOrderInput | CreateGuestOrderInput, customer: boolean) {
  return api<CheckoutSession>(`/payments/${customer ? 'me' : 'guest'}/orders`, { method: 'POST', body: JSON.stringify(input) });
}
export function createStripePlan(packageId: string) {
  return api<CheckoutSession>('/payments/me/plans', { method: 'POST', body: JSON.stringify({ packageId }) });
}

export function redirectToStripe(url: string): void {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'checkout.stripe.com') throw new Error('Invalid Stripe Checkout URL.');
  window.location.assign(parsed.toString());
}
