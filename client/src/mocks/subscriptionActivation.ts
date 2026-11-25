import {
  subscriptionSchema,
  type AdminSubscriptionActivateInput,
  type AdminSubscriptionExtendInput,
  type Subscription,
} from '@medwaste/shared';
import { mockDb } from './db';
import { todayInCairo } from '../lib/date';
import { addCalendarMonths } from '../lib/calendar';

export type SubscriptionActivationSource = 'admin' | 'payment';
export type SubscriptionMutationError = 'NOT_FOUND' | 'INVALID_TRANSITION';
export type SubscriptionMutationResult =
  | { subscription: Subscription; error?: never }
  | { subscription?: never; error: SubscriptionMutationError };

function requireAdmin(source: SubscriptionActivationSource): void {
  if (source !== 'admin') throw new Error('Payment-based subscription changes are reserved for a later phase.');
}

function startOfDate(date: string): string {
  return `${date}T00:00:00.000Z`;
}

function dateOf(value: string | null): string | null {
  return value ? todayInCairo(new Date(value)) : null;
}

function findSubscription(subscriptionId: string): { index: number; subscription: Subscription } | null {
  const index = mockDb.subscriptions.findIndex(({ id }) => id === subscriptionId);
  const subscription = mockDb.subscriptions[index];
  return index < 0 || !subscription ? null : { index, subscription };
}

function save(index: number, value: Subscription): SubscriptionMutationResult {
  const updated = subscriptionSchema.parse({ ...value, updatedAt: new Date().toISOString() });
  mockDb.subscriptions[index] = updated;
  return { subscription: updated };
}

/** Admin-only activation for pending, expired, or cancelled records. */
export function activateSubscription(
  subscriptionId: string,
  source: SubscriptionActivationSource,
  input: AdminSubscriptionActivateInput,
): SubscriptionMutationResult {
  requireAdmin(source);
  const current = findSubscription(subscriptionId);
  if (!current) return { error: 'NOT_FOUND' };
  if (!['pending', 'expired', 'cancelled'].includes(current.subscription.status)) return { error: 'INVALID_TRANSITION' };
  if (!mockDb.packages.some(({ code, isActive }) => code === input.packageId && isActive)) return { error: 'NOT_FOUND' };
  if (input.endDate <= input.startDate) return { error: 'INVALID_TRANSITION' };
  return save(current.index, {
    ...current.subscription,
    packageId: input.packageId,
    status: 'active',
    currentPeriodStart: startOfDate(input.startDate),
    currentPeriodEnd: startOfDate(input.endDate),
    cancelReason: null,
  });
}

/** Assigns and activates a plan for a customer who has no subscription record. */
export function assignSubscription(
  customerId: string,
  source: SubscriptionActivationSource,
  input: AdminSubscriptionActivateInput,
): SubscriptionMutationResult {
  requireAdmin(source);
  if (!mockDb.customers.some(({ id }) => id === customerId)) return { error: 'NOT_FOUND' };
  if (mockDb.subscriptions.some(({ customerId: owner }) => owner === customerId)) return { error: 'INVALID_TRANSITION' };
  if (!mockDb.packages.some(({ code, isActive }) => code === input.packageId && isActive)) return { error: 'NOT_FOUND' };
  if (input.endDate <= input.startDate) return { error: 'INVALID_TRANSITION' };
  const now = new Date().toISOString();
  const subscription = subscriptionSchema.parse({
    id: `subscription-${crypto.randomUUID()}`,
    customerId,
    packageId: input.packageId,
    status: 'active',
    currentPeriodStart: startOfDate(input.startDate),
    currentPeriodEnd: startOfDate(input.endDate),
    requestedAt: null,
    cancelReason: null,
    createdAt: now,
    updatedAt: now,
  });
  mockDb.subscriptions.push(subscription);
  return { subscription };
}

/** Extends the last period for active or expired customers; it never reactivates them. */
export function extendSubscription(
  subscriptionId: string,
  source: SubscriptionActivationSource,
  input: AdminSubscriptionExtendInput,
): SubscriptionMutationResult {
  requireAdmin(source);
  const current = findSubscription(subscriptionId);
  if (!current) return { error: 'NOT_FOUND' };
  const subscription = current.subscription;
  if ((subscription.status !== 'active' && subscription.status !== 'expired') || !subscription.currentPeriodStart || !subscription.currentPeriodEnd) return { error: 'INVALID_TRANSITION' };
  const currentEnd = dateOf(subscription.currentPeriodEnd);
  const startDate = dateOf(subscription.currentPeriodStart);
  if (!currentEnd || !startDate) return { error: 'INVALID_TRANSITION' };
  const endDate = 'months' in input ? addCalendarMonths(currentEnd, input.months) : input.endDate;
  if (endDate <= currentEnd || endDate <= startDate) return { error: 'INVALID_TRANSITION' };
  return save(current.index, { ...subscription, currentPeriodEnd: startOfDate(endDate) });
}

/** Changes the catalog plan without changing the customer's status or period dates. */
export function changeSubscriptionPackage(
  subscriptionId: string,
  source: SubscriptionActivationSource,
  packageId: string,
): SubscriptionMutationResult {
  requireAdmin(source);
  const current = findSubscription(subscriptionId);
  if (!current) return { error: 'NOT_FOUND' };
  if (!mockDb.packages.some(({ code, isActive }) => code === packageId && isActive)) return { error: 'NOT_FOUND' };
  return save(current.index, { ...current.subscription, packageId, cancelReason: current.subscription.status === 'cancelled' ? current.subscription.cancelReason : null });
}

/** Cancels pending or active subscriptions; scheduled pickups are intentionally left untouched. */
export function cancelSubscription(
  subscriptionId: string,
  source: SubscriptionActivationSource,
  reason?: string,
): SubscriptionMutationResult {
  requireAdmin(source);
  const current = findSubscription(subscriptionId);
  if (!current) return { error: 'NOT_FOUND' };
  if (current.subscription.status !== 'pending' && current.subscription.status !== 'active') return { error: 'INVALID_TRANSITION' };
  return save(current.index, { ...current.subscription, status: 'cancelled', cancelReason: reason?.trim() || null });
}

/** Manually expires an active subscription. */
export function expireSubscription(subscriptionId: string, source: SubscriptionActivationSource): SubscriptionMutationResult {
  requireAdmin(source);
  const current = findSubscription(subscriptionId);
  if (!current) return { error: 'NOT_FOUND' };
  if (current.subscription.status !== 'active') return { error: 'INVALID_TRANSITION' };
  const today = todayInCairo();
  const startDate = dateOf(current.subscription.currentPeriodStart);
  if (startDate && today <= startDate) return { error: 'INVALID_TRANSITION' };
  return save(current.index, { ...current.subscription, status: 'expired', currentPeriodEnd: startOfDate(today) });
}
