import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertDemoDatabase, loadCatalog, loadDemoData, type SeedData } from '../seed/data.js';
import { seedCatalog, seedDemo } from '../seed/persist.js';

// Never fall back to server/.env or a hosted database. Run against a new disposable
// localhost medwaste_test database; the caller owns its creation and removal.
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is required for the isolated database suite.');
assertDemoDatabase(url, process.env.NODE_ENV ?? 'test');
const db = new PrismaClient({ datasources: { db: { url } } });
let data: SeedData;

beforeAll(async () => {
  await db.$executeRawUnsafe(`DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  END $$`);
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy', '--schema', 'server/prisma/schema.prisma'], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url }, stdio: 'pipe', timeout: 40_000,
  });
  data = await loadDemoData();
  await seedDemo(db, data);
});
afterAll(async () => { await db.$disconnect(); });

describe('B1 PostgreSQL migrations, seed and protection', () => {
  it('persists the existing fixture records and nested items with exact money snapshots', async () => {
    expect(await db.user.count()).toBe(data.users.length);
    expect(await db.customer.count()).toBe(data.customers.length);
    expect(await db.pickup.count()).toBe(data.pickups.length);
    expect(await db.manifest.count()).toBe(data.manifests.length);
    expect(await db.order.count()).toBe(data.orders.length);
    expect(await db.inquiry.count()).toBe(data.inquiries.length);
    for (const order of await db.order.findMany({ include: { items: true } })) {
      expect(order.totalPiasters).toBe(order.items.reduce((total, item) => total + item.unitPricePiasters * BigInt(item.quantity), 0n));
    }
  });
  it('preserves existing catalog values and rejects accidental demo reseeding', async () => {
    const before = await db.product.findMany({ orderBy: { id: 'asc' } });
    await seedCatalog(db, await loadCatalog());
    expect(await db.product.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
    await expect(seedDemo(db, data)).rejects.toThrow('already contains data');
  });
  it('enforces integer-money, stock and weekday constraints in the database', async () => {
    const product = data.products[0]!;
    await expect(db.product.update({ where: { id: product.id }, data: { stock: -1 } })).rejects.toThrow();
    await expect(db.product.update({ where: { id: product.id }, data: { pricePiasters: -1n } })).rejects.toThrow();
    await expect(db.product.update({ where: { id: product.id }, data: { pricePiasters: 9007199254740992n } })).rejects.toThrow();
    await expect(db.package.update({ where: { id: 'standard' }, data: { pickupWeekdays: [1, 1] } })).rejects.toThrow();
    await expect(db.package.update({ where: { id: 'standard' }, data: { pickupWeekdays: [1, 7] } })).rejects.toThrow();
  });
  it('prevents editing or deleting audit history', async () => {
    const event = data.subscriptionEvents[0]!;
    await expect(db.subscriptionEvent.update({ where: { id: event.id }, data: { actorName: 'Changed' } })).rejects.toThrow();
    await expect(db.subscriptionEvent.delete({ where: { id: event.id } })).rejects.toThrow();
  });
  it.each(['anon', 'authenticated'])('denies direct database access for the %s browser role', async (role) => {
    await expect(db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(role === 'anon' ? 'SET LOCAL ROLE anon' : 'SET LOCAL ROLE authenticated');
      await tx.$queryRaw`SELECT * FROM "Customer"`;
    })).rejects.toThrow();
    const unsecured = await db.$queryRaw<Array<{ name: string }>>`
      SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND (
        NOT c.relrowsecurity OR has_table_privilege(${role}, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      )
    `;
    expect(unsecured).toEqual([]);
  });
  it('allocates concurrent counter increments without losing any', async () => {
    const before = await db.counter.findUniqueOrThrow({ where: { key_year: { key: 'order', year: new Date().getUTCFullYear() } } });
    const increments = await Promise.all(Array.from({ length: 10 }, () => db.counter.update({ where: { key_year: { key: before.key, year: before.year } }, data: { value: { increment: 1 } } })));
    expect(new Set(increments.map(({ value }) => value)).size).toBe(10);
    expect(Math.max(...increments.map(({ value }) => value))).toBe(before.value + 10);
  });
});
