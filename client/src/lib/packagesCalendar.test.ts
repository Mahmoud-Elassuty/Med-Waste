import { describe, expect, it } from 'vitest';
import { buildMonthGrid, countMonthlyPickups, formatMonthTitle, getPackagePickupWeekdays } from './packagesCalendar';

describe('packages calendar', () => {
  it('starts on Saturday when the first of the month falls on Saturday', () => {
    const grid = buildMonthGrid(new Date(2026, 7, 1), []);
    expect(grid[0]).toHaveLength(7);
    expect(grid[0]?.[0]).toEqual({ date: 1, weekday: 6, pickup: false });
  });

  it('pads through six rows when the first falls on Friday', () => {
    const grid = buildMonthGrid(new Date(2026, 4, 1), []);
    expect(grid).toHaveLength(6);
    expect(grid[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(grid[0]?.[6]).toEqual({ date: 1, weekday: 5, pickup: false });
  });

  it('counts the selected pickup weekdays for the injected month', () => {
    const february2026 = new Date(2026, 1, 15);
    expect(countMonthlyPickups(february2026, [1])).toBe(4);
    expect(countMonthlyPickups(february2026, [1, 4])).toBe(8);
    expect(countMonthlyPickups(february2026, [2, 4, 6])).toBe(12);
    expect(formatMonthTitle(february2026)).toBe('February 2026');
  });

  it('generates a Saturday-first illustrative schedule when API data omits weekdays', () => {
    const basePlan = {
      code: 'basic' as const, name: 'Demo', includedKgPerMonth: 10, priceMonthly: 100,
      overagePricePerKg: 1, extraPickupPrice: 1, features: [], isPopular: false, sortOrder: 0,
    };
    expect(getPackagePickupWeekdays({ ...basePlan, pickupsPerWeek: 1 })).toEqual([6]);
    expect(getPackagePickupWeekdays({ ...basePlan, pickupsPerWeek: 2 })).toEqual([6, 2]);
    expect(getPackagePickupWeekdays({ ...basePlan, pickupsPerWeek: 3 })).toEqual([6, 1, 3]);
  });
});
