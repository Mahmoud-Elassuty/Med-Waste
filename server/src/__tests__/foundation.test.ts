import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { assertDemoDatabase, loadCatalog, loadDemoData } from '../seed/data.js';

describe('B1 persistent foundation', () => {
  it('keeps exactly the two product roles in Prisma', () => {
    expect(Object.values(Role)).toEqual(['customer', 'admin']);
  });
  it('covers every business table with RLS and browser privilege revocation', () => {
    const schema = readFileSync(new URL('../../prisma/schema.prisma', import.meta.url), 'utf8');
    const sql = readFileSync(new URL('../../prisma/migrations/202611270002_b1_integrity_rls/migration.sql', import.meta.url), 'utf8');
    const migrationRoot = new URL('../../prisma/migrations/', import.meta.url);
    const migrations = readdirSync(migrationRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => readFileSync(new URL(`${entry.name}/migration.sql`, migrationRoot), 'utf8'));
    for (const [, name] of schema.matchAll(/^model (\w+) \{/gm)) {
      const coveredByFoundation = sql.includes(`'${name}'`);
      const coveredByDedicatedMigration = migrations.some((migration) =>
        migration.includes(`ALTER TABLE public."${name}" ENABLE ROW LEVEL SECURITY;`) &&
        migration.includes(`REVOKE ALL ON TABLE public."${name}" FROM PUBLIC;`) &&
        migration.includes("ARRAY['anon', 'authenticated']"));
      expect(coveredByFoundation || coveredByDedicatedMigration, `RLS coverage for ${name}`).toBe(true);
    }
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('REVOKE ALL ON TABLE');
    expect(sql).toContain("ARRAY['anon', 'authenticated']");
    expect(sql).not.toContain('CREATE POLICY');
  });
  it.each([
    'postgresql://test:example@remote.example/medwaste_test',
    'postgresql://test:example@localhost/postgres',
    'postgresql://test:example@localhost/production',
  ])('rejects demo seed outside an explicit local disposable database: %s', (url) => {
    expect(() => assertDemoDatabase(url, 'development')).toThrow('restricted');
  });
  it('rejects production demo seed even on localhost', () => {
    expect(() => assertDemoDatabase('postgresql://test:example@localhost/medwaste_test', 'production')).toThrow();
    expect(() => assertDemoDatabase('postgresql://test:example@127.0.0.1/medwaste_test', 'test')).not.toThrow();
  });
  it('validates the actual existing fixtures and strips credentials and sessions', async () => {
    const demo = await loadDemoData();
    expect(demo.users.some(({ role }) => role === 'admin')).toBe(true);
    expect(demo.customers.length).toBeGreaterThan(0);
    expect(demo.pickups.length).toBeGreaterThan(0);
    expect(demo.manifests.length).toBeGreaterThan(0);
    expect(demo.orders.length).toBeGreaterThan(0);
    expect(demo).not.toHaveProperty('credentials');
    expect(demo).not.toHaveProperty('sessionTokens');
    for (const subscription of demo.subscriptions) {
      if (subscription.currentPeriodStart && subscription.currentPeriodEnd) {
        expect(new Date(subscription.currentPeriodEnd).valueOf(), subscription.id).toBeGreaterThan(new Date(subscription.currentPeriodStart).valueOf());
      }
    }
    for (const order of demo.orders) {
      expect(order.totalPiasters).toBe(order.items.reduce((sum, item) => sum + item.quantity * item.unitPricePiasters, 0));
    }
  });
  it('builds catalog-only seed from real catalog identifiers and integer piasters', async () => {
    const catalog = await loadCatalog();
    expect(catalog.packages.map(({ id }) => id)).toEqual(['basic', 'standard', 'premium']);
    expect(catalog.products.length).toBeGreaterThan(0);
    expect(catalog).not.toHaveProperty('users');
    expect(catalog).not.toHaveProperty('orders');
    for (const product of catalog.products) {
      expect(product.id).toBe(product.sku);
      expect(Number.isSafeInteger(product.pricePiasters)).toBe(true);
    }
  });
});
