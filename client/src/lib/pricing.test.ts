import { describe, expect, it } from 'vitest';
import { calculateEstimatedMonthlyCost } from './pricing';

describe('calculateEstimatedMonthlyCost', () => {
  it('keeps the plan price when expected waste is below the included amount', () => {
    expect(calculateEstimatedMonthlyCost(2800, 80, 100, 25)).toBe(2800);
  });

  it('adds per-kilogram overage above the included amount', () => {
    expect(calculateEstimatedMonthlyCost(2800, 120, 100, 25)).toBe(3300);
  });

  it('has no overage at the exact included boundary', () => {
    expect(calculateEstimatedMonthlyCost(2800, 100, 100, 25)).toBe(2800);
  });

  it('returns the plan price at zero kilograms', () => {
    expect(calculateEstimatedMonthlyCost(1450, 0, 40, 25)).toBe(1450);
  });
});
