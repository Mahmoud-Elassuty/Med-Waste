import { describe, expect, it } from 'vitest';
import {
  packageDTOArraySchema,
  productPublicDTOArraySchema,
  wasteTypeDTOArraySchema,
} from '@medwaste/shared';
import { packages } from './packages';
import { products } from './products';
import { wasteTypes } from './wasteTypes';

describe('validated local content', () => {
  it('accepts the package, product, and waste type data modules', () => {
    expect(packageDTOArraySchema.safeParse(packages).success).toBe(true);
    expect(productPublicDTOArraySchema.safeParse(products).success).toBe(true);
    expect(wasteTypeDTOArraySchema.safeParse(wasteTypes).success).toBe(true);
  });

  it('gives every demo product a positive price and stock quantity', () => {
    expect(products.every((product) => product.price > 0 && product.stock > 0)).toBe(true);
  });

  it('rejects invalid package prices, product stock, and waste risk values', () => {
    expect(packageDTOArraySchema.safeParse([{ ...packages[0], priceMonthly: '1450' }]).success).toBe(false);
    expect(productPublicDTOArraySchema.safeParse([{ ...products[0], stock: -1 }]).success).toBe(false);
    expect(wasteTypeDTOArraySchema.safeParse([{ ...wasteTypes[0], risk: 'critical' }]).success).toBe(false);
  });
});
