import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { assertDemoDatabase, loadCatalog, loadDemoData } from './data.js';
import { seedCatalog, seedDemo } from './persist.js';

const mode = process.argv[2];
const url = env.DIRECT_URL || env.DATABASE_URL;
if (!url || (mode !== '--catalog' && mode !== '--demo')) {
  console.error('Configure the database and explicitly choose --catalog or --demo.');
  process.exitCode = 1;
} else {
  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    if (mode === '--demo') {
      assertDemoDatabase(url, env.NODE_ENV);
      await seedDemo(db, await loadDemoData());
    } else {
      await seedCatalog(db, await loadCatalog());
    }
    console.log(`${mode.slice(2)} seed completed. No passwords or sessions were stored.`);
  } catch {
    console.error('Seed did not complete. Check the database/migrations and seed mode. Existing records were preserved.');
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
