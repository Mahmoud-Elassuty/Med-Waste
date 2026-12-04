import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { notFound, errorHandler } from './middleware/errors.js';
import { createHealthRouter, type HealthOptions } from './routes/health.js';
import { checkDatabase } from './db/client.js';
import { createAuthRouter } from './routes/auth.js';
import { requireRole } from './auth/identity.js';
import { createAdminSubscriptionsRouter, createCustomerRouter, createPackagesRouter } from './routes/subscriptions.js';
import { createAdminPickupsRouter, createCustomerPickupsRouter } from './routes/pickups.js';
import { createPublicManifestsRouter, createCustomerManifestsRouter, createAdminManifestsRouter } from './routes/manifests.js';
import { createPublicShopRouter, createGuestShopRouter, createCustomerShopRouter, createAdminShopRouter } from './routes/shop.js';
import { createPublicInquiriesRouter, createAdminInquiriesRouter } from './routes/inquiries.js';
import { createAdminOverviewRouter } from './routes/overview.js';
import { createAssistantRouter } from './routes/assistant.js';
import { createChatRouter } from './routes/chat.js';
import { createAdminNotificationsRouter, createCustomerNotificationsRouter } from './routes/notifications.js';
import { createPaymentRouter, createStripeWebhookRouter } from './routes/payments.js';

export function createApp(options: HealthOptions = {
  checkDatabase: env.DATABASE_URL ? checkDatabase : undefined,
  requireDatabase: env.NODE_ENV === 'production',
}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
  }));
  // Signature verification requires the exact raw bytes, before express.json().
  app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '256kb' }), createStripeWebhookRouter());
  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());
  // Preserve the existing client contract. The scaffold's health URL remains an alias.
  app.use('/api', createHealthRouter(options));
  app.use('/api/v1', createHealthRouter(options));
  app.use('/api/auth', createAuthRouter());
  app.use('/api/packages', createPackagesRouter());
  app.use('/api', createPublicShopRouter());
  app.use('/api', createPublicInquiriesRouter());
  app.use('/api/guest', createGuestShopRouter());
  app.use('/api', createPublicManifestsRouter());
  app.use('/api', createAssistantRouter());
  app.use('/api', createChatRouter());
  app.use('/api/payments', createPaymentRouter());
  app.use('/api/admin', requireRole('admin'));
  app.use('/api/me', requireRole('customer'));
  app.use('/api/admin', createAdminSubscriptionsRouter());
  app.use('/api/me', createCustomerRouter());
  app.use('/api/admin', createAdminNotificationsRouter());
  app.use('/api/me', createCustomerNotificationsRouter());
  app.use('/api/admin', createAdminPickupsRouter());
  app.use('/api/me', createCustomerPickupsRouter());
  app.use('/api/admin', createAdminManifestsRouter());
  app.use('/api/me', createCustomerManifestsRouter());
  app.use('/api/admin', createAdminShopRouter());
  app.use('/api/admin', createAdminInquiriesRouter());
  app.use('/api/admin', createAdminOverviewRouter());
  app.use('/api/me', createCustomerShopRouter());
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export const app = createApp();

export default app;
