import { z } from 'zod';
import {
  adminSettingsSchema, customerSchema, customerNoteSchema, inquirySchema, inquiryNoteSchema,
  manifestSchema, orderSchema, packageSchema, pickupSchema, pickupNoteSchema, productSchema,
  subscriptionSchema, subscriptionEventSchema, userSchema,
  packageDTOArraySchema, productPublicDTOArraySchema, egpToPiasters, DEFAULT_ADMIN_SETTINGS,
} from '@medwaste/shared';

export const seedDataSchema = z.object({
  users: z.array(userSchema), customers: z.array(customerSchema), customerNotes: z.array(customerNoteSchema),
  inquiryNotes: z.array(inquiryNoteSchema), settings: adminSettingsSchema,
  packages: z.array(packageSchema), subscriptions: z.array(subscriptionSchema),
  pickups: z.array(pickupSchema), pickupNotes: z.array(pickupNoteSchema), manifests: z.array(manifestSchema),
  products: z.array(productSchema), orders: z.array(orderSchema), inquiries: z.array(inquirySchema),
  subscriptionEvents: z.array(subscriptionEventSchema),
  counters: z.record(z.enum(['manifest', 'order', 'pickup']), z.record(z.coerce.number(), z.number().int().nonnegative())),
});
export type SeedData = z.infer<typeof seedDataSchema>;

export function assertDemoDatabase(url: string, environment: string): void {
  const parsed = new URL(url);
  if (environment === 'production' || !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
    || !/^\/medwaste_(test|demo)$/.test(parsed.pathname)) {
    throw new Error('Demo seed is restricted to localhost databases named medwaste_test or medwaste_demo.');
  }
}

export async function loadDemoData(): Promise<SeedData> {
  // CLI-only import of the existing fixtures. Credentials/sessionTokens are stripped
  // by the schema and never persisted. This module is not imported by the API app.
  const fixturePath = new URL('../../../client/src/mocks/db.ts', import.meta.url).href;
  const fixture: { mockDb: unknown } = await import(fixturePath);
  return seedDataSchema.parse(fixture.mockDb);
}

export async function loadCatalog() {
  const packagesPath = new URL('../../../client/src/content/packages.ts', import.meta.url).href;
  const productsPath = new URL('../../../client/src/content/products.ts', import.meta.url).href;
  const [packageModule, productModule]: [{ packages: unknown }, { products: unknown }] = await Promise.all([
    import(packagesPath), import(productsPath),
  ]);
  const now = new Date().toISOString();
  const packages = packageDTOArraySchema.parse(packageModule.packages).map((pkg) => packageSchema.parse({
    id: pkg.code, code: pkg.code, name: pkg.name, audience: pkg.audience,
    pickupsPerWeek: pkg.pickupsPerWeek, includedKgPerMonth: pkg.includedKgPerMonth,
    priceMonthlyPiasters: egpToPiasters(pkg.priceMonthly), overagePricePerKgPiasters: egpToPiasters(pkg.overagePricePerKg),
    extraPickupPricePiasters: egpToPiasters(pkg.extraPickupPrice), description: pkg.description,
    features: pkg.features, isPopular: pkg.isPopular, isActive: true, sortOrder: pkg.sortOrder,
    pickupWeekdays: pkg.pickupWeekdays?.length ? pkg.pickupWeekdays : [6],
  }));
  const products = productPublicDTOArraySchema.parse(productModule.products).map((product, index) => productSchema.parse({
    id: product.sku, sku: product.sku, name: product.name, slug: product.slug, category: product.category,
    wasteTypes: product.wasteTypes, pricePiasters: egpToPiasters(product.price), stock: product.stock,
    images: product.images, description: product.description, isActive: true, isFeatured: index < 3,
    createdAt: now, updatedAt: now,
  }));
  return { packages, products, settings: DEFAULT_ADMIN_SETTINGS };
}
