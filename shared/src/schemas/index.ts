import { z } from 'zod';
import { PACKAGE_CODES, PRODUCT_CATEGORIES, RISK_LEVELS, WASTE_TYPES } from '../constants/index.js';

export * from './domain.js';

const nonNegativeNumber = z.number().finite().nonnegative();

/** EGP-facing presentation DTO. Persisted catalog records use integer piasters. */
export const packageDTOSchema = z.object({
  code: z.enum(PACKAGE_CODES),
  name: z.string().min(1),
  pickupsPerWeek: z.number().int().positive(),
  includedKgPerMonth: nonNegativeNumber,
  priceMonthly: nonNegativeNumber,
  overagePricePerKg: nonNegativeNumber,
  extraPickupPrice: nonNegativeNumber,
  description: z.string().optional(),
  features: z.array(z.string()),
  isPopular: z.boolean(),
  sortOrder: z.number().int(),
  audience: z.string().optional(),
  /** Display schedule for the public package preview; JavaScript weekday indexes (Sunday = 0). */
  pickupWeekdays: z.array(z.number().int().min(0).max(6)).optional(),
});
export type PackageDTO = z.infer<typeof packageDTOSchema>;
export const packageDTOArraySchema = z.array(packageDTOSchema);

/** EGP-facing presentation DTO. Persisted product records use integer piasters. */
export const productPublicDTOSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  category: z.enum(PRODUCT_CATEGORIES),
  wasteTypes: z.array(z.enum(WASTE_TYPES)),
  price: nonNegativeNumber,
  stock: z.number().int().nonnegative(),
  images: z.array(z.string()),
  description: z.string().optional(),
});
export type ProductPublicDTO = z.infer<typeof productPublicDTOSchema>;
export const productPublicDTOArraySchema = z.array(productPublicDTOSchema);

export const wasteTypeDTOSchema = z.object({
  key: z.enum(WASTE_TYPES),
  name: z.string().min(1),
  color: z.string().min(1),
  containerColor: z.string().min(1),
  containerLabel: z.string().min(1),
  risk: z.enum(RISK_LEVELS),
  description: z.string().min(1),
  handling: z.string().min(1),
  goesHere: z.array(z.string().min(1)).min(3).optional(),
  neverHere: z.array(z.string().min(1)).min(3).optional(),
  note: z.string().min(1).optional(),
  suggestedProducts: z.array(z.string()),
});
export type WasteTypeDTO = z.infer<typeof wasteTypeDTOSchema>;
export const wasteTypeDTOArraySchema = z.array(wasteTypeDTOSchema);
