import { canRequestPickup, type Customer, type Manifest, type PackageDTO, type Pickup, type Subscription } from '@medwaste/shared';
import { calculateEstimatedMonthlyCost } from '../pricing';

export type UsageLevel = 'normal' | 'high' | 'over';
export type ActivationStepState = 'done' | 'next' | 'locked';

export interface ActivationStep {
  id: 'profile' | 'plan' | 'pickup';
  state: ActivationStepState;
}

function collectionTime(pickup: Pick<Pickup, 'scheduledDate' | 'statusHistory'>): number {
  const collected = pickup.statusHistory.find(({ to }) => to === 'collected');
  return collected ? Date.parse(collected.timestamp) : Date.parse(`${pickup.scheduledDate}T00:00:00.000Z`);
}

/** Sum actual kilograms from collected/completed pickups whose collection falls in the plan period. */
export function usageForPeriod(
  pickups: readonly Pick<Pickup, 'status' | 'items' | 'scheduledDate' | 'statusHistory'>[],
  subscription: Pick<Subscription, 'currentPeriodStart' | 'currentPeriodEnd'> | null | undefined,
): number {
  if (!subscription?.currentPeriodStart || !subscription.currentPeriodEnd) return 0;
  const start = Date.parse(subscription.currentPeriodStart);
  const end = Date.parse(subscription.currentPeriodEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;

  return pickups.reduce((total, pickup) => {
    if (pickup.status !== 'collected' && pickup.status !== 'completed') return total;
    const collectedAt = collectionTime(pickup);
    if (collectedAt < start || collectedAt >= end) return total;
    return total + pickup.items.reduce((weight, item) => weight + (item.actualKg ?? 0), 0);
  }, 0);
}

export function usageLevel(usedKg: number, includedKg: number): UsageLevel {
  if (includedKg <= 0) return usedKg > 0 ? 'over' : 'normal';
  const percent = (usedKg / includedKg) * 100;
  if (percent > 100) return 'over';
  if (percent >= 80) return 'high';
  return 'normal';
}

/** Uses the existing package pricing calculation so the dashboard follows the catalog's rate. */
export function estimatedOverage(usedKg: number, plan: Pick<PackageDTO, 'includedKgPerMonth' | 'overagePricePerKg'>): number {
  return calculateEstimatedMonthlyCost(0, usedKg, plan.includedKgPerMonth, plan.overagePricePerKg);
}

function utcDateOnly(value: Date): string {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())).toISOString().slice(0, 10);
}

/** Return the nearest future request or scheduled pickup, including a rescheduled collection. */
export function nextPickup(pickups: readonly Pickup[], now = new Date()): Pickup | undefined {
  const today = utcDateOnly(now);
  return pickups
    .filter((pickup) => (pickup.status === 'requested' || pickup.status === 'scheduled' || pickup.status === 'rescheduled') && pickup.scheduledDate >= today)
    .slice()
    .sort((left, right) => left.scheduledDate.localeCompare(right.scheduledDate) || left.createdAt.localeCompare(right.createdAt))[0];
}

export function latestManifest(manifests: readonly Manifest[]): Manifest | undefined {
  return manifests.slice().sort((left, right) => right.collectedAt.localeCompare(left.collectedAt))[0];
}

/** Compute onboarding milestones from the saved profile, subscription request, and pickup history. */
export function activationSteps(
  profile: Pick<Customer, 'facilityName' | 'address' | 'city'> | null | undefined,
  subscription: Subscription | null | undefined,
  pickups: readonly Pickup[],
): ActivationStep[] {
  const profileComplete = Boolean(profile?.facilityName.trim() && profile.address?.trim() && profile.city?.trim());
  const hasPickup = pickups.length > 0;
  const profileState: ActivationStepState = profileComplete ? 'done' : 'next';
  const planState: ActivationStepState = !profileComplete ? 'locked' : subscription ? 'done' : 'next';
  const pickupState: ActivationStepState = hasPickup
    ? 'done'
    : profileComplete && subscription && canRequestPickup(subscription) ? 'next' : 'locked';
  return [
    { id: 'profile', state: profileState },
    { id: 'plan', state: planState },
    { id: 'pickup', state: pickupState },
  ];
}

export { canRequestPickup };
