import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import type { CustomerNotification } from '@prisma/client';
import { createCustomerNotificationInputSchema, customerNotificationArraySchema, customerNotificationFeedSchema, customerNotificationSchema } from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import type { Identity } from '../auth/identity.js';
import { createCustomerNotification } from '../services/customerNotifications.js';

function database() {
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  return db;
}

function notificationDto(row: CustomerNotification) {
  return customerNotificationSchema.parse({
    id: row.id, customerId: row.customerId, text: row.text, authorName: row.authorName,
    createdAt: row.createdAt.toISOString(), readAt: row.readAt?.toISOString() ?? null,
    emailStatus: row.emailStatus,
  });
}

export function createAdminNotificationsRouter() {
  const router = Router();
  router.get('/customers/:id/notifications', async (req, res) => {
    const customerId = String(req.params.id);
    if (!await database().customer.findUnique({ where: { id: customerId }, select: { id: true } }))
      throw new ApiError(404, 'NOT_FOUND', 'Customer was not found.');
    const rows = await database().customerNotification.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, take: 50 });
    res.json({ data: customerNotificationArraySchema.parse(rows.map(notificationDto)) });
  });
  router.post('/customers/:id/notifications', rateLimit({ windowMs: 60 * 60 * 1000, limit: 20,
    standardHeaders: 'draft-8', legacyHeaders: false }), validateBody(createCustomerNotificationInputSchema), async (req, res) => {
    const customerId = String(req.params.id);
    if (!await database().customer.findUnique({ where: { id: customerId }, select: { id: true } }))
      throw new ApiError(404, 'NOT_FOUND', 'Customer was not found.');
    const author = res.locals.identity as Identity;
    const row = await createCustomerNotification({
      customerId, text: req.body.text, authorId: author.id, authorName: author.user.name,
      subject: 'New instruction from your team', path: '/app',
    });
    res.status(201).json({ data: notificationDto(row) });
  });
  return router;
}

export function createCustomerNotificationsRouter() {
  const router = Router();
  router.get('/notifications', async (_req, res) => {
    const identity = res.locals.identity as Identity;
    const customer = await database().customer.findUnique({ where: { userId: identity.id }, select: { id: true } });
    if (!customer) throw new ApiError(404, 'NOT_FOUND', 'Customer profile was not found.');
    const [rows, unreadCount] = await Promise.all([
      database().customerNotification.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      database().customerNotification.count({ where: { customerId: customer.id, readAt: null } }),
    ]);
    res.json({ data: customerNotificationFeedSchema.parse({ items: rows.map(notificationDto), unreadCount }) });
  });
  router.patch('/notifications/:id/read', async (req, res) => {
    const identity = res.locals.identity as Identity;
    const customer = await database().customer.findUnique({ where: { userId: identity.id }, select: { id: true } });
    if (!customer) throw new ApiError(404, 'NOT_FOUND', 'Customer profile was not found.');
    const id = String(req.params.id);
    await database().customerNotification.updateMany({ where: { id, customerId: customer.id, readAt: null }, data: { readAt: new Date() } });
    const row = await database().customerNotification.findFirst({ where: { id, customerId: customer.id } });
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Notification was not found.');
    res.json({ data: notificationDto(row) });
  });
  return router;
}
