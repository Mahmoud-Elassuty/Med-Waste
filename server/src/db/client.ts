import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

// Reuse the connection pool across requests and warm serverless invocations.
let client: PrismaClient | undefined;
export function getDatabase(): PrismaClient | undefined {
  if (!env.DATABASE_URL) return undefined;
  client ??= new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
  return client;
}

export async function checkDatabase(): Promise<void> {
  const db = getDatabase();
  if (!db) throw new Error('Database is not configured.');
  await db.$queryRaw`SELECT 1`;
}
