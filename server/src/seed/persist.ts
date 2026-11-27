import type { Prisma, PrismaClient } from '@prisma/client';
import type { Package, Product, AdminSettings } from '@medwaste/shared';
import type { SeedData } from './data.js';

type Catalog = { packages: Package[]; products: Product[]; settings: AdminSettings };
async function insertCatalog(tx: Prisma.TransactionClient, catalog: Catalog) {
  // Insert-only makes a rerun safe: never reset administrator edits or live stock.
  await tx.package.createMany({ data: catalog.packages, skipDuplicates: true });
  await tx.product.createMany({ data: catalog.products, skipDuplicates: true });
  await tx.adminSettings.createMany({ data: [catalog.settings], skipDuplicates: true });
}

export function seedCatalog(db: PrismaClient, data: Catalog) {
  return db.$transaction(async (tx) => {
    await insertCatalog(tx, data);
    for (const key of ['manifest', 'order', 'pickup']) {
      await tx.counter.createMany({ data: [{ key, year: new Date().getUTCFullYear(), value: 0 }], skipDuplicates: true });
    }
  }, { timeout: 30_000 });
}

export function seedDemo(db: PrismaClient, data: SeedData) {
  return db.$transaction(async (tx) => {
    // Re-running demo seed must not append newly randomized histories to old rows.
    // Only seed an empty disposable database; all fixture inserts are one transaction.
    if (await tx.user.count() || await tx.pickup.count() || await tx.order.count()) {
      throw new Error('Demo database already contains data. Use a fresh disposable database.');
    }
    await insertCatalog(tx, data);
    await tx.user.createMany({ data: data.users.map(({ customerId, ...user }) => { void customerId; return { ...user, email: user.email.toLowerCase() }; }) });
    await tx.customer.createMany({ data: data.customers });
    await tx.subscription.createMany({ data: data.subscriptions.map(({ currentPackage, ...subscription }) => { void currentPackage; return subscription; }) });
    await tx.subscriptionEvent.createMany({ data: data.subscriptionEvents });
    await tx.pickup.createMany({ data: data.pickups.map(({ items, statusHistory, ...pickup }) => {
      void items; void statusHistory; return { ...pickup, scheduledDate: new Date(`${pickup.scheduledDate}T00:00:00Z`) };
    }) });
    await tx.pickupItem.createMany({ data: data.pickups.flatMap((pickup) => pickup.items.map((item) => ({ ...item, pickupId: pickup.id }))) });
    await tx.pickupStatusHistory.createMany({ data: data.pickups.flatMap((pickup) => pickup.statusHistory.map(({ actor, ...entry }) => ({ ...entry, actorId: actor.id }))) });
    await tx.pickupNote.createMany({ data: data.pickupNotes });
    await tx.customerNote.createMany({ data: data.customerNotes });
    await tx.manifest.createMany({ data: data.manifests.map(({ items, ...manifest }) => {
      void items;
      return { ...manifest, facilityName: data.customers.find(({ id }) => id === manifest.customerId)!.facilityName };
    }) });
    await tx.manifestItem.createMany({ data: data.manifests.flatMap((manifest) => manifest.items.map((item) => ({ ...item, manifestId: manifest.id }))) });
    await tx.order.createMany({ data: data.orders.map(({ items, statusHistory, guestContact, ...order }) => {
      void items; void statusHistory;
      return { ...order, userId: data.customers.find(({ id }) => id === order.customerId)?.userId,
        ...(guestContact ? { guestContact } : {}) };
    }) });
    await tx.orderItem.createMany({ data: data.orders.flatMap((order) => order.items.map((item) => ({ ...item, orderId: order.id }))) });
    await tx.orderStatusHistory.createMany({ data: data.orders.flatMap((order) => order.statusHistory.map(({ actor, ...entry }) => ({ ...entry, actorId: actor.id, actorRole: actor.role }))) });
    await tx.inquiry.createMany({ data: data.inquiries });
    await tx.inquiryNote.createMany({ data: data.inquiryNotes });
    for (const [key, years] of Object.entries(data.counters)) {
      for (const [year, value] of Object.entries(years)) {
        await tx.counter.upsert({ where: { key_year: { key, year: Number(year) } }, create: { key, year: Number(year), value }, update: { value } });
      }
    }
  }, { timeout: 60_000 });
}
