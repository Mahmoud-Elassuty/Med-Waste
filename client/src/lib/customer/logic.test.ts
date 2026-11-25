import { describe, expect, it } from 'vitest';
import type { Customer, Manifest, PackageDTO, Pickup, Subscription } from '@medwaste/shared';
import { activationSteps, estimatedOverage, latestManifest, nextPickup, usageForPeriod, usageLevel } from './logic';

function makePickup(overrides: Partial<Pickup> = {}): Pickup {
  return {
    id: 'pickup-1', number: 'PU-2026-0001', customerId: 'customer-1', packageId: 'standard', subscriptionId: 'sub-1',
    status: 'completed', scheduledDate: '2026-11-02',
    items: [{ id: 'item-1', wasteType: 'infectious', estimatedKg: 4, actualKg: 3.5 }],
    note: null,
    statusHistory: [{ id: 'history-1', pickupId: 'pickup-1', from: 'scheduled', to: 'collected', actor: { id: 'admin-1', role: 'admin' }, actorName: 'Admin', actorRole: 'admin', reason: null, note: null, timestamp: '2026-11-02T10:00:00.000Z' }],
    createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z',
    ...overrides,
  };
}

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1', customerId: 'customer-1', packageId: 'standard', status: 'active',
    currentPeriodStart: '2026-11-01T00:00:00.000Z', currentPeriodEnd: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeManifest(overrides: Partial<Manifest> = {}): Manifest {
  return {
    id: 'manifest-1', manifestNumber: 'MW-2026-000001', verifyCode: 'verify-code-00000001', pickupId: 'pickup-1', customerId: 'customer-1',
    items: [{ id: 'manifest-item-1', wasteType: 'infectious', actualKg: 3.5 }], totalKg: 3.5,
    collectedAt: '2026-11-02T10:00:00.000Z', createdAt: '2026-11-02T10:00:00.000Z',
    ...overrides,
  };
}

const completeProfile: Customer = {
  id: 'customer-1', userId: 'user-1', facilityName: 'Nile Family Clinic', contactName: 'Mariam',
  email: 'mariam@example.test', phone: '+201000000000', address: '12 Tahrir Street', city: 'Cairo',
  createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
};

describe('customer dashboard helpers', () => {
  it('counts actual collected/completed kilograms inside the subscription period boundaries', () => {
    const atStart = makePickup({
      id: 'at-start', statusHistory: [{ id: 'h-start', pickupId: 'at-start', from: 'scheduled', to: 'collected', actor: { id: 'admin-1', role: 'admin' }, actorName: 'Admin', actorRole: 'admin', reason: null, note: null, timestamp: '2026-11-01T00:00:00.000Z' }],
      items: [{ id: 'i-start', wasteType: 'sharps', estimatedKg: 2, actualKg: 2 }],
    });
    const atEnd = makePickup({
      id: 'at-end', statusHistory: [{ id: 'h-end', pickupId: 'at-end', from: 'scheduled', to: 'collected', actor: { id: 'admin-1', role: 'admin' }, actorName: 'Admin', actorRole: 'admin', reason: null, note: null, timestamp: '2026-12-01T00:00:00.000Z' }],
      items: [{ id: 'i-end', wasteType: 'general', estimatedKg: 10, actualKg: 10 }],
    });
    const notCollected = makePickup({ status: 'scheduled' });
    expect(usageForPeriod([makePickup(), atStart, atEnd, notCollected], makeSubscription())).toBe(5.5);
    expect(usageForPeriod([makePickup()], null)).toBe(0);
  });

  it('classifies usage at the 80% and 100% thresholds', () => {
    expect(usageLevel(79.9, 100)).toBe('normal');
    expect(usageLevel(80, 100)).toBe('high');
    expect(usageLevel(100, 100)).toBe('high');
    expect(usageLevel(100.01, 100)).toBe('over');
    expect(usageLevel(1, 0)).toBe('over');
    expect(usageLevel(0, 0)).toBe('normal');
  });

  it('estimates overage with the price from the selected package', () => {
    const plan: PackageDTO = {
      code: 'standard', name: 'Standard', pickupsPerWeek: 2, includedKgPerMonth: 100,
      priceMonthly: 2800, overagePricePerKg: 27, extraPickupPrice: 350, features: [], isPopular: true, sortOrder: 1,
      pickupWeekdays: [1, 4],
    };
    expect(estimatedOverage(112, plan)).toBe(324);
    expect(estimatedOverage(80, plan)).toBe(0);
  });

  it('selects the nearest future requested, scheduled, or rescheduled pickup', () => {
    const now = new Date('2026-11-24T12:00:00.000Z');
    const scheduled = makePickup({ id: 'scheduled', status: 'scheduled', scheduledDate: '2026-12-03' });
    const requested = makePickup({ id: 'requested', status: 'requested', scheduledDate: '2026-12-01' });
    const rescheduled = makePickup({ id: 'rescheduled', status: 'rescheduled', scheduledDate: '2026-11-30' });
    const collected = makePickup({ id: 'collected', status: 'collected', scheduledDate: '2026-11-24' });
    const past = makePickup({ id: 'past', status: 'scheduled', scheduledDate: '2026-11-23' });
    expect(nextPickup([scheduled, requested, rescheduled, collected, past], now)?.id).toBe('rescheduled');
    expect(nextPickup([scheduled, requested, collected, past], new Date('2026-12-02T12:00:00.000Z'))?.id).toBe('scheduled');
  });

  it('selects the manifest with the latest collection time', () => {
    expect(latestManifest([makeManifest(), makeManifest({ id: 'newest', collectedAt: '2026-11-20T00:00:00.000Z' })])?.id).toBe('newest');
    expect(latestManifest([])).toBeUndefined();
  });

  it('computes activation steps from profile, subscription and pickup history', () => {
    expect(activationSteps(completeProfile, null, [])).toEqual([
      { id: 'profile', state: 'done' }, { id: 'plan', state: 'next' }, { id: 'pickup', state: 'locked' },
    ]);
    expect(activationSteps(completeProfile, makeSubscription({ status: 'pending', currentPeriodStart: null, currentPeriodEnd: null }), [])).toEqual([
      { id: 'profile', state: 'done' }, { id: 'plan', state: 'done' }, { id: 'pickup', state: 'locked' },
    ]);
    expect(activationSteps(completeProfile, makeSubscription(), [])).toEqual([
      { id: 'profile', state: 'done' }, { id: 'plan', state: 'done' }, { id: 'pickup', state: 'next' },
    ]);
    expect(activationSteps(completeProfile, makeSubscription(), [makePickup()])[2]).toEqual({ id: 'pickup', state: 'done' });
    expect(activationSteps({ ...completeProfile, city: null }, null, [])[0]).toEqual({ id: 'profile', state: 'next' });
  });
});
