import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  WASTE_TYPES,
  packageDTOArraySchema,
  productPublicDTOArraySchema,
  wasteTypeDTOArraySchema,
} from '@medwaste/shared';
import { packages } from './packages';
import { getProductsForWasteType, products } from './products';
import { wasteTypes } from './wasteTypes';

describe('validated local content', () => {
  it('accepts the package, product, and waste type data modules', () => {
    expect(packageDTOArraySchema.safeParse(packages).success).toBe(true);
    expect(productPublicDTOArraySchema.safeParse(products).success).toBe(true);
    expect(wasteTypeDTOArraySchema.safeParse(wasteTypes).success).toBe(true);
  });

  it('gives every demo product a positive illustrative price and stock quantity', () => {
    expect(products.every((product) => product.price > 0 && product.stock > 0)).toBe(true);
  });

  it('provides complete, non-placeholder guidance for all six waste streams', () => {
    expect(wasteTypes.map(({ key }) => key)).toEqual(WASTE_TYPES);
    for (const wasteType of wasteTypes) {
      expect(wasteType.description.trim()).not.toBe('');
      expect(wasteType.goesHere).toHaveLength(4);
      expect(wasteType.goesHere?.every((item) => item.trim().length > 0)).toBe(true);
      expect(wasteType.neverHere).toHaveLength(3);
      expect(wasteType.neverHere?.every((item) => item.trim().length > 0)).toBe(true);
      const handlingSteps = wasteType.handling.split(/\r?\n/).filter((step) => step.trim().length > 0);
      expect(handlingSteps.length).toBeGreaterThanOrEqual(4);
      expect(handlingSteps.length).toBeLessThanOrEqual(6);
      expect(wasteType.note?.trim()).not.toBe('');
      expect(wasteType.containerLabel.trim()).not.toBe('');
      expect(wasteType.color).toBe('pending-content-review');
      expect(wasteType.containerColor).toBe('pending-content-review');
    }
  });

  it('maps only relevant products to each waste stream and gives each stream a supply', () => {
    const expected: Record<(typeof WASTE_TYPES)[number], string[]> = {
      infectious: ['MW-DEMO-BAG-001', 'MW-PPE-100', 'MW-YBG-50', 'MW-DEMO-LABEL-001'],
      sharps: ['MW-DEMO-SHARP-001', 'MW-SHP-02', 'MW-DEMO-LABEL-001'],
      pathological: ['MW-DEMO-PATH-001', 'MW-DEMO-LABEL-001'],
      pharmaceutical: ['MW-DEMO-PHARMA-001', 'MW-DEMO-LABEL-001'],
      chemical: ['MW-DEMO-CHEM-001', 'MW-SPL-01', 'MW-DEMO-LABEL-001'],
      general: ['MW-DEMO-GEN-001', 'MW-CLN-05', 'MW-DEMO-LABEL-001'],
    };

    for (const wasteType of wasteTypes) {
      const related = getProductsForWasteType(products, wasteType.key);
      expect(related.map(({ sku }) => sku)).toEqual(expected[wasteType.key]);
      expect(related.length).toBeGreaterThan(0);
      expect(wasteType.suggestedProducts).toEqual(expected[wasteType.key]);
    }

    for (const product of products) {
      expect(product.wasteTypes.length).toBeGreaterThan(0);
      expect(product.wasteTypes.every((key) => WASTE_TYPES.includes(key))).toBe(true);
    }

    expect(products.find(({ sku }) => sku === 'MW-DEMO-BAG-001')?.wasteTypes).toEqual(['infectious']);
    expect(products.find(({ sku }) => sku === 'MW-DEMO-LABEL-001')?.wasteTypes).toEqual([...WASTE_TYPES]);
  });

  it('uses the supplied product photos and verifies each local asset exists without fetching', () => {
    const publicDirectory = join(process.cwd(), 'client', 'public');
    const fileToSku = new Map([
      ['/products/unnamed (1).jpg', 'MW-DEMO-BAG-001'],
      ['/products/unnamed (2).jpg', 'MW-DEMO-SHARP-001'],
      ['/products/unnamed (4).jpg', 'MW-DEMO-LABEL-001'],
      ['/products/unnamed (5).jpg', 'MW-DEMO-PHARMA-001'],
      ['/products/unnamed (6).jpg', 'MW-DEMO-PATH-001'],
      ['/products/unnamed (7).jpg', 'MW-DEMO-CHEM-001'],
      ['/products/unnamed (11).jpg', 'MW-DEMO-GEN-001'],
      ['/products/sharps-box-2l.jpg', 'MW-SHP-02'],
      ['/products/nitrile-gloves-100.jpg', 'MW-PPE-100'],
      ['/products/spill-response-kit.jpg', 'MW-SPL-01'],
      ['/products/heavy-duty-waste-bags.jpg', 'MW-YBG-50'],
      ['/products/surface-cleaner-5l.jpg', 'MW-CLN-05'],
    ]);

    for (const [image, sku] of fileToSku) {
      const product = products.find((item) => item.sku === sku);
      expect(product?.images).toContain(image);
      expect(existsSync(join(publicDirectory, image.slice(1)))).toBe(true);
    }
  });

  it('keeps content free of unverified claims and absolute leak-proof promises', () => {
    const allContent = [
      ...wasteTypes.flatMap((wasteType) => [
        wasteType.name,
        wasteType.description,
        wasteType.containerLabel,
        wasteType.handling,
        wasteType.note ?? '',
        ...(wasteType.goesHere ?? []),
        ...(wasteType.neverHere ?? []),
      ]),
      ...products.flatMap((product) => [product.name, product.description ?? '']),
    ].join('\n');

    expect(allContent).not.toMatch(/\b(certified|approved|compliant|ISO|UN-rated|medical-grade|sterile)\b|100\s*%/i);
    expect(products.some((product) => /leak-proof/i.test(product.name))).toBe(false);
  });

  it('rejects invalid package prices, product stock, and waste risk values', () => {
    expect(packageDTOArraySchema.safeParse([{ ...packages[0], priceMonthly: '1450' }]).success).toBe(false);
    expect(productPublicDTOArraySchema.safeParse([{ ...products[0], stock: -1 }]).success).toBe(false);
    expect(wasteTypeDTOArraySchema.safeParse([{ ...wasteTypes[0], risk: 'critical' }]).success).toBe(false);
  });
});
