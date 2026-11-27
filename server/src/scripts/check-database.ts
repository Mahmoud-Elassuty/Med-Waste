import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

const db = new PrismaClient({ datasources: { db: { url: env.DIRECT_URL || env.DATABASE_URL } } });
const runtime = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
try {
  await runtime.$queryRaw`SELECT 1`;
  const tables = await db.$queryRaw<Array<{ name: string; secured: boolean }>>`
    SELECT c.relname AS name, c.relrowsecurity AND NOT EXISTS (
      SELECT 1 FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated')
      AND has_table_privilege(r.oid, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    ) AS secured
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY c.relname
  `;
  const counts = { packages: await db.package.count(), products: await db.product.count(), users: await db.user.count(), orders: await db.order.count() };
  const unsafe = tables.filter(({ secured }) => !secured).map(({ name }) => name);
  console.log(JSON.stringify({ runtimeConnection: 'OK', migrationConnection: 'OK', tableCount: tables.length, allTablesSecured: !unsafe.length && tables.length >= 21, unsafeTables: unsafe, counts }, null, 2));
  if (unsafe.length || tables.length < 21) process.exitCode = 1;
} catch {
  console.error('Database verification failed. No credentials or database error details were printed.');
  process.exitCode = 1;
} finally {
  await Promise.all([db.$disconnect(), runtime.$disconnect()]);
}
