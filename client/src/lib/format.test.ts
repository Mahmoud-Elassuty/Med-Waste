import { describe, expect, it } from 'vitest';
import { formatMoney, pluralize } from './format';

describe('format helpers', () => {
  it('formats amounts as Egyptian pounds', () => {
    expect(formatMoney(1450, 'en')).toContain('EGP');
    expect(formatMoney(1450, 'en')).toContain('1,450.00');
  });

  it('uses singular and plural pickup labels', () => {
    expect(pluralize(1, 'pickup')).toBe('1 pickup');
    expect(pluralize(2, 'pickup')).toBe('2 pickups');
  });
});
