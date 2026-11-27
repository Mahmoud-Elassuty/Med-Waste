import { describe, expect, it } from 'vitest';
import { todayInCairo } from '@medwaste/shared';
import { cairoMonthRange, cairoWeekRange, weekdayIndex } from './admin/pickups';
import { addCalendarDays, addCalendarMonths } from './calendar';

describe('date boundary matrix', () => {
  it.skipIf(!process.env.TEST_NOW)('keeps Cairo dates, week ranges, weekdays, and leap-day arithmetic stable across host timezones', () => {
    const now = new Date();
    const localDate = [now.getFullYear(), now.getMonth() + 1, now.getDate()];

    if (process.env.TEST_NOW === '2026-12-31T22:30:00.000Z') {
      expect(process.env.TZ).toBe('UTC');
      expect(localDate).toEqual([2026, 12, 31]);
      expect(todayInCairo(now)).toBe('2027-01-01');
      expect(cairoMonthRange(now)).toEqual({ start: '2027-01-01', endExclusive: '2027-02-01' });
    } else if (process.env.TEST_NOW === '2027-01-01T00:30:00.000Z') {
      expect(process.env.TZ).toBe('America/Los_Angeles');
      expect(localDate).toEqual([2026, 12, 31]);
      expect(todayInCairo(now)).toBe('2027-01-01');
    } else if (process.env.TEST_NOW === '2026-11-28T09:00:00.000Z') {
      expect(process.env.TZ).toBe('Africa/Cairo');
      expect(todayInCairo(now)).toBe('2026-11-28');
      expect(weekdayIndex('2026-11-28')).toBe(6);
      expect(cairoWeekRange(now)).toEqual({ start: '2026-11-28', endExclusive: '2026-12-05' });
    } else if (process.env.TEST_NOW === '2026-11-27T18:00:00.000Z') {
      expect(process.env.TZ).toBe('Africa/Cairo');
      expect(todayInCairo(now)).toBe('2026-11-27');
      expect(weekdayIndex('2026-11-27')).toBe(5);
      expect(cairoWeekRange(now)).toEqual({ start: '2026-11-21', endExclusive: '2026-11-28' });
    } else if (process.env.TEST_NOW === '2028-02-29T09:00:00.000Z') {
      expect(process.env.TZ).toBe('Africa/Cairo');
      expect(todayInCairo(now)).toBe('2028-02-29');
      expect(cairoMonthRange(now)).toEqual({ start: '2028-02-01', endExclusive: '2028-03-01' });
      expect(addCalendarDays('2028-02-29', 1)).toBe('2028-03-01');
      expect(addCalendarMonths('2028-01-31', 1)).toBe('2028-02-29');
    } else {
      throw new Error(`Unexpected TEST_NOW in date matrix: ${process.env.TEST_NOW ?? '(unset)'}`);
    }
  });
});
