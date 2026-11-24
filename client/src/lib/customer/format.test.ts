import { describe, expect, it } from 'vitest';
import { formatCustomerDate, formatKg } from './format';

describe('customer dashboard formatters', () => {
  it('formats dates without commas in en-GB order', () => {
    expect(formatCustomerDate('2026-11-21T15:00:00.000Z')).toBe('21 Nov 2026');
  });

  it('formats kilograms with at most one decimal place', () => {
    expect(formatKg(14.5)).toBe('14.5 kg');
    expect(formatKg(14)).toBe('14 kg');
  });
});
