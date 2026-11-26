import { describe, expect, it } from 'vitest';
import { adminPackagePatchInputSchema, adminSettingsInputSchema, applyAdminPackagePatch, visiblePackages, type Package } from '../index.js';

const plans: Package[] = ['basic', 'standard', 'premium'].map((code, index) => ({
  id: code, code: code as Package['code'], name: code, pickupsPerWeek: index + 1, includedKgPerMonth: 40,
  priceMonthlyPiasters: 10000, overagePricePerKgPiasters: 2500, extraPickupPricePiasters: 0, features: [],
  isPopular: index === 1, isActive: index !== 2, sortOrder: index, audience: 'Facilities', pickupWeekdays: [6, 0, 1].slice(0, index + 1),
}));

describe('admin package and settings rules', () => {
  it('validates bounds and requires pickup-day count to match pickups per week', () => {
    expect(adminPackagePatchInputSchema.safeParse({ priceMonthlyPiasters: 0 }).success).toBe(false);
    expect(adminPackagePatchInputSchema.safeParse({ includedKgPerMonth: 100001 }).success).toBe(false);
    expect(adminPackagePatchInputSchema.safeParse({ pickupsPerWeek: 2, pickupWeekdays: [6, 0, 1] }).success).toBe(false);
    expect(adminSettingsInputSchema.safeParse({ lowStockThreshold: 1001, renewalWindowDays: 7 }).success).toBe(false);
    expect(adminSettingsInputSchema.safeParse({ lowStockThreshold: 0, renewalWindowDays: 60 }).success).toBe(true);
  });

  it('keeps one popular plan and hides inactive plans from public results', () => {
    const updated = applyAdminPackagePatch(plans, 'basic', { isPopular: true });
    expect(updated.filter(({ isPopular }) => isPopular)).toHaveLength(1);
    expect(updated.find(({ id }) => id === 'basic')?.isPopular).toBe(true);
    expect(visiblePackages(updated).every(({ isActive }) => isActive)).toBe(true);
  });
});
