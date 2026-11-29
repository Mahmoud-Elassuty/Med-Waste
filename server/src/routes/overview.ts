import { Router } from 'express';
import { DEFAULT_ADMIN_SETTINGS, adminOverviewSchema, buildAdminOverview, type AdminOverviewData } from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import { ApiError } from '../middleware/errors.js';
import { customerDto, eventDto, packageDto, subscriptionDto } from './subscriptions.js';
import { pickupDto } from './pickups.js';
import { productDto, orderDto } from './shop.js';
import { inquiryDto } from './inquiries.js';
import { manifestDto } from './manifests.js';

const db = () => getDatabase() ?? (() => { throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); })();

export function createAdminOverviewRouter() {
  const router = Router();
  router.get('/overview', async (_req, res) => {
    const database = db();
    const [customers, subscriptions, packages, pickups, products, orders, inquiries, subscriptionEvents, manifests, settings] = await Promise.all([
      database.customer.findMany(), database.subscription.findMany(), database.package.findMany(),
      database.pickup.findMany({ include: { items: true, statusHistory: { orderBy: { timestamp: 'asc' } } } }),
      database.product.findMany(),
      database.order.findMany({ include: { items: true, statusHistory: { orderBy: { timestamp: 'asc' } } } }),
      database.inquiry.findMany(), database.subscriptionEvent.findMany(),
      database.manifest.findMany({ include: { items: true } }),
      database.adminSettings.findUnique({ where: { id: DEFAULT_ADMIN_SETTINGS.id } }),
    ]);
    const data: AdminOverviewData = {
      customers: customers.map(customerDto), subscriptions: subscriptions.map((row) => subscriptionDto(row)),
      packages: packages.map(packageDto), pickups: pickups.map(pickupDto),
      products: products.map(productDto), orders: orders.map(orderDto),
      inquiries: inquiries.map(inquiryDto), subscriptionEvents: subscriptionEvents.map(eventDto),
      manifests: manifests.map(manifestDto),
    };
    const summary = buildAdminOverview(data, new Date(), {
      lowStockThreshold: settings?.lowStockThreshold ?? DEFAULT_ADMIN_SETTINGS.lowStockThreshold,
      renewalWindowDays: settings?.renewalWindowDays ?? DEFAULT_ADMIN_SETTINGS.renewalWindowDays,
    });
    res.json({ data: adminOverviewSchema.parse(summary) });
  });
  return router;
}
