import { describe, expect, it } from 'vitest';
import { orderSchema, pickupSchema } from '../schemas/index.js';

describe('customer display number contracts', () => {
  it('requires pickup display numbers in PU-YYYY-NNNN form', () => {
    expect(pickupSchema.shape.number.parse('PU-2026-0042')).toBe('PU-2026-0042');
    expect(pickupSchema.shape.number.safeParse('PK-2026-0042').success).toBe(false);
    expect(pickupSchema.shape.number.safeParse('PU-2026-000042').success).toBe(false);
  });

  it('requires order display numbers in ORD-YYYY-NNNN form', () => {
    expect(orderSchema.shape.number.parse('ORD-2026-0118')).toBe('ORD-2026-0118');
    expect(orderSchema.shape.number.safeParse('OR-2026-000118').success).toBe(false);
    expect(orderSchema.shape.number.safeParse('ORD-2026-000118').success).toBe(false);
  });
});
