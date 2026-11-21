import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

export function createHealthRouter(prisma?: PrismaClient) {
  const router = Router();
  router.get('/health', async (_req, res) => {
    let db: 'up' | 'down' | 'unconfigured' = 'unconfigured';
    if (process.env.DATABASE_URL) {
      db = 'down';
      if (prisma) {
        try { await prisma.$queryRaw`SELECT 1`; db = 'up'; } catch { db = 'down'; }
      }
    }
    res.json({ data: { status: 'ok', db, time: new Date().toISOString() } });
  });
  return router;
}
