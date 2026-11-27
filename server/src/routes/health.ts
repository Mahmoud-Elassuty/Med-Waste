import { Router } from 'express';

export interface HealthOptions {
  checkDatabase?: () => Promise<void>;
  requireDatabase: boolean;
}

export function createHealthRouter(options: HealthOptions) {
  const router = Router();
  router.get('/health', async (_req, res) => {
    let db: 'up' | 'down' | 'unconfigured' = 'unconfigured';
    if (options.checkDatabase) {
      try { await options.checkDatabase(); db = 'up'; } catch { db = 'down'; }
    }
    const healthy = db === 'up' || (db === 'unconfigured' && !options.requireDatabase);
    res.setHeader('Cache-Control', 'no-store');
    res.status(healthy ? 200 : 503).json({ data: { status: healthy ? 'ok' : 'unavailable', db, time: new Date().toISOString() } });
  });
  return router;
}
