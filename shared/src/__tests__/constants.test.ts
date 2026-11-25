import { describe, expect, it } from 'vitest';
import * as constants from '../constants/index.js';
import { WEEK_START, weekdayLabels } from '../constants/index.js';

describe('shared constants', () => {
  it('exports non-empty lists without duplicates', () => {
    let listCount = 0;
    for (const [name, value] of Object.entries(constants)) {
      if (!Array.isArray(value)) continue;
      listCount += 1;
      expect(value, `${name} should not be empty`).not.toHaveLength(0);
      expect(new Set(value).size, `${name} should not contain duplicates`).toBe(value.length);
    }
    expect(listCount).toBeGreaterThan(0);
  });

  it('starts the seven single-letter weekday labels on Saturday', () => {
    expect(WEEK_START).toBe(6);
    expect(weekdayLabels()).toEqual(['S', 'S', 'M', 'T', 'W', 'T', 'F']);
  });

  it('keeps the pickup status contract to the seven agreed lifecycle states', () => {
    expect(constants.PICKUP_STATUSES).toEqual(['requested', 'scheduled', 'collected', 'completed', 'cancelled', 'missed', 'rescheduled']);
  });
});
