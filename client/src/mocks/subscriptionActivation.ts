import { subscriptionSchema, type Subscription } from '@medwaste/shared';
import { mockDb } from './db';

export type SubscriptionActivationSource = 'admin' | 'payment';

/** The single mock activation point. Payment activation is reserved for a later integration phase. */
export function activateSubscription(
  subscriptionId: string,
  source: SubscriptionActivationSource,
  period: { currentPeriodStart?: string | null; currentPeriodEnd: string },
): Subscription | null {
  if (source !== 'admin') {
    throw new Error('Payment-based subscription activation is not implemented.');
  }

  const index = mockDb.subscriptions.findIndex(({ id }) => id === subscriptionId);
  const current = mockDb.subscriptions[index];
  if (!current || index < 0) return null;

  const now = new Date().toISOString();
  const updated = subscriptionSchema.parse({
    ...current,
    status: 'active',
    currentPeriodStart: period.currentPeriodStart ?? current.currentPeriodStart ?? now,
    currentPeriodEnd: period.currentPeriodEnd,
    updatedAt: now,
  });
  mockDb.subscriptions[index] = updated;
  return updated;
}
