import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { Prisma, type Order, type OrderItem, type OrderStatusHistory, type Product } from '@prisma/client';
import {
  adminOrderActionInputSchema, adminOrderStatusInputSchema, adminProductInputSchema,
  adminProductPatchInputSchema, createGuestOrderInputSchema, createOrderInputSchema,
  orderSchema, productSchema, transitionOrder, type CreateOrderInput,
} from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import { adminAuth } from '../auth/supabase.js';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import type { Identity } from '../auth/identity.js';
import { createCustomerNotificationSafely } from '../services/customerNotifications.js';
import { stripeMode } from '../services/stripe.js';

const bucket = 'product-images';
const include = { items: true, statusHistory: { orderBy: { timestamp: 'asc' as const } } };
type OrderRow = Order & { items: OrderItem[]; statusHistory: OrderStatusHistory[] };
const db = () => getDatabase() ?? (() => { throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); })();
const actor = (res: Response) => res.locals.identity as Identity;
const missing = (): never => { throw new ApiError(404, 'NOT_FOUND', 'The requested resource was not found.'); };
const param = (req: Request) => String(req.params.id ?? '');

export function productDto(row: Product) {
  return productSchema.parse({ ...row, pricePiasters: Number(row.pricePiasters),
    description: row.description ?? undefined, specs: row.specs ?? undefined,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
}
export function orderDto(row: OrderRow) {
  return orderSchema.parse({
    id: row.id, number: row.number, code: row.code, customerId: row.customerId,
    guestContact: row.guestContact, totalPiasters: Number(row.totalPiasters), status: row.status,
    shippingAddress: row.shippingAddress, city: row.city, notes: row.notes ?? undefined,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    items: row.items.map((item) => ({ id: item.id, productId: item.productId, sku: item.sku,
      name: item.name, unitPricePiasters: Number(item.unitPricePiasters), quantity: item.quantity })),
    statusHistory: row.statusHistory.map((entry) => ({ id: entry.id, orderId: entry.orderId,
      from: entry.from, to: entry.to, actor: { id: entry.actorId, role: entry.actorRole },
      actorName: entry.actorName, note: entry.note, timestamp: entry.timestamp.toISOString() })),
  });
}

async function notifyOrder(order: ReturnType<typeof orderDto>, action: 'placed' | 'confirmed' | 'delivered' | 'cancelled', identity: Identity) {
  if (!order.customerId) return;
  const details = {
    placed: `Your order ${order.number} has been placed.`,
    confirmed: `Your order ${order.number} has been confirmed.`,
    delivered: `Your order ${order.number} has been delivered.`,
    cancelled: `Your order ${order.number} has been cancelled.`,
  };
  await createCustomerNotificationSafely({ customerId: order.customerId, authorId: identity.id,
    authorName: identity.user.name, text: details[action], subject: 'Order update',
    path: `/app/orders/${encodeURIComponent(order.id)}` });
}

function storageUrl(path: string) {
  return `${env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}
function imageType(bytes: Buffer): 'png' | 'jpeg' | 'webp' | null {
  if (bytes.length >= 45 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && bytes.toString('ascii', bytes.length - 8, bytes.length - 4) === 'IEND') return 'png';
  if (bytes.length >= 16 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9) return 'jpeg';
  if (bytes.length >= 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
    && bytes.readUInt32LE(4) === bytes.length - 8 && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16))) return 'webp';
  return null;
}
async function storeImages(images: string[]) {
  const uploaded: string[] = [];
  const urls: string[] = [];
  try {
    for (const image of images) {
      if (image.startsWith('/products/')) { urls.push(image); continue; }
      if (image.startsWith(`${env.SUPABASE_URL}/storage/v1/object/public/${bucket}/`)) { urls.push(image); continue; }
      const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
      if (!match) throw new ApiError(422, 'VALIDATION_ERROR', 'Use PNG, JPEG, or WebP product images.');
      const bytes = Buffer.from(match[2]!, 'base64');
      const kind = imageType(bytes);
      if (bytes.length > 500 * 1024 || bytes.length === 0 || kind !== match[1])
        throw new ApiError(422, 'VALIDATION_ERROR', 'An image is too large or its file type is invalid.');
      const path = `${randomUUID()}.${kind === 'jpeg' ? 'jpg' : kind}`;
      const { error } = await adminAuth().storage.from(bucket).upload(path, bytes, { contentType: `image/${kind}`, upsert: false });
      if (error) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Product image storage is unavailable.');
      uploaded.push(path);
      urls.push(storageUrl(path));
    }
    return { urls, uploaded };
  } catch (error) {
    if (uploaded.length) await adminAuth().storage.from(bucket).remove(uploaded);
    throw error;
  }
}

export type OrderOwner = { customerId: string | null; userId: string | null; guestContact?: unknown; name: string; actorId: string };

export async function createOrderInTransaction(tx: Prisma.TransactionClient, input: CreateOrderInput, owner: OrderOwner, checkoutMode: 'simulated' | 'stripe' = 'simulated') {
  const quantities = new Map<string, number>();
  for (const item of input.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if ([...quantities.values()].some((quantity) => !Number.isSafeInteger(quantity) || quantity > 100000))
    throw new ApiError(422, 'VALIDATION_ERROR', 'The requested quantity is too large.');
    const lines = [];
    for (const [key, quantity] of [...quantities].sort(([a], [b]) => a.localeCompare(b))) {
      const product = await tx.product.findFirst({ where: { OR: [{ id: key }, { sku: key }], isActive: true } }) ?? missing();
      const changed = await tx.product.updateMany({ where: { id: product.id, isActive: true, stock: { gte: quantity } }, data: { stock: { decrement: quantity } } });
      if (changed.count !== 1) throw new ApiError(409, 'VALIDATION_ERROR', 'There is not enough stock for one or more products.', { code: 'INSUFFICIENT_STOCK' });
      lines.push({ productId: product.id, sku: product.sku, name: product.name, unitPricePiasters: product.pricePiasters, quantity });
    }
    const total = lines.reduce((sum, line) => sum + line.unitPricePiasters * BigInt(line.quantity), 0n);
    if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new ApiError(422, 'VALIDATION_ERROR', 'Order total is too large.');
    const year = new Date().getUTCFullYear();
    const counter = await tx.counter.upsert({ where: { key_year: { key: 'order', year } }, create: { key: 'order', year, value: 1 }, update: { value: { increment: 1 } } });
    const sequence = String(counter.value);
    const row = await tx.order.create({ data: {
      number: `ORD-${year}-${sequence.padStart(4, '0')}`, code: `OR-${year}-${sequence.padStart(6, '0')}`,
      customerId: owner.customerId, userId: owner.userId,
      ...(owner.guestContact ? { guestContact: owner.guestContact as Prisma.InputJsonValue } : {}),
      totalPiasters: total, shippingAddress: input.shippingAddress, city: input.city, notes: input.notes, checkoutMode,
      items: { create: lines },
      statusHistory: { create: { from: null, to: 'placed', actorId: owner.actorId, actorRole: 'customer', actorName: owner.name } },
    }, include });
    return orderDto(row);
}

async function createOrder(input: CreateOrderInput, owner: OrderOwner) {
  return db().$transaction((tx) => createOrderInTransaction(tx, input, owner), { maxWait: 30_000, timeout: 30_000 });
}

async function changeOrder(id: string, action: 'confirm' | 'deliver' | 'cancel', note: string | undefined, identity: Identity) {
  const order = await db().$transaction(async (tx) => {
    // Serializes status changes and stock restoration for the same order.
    await tx.$queryRaw`SELECT id FROM public."Order" WHERE id = ${id} FOR UPDATE`;
    const row = await tx.order.findUnique({ where: { id }, include }) ?? missing();
    const result = transitionOrder(orderDto(row), { type: action, timestamp: new Date().toISOString(), historyId: randomUUID(), note },
      { id: identity.id, role: identity.role, name: identity.user.name });
    if (!result.ok) throw new ApiError(409, 'INVALID_TRANSITION', result.error.message);
    if (action === 'cancel') {
      for (const item of row.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
    }
    return orderDto(await tx.order.update({ where: { id }, data: { status: result.order.status,
      statusHistory: { create: { from: row.status, to: result.order.status, actorId: identity.id,
        actorRole: identity.role, actorName: identity.user.name, note: note?.trim() || null } } }, include }));
  }, { maxWait: 30_000, timeout: 30_000 });
  await notifyOrder(order, action === 'confirm' ? 'confirmed' : action === 'deliver' ? 'delivered' : 'cancelled', identity);
  return order;
}

export function createPublicShopRouter() {
  const router = Router();
  router.get('/products', async (req, res) => {
    const featured = req.query.featured === undefined ? undefined : String(req.query.featured);
    const limit = req.query.limit === undefined ? 100 : Number(req.query.limit);
    if ((featured !== undefined && featured !== 'true' && featured !== 'false') || !Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new ApiError(400, 'VALIDATION_ERROR', 'The product filter is invalid.');
    const rows = await db().product.findMany({ where: { isActive: true, ...(featured === 'true' ? { isFeatured: true } : {}) }, orderBy: { createdAt: 'asc' }, take: limit });
    res.json({ data: rows.map(productDto) });
  });
  return router;
}

export function createGuestShopRouter() {
  const router = Router();
  router.post('/orders', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }),
    validateBody(createGuestOrderInputSchema), async (req, res) => {
      if (stripeMode() !== 'unconfigured') throw new ApiError(409, 'VALIDATION_ERROR', 'Use secure Stripe Checkout to place an order.');
      const { guestContact, ...input } = req.body;
      const row = await createOrder(input, { customerId: null, userId: null, guestContact, name: guestContact.name, actorId: 'guest-checkout' });
      res.status(201).json({ data: row });
    });
  return router;
}

export function createCustomerShopRouter() {
  const router = Router();
  router.get('/orders', async (_req, res) => {
    const customer = await db().customer.findUnique({ where: { userId: actor(res).id } }) ?? missing();
    const rows = await db().order.findMany({ where: { customerId: customer.id }, include, orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(orderDto) });
  });
  router.post('/orders', validateBody(createOrderInputSchema), async (req, res) => {
    if (stripeMode() !== 'unconfigured') throw new ApiError(409, 'VALIDATION_ERROR', 'Use secure Stripe Checkout to place an order.');
    const identity = actor(res);
    const customer = await db().customer.findUnique({ where: { userId: identity.id } }) ?? missing();
    const row = await createOrder(req.body, { customerId: customer.id, userId: identity.id, name: identity.user.name, actorId: identity.id });
    await notifyOrder(row, 'placed', identity);
    res.status(201).json({ data: row });
  });
  return router;
}

export function createAdminShopRouter() {
  const router = Router();
  router.get('/products', async (_req, res) => res.json({ data: (await db().product.findMany({ orderBy: { createdAt: 'asc' } })).map(productDto) }));
  router.post('/products', validateBody(adminProductInputSchema), async (req, res) => {
    const { images, ...input } = req.body;
    const stored = await storeImages(images);
    try {
      const row = await db().product.create({ data: { ...input, images: stored.urls } });
      res.status(201).json({ data: productDto(row) });
    } catch (error) {
      if (stored.uploaded.length) await adminAuth().storage.from(bucket).remove(stored.uploaded);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ApiError(409, 'VALIDATION_ERROR', 'SKU or product address is already in use.');
      throw error;
    }
  });
  router.patch('/products/:id', validateBody(adminProductPatchInputSchema), async (req, res) => {
    const { images, ...input } = req.body;
    const stored = images ? await storeImages(images) : undefined;
    try {
      const row = await db().product.update({ where: { id: param(req) }, data: { ...input, ...(stored ? { images: stored.urls } : {}) } });
      res.json({ data: productDto(row) });
    } catch (error) {
      if (stored?.uploaded.length) await adminAuth().storage.from(bucket).remove(stored.uploaded);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') missing();
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ApiError(409, 'VALIDATION_ERROR', 'Product address is already in use.');
      throw error;
    }
  });
  router.delete('/products/:id', async (req, res) => {
    const row = await db().product.findUnique({ where: { id: param(req) } }) ?? missing();
    if (await db().orderItem.count({ where: { productId: row.id } })) {
      await db().product.update({ where: { id: row.id }, data: { isActive: false } });
    } else await db().product.delete({ where: { id: row.id } });
    res.json({ data: { deleted: true } });
  });
  router.get('/orders', async (_req, res) => res.json({ data: (await db().order.findMany({ include, orderBy: { createdAt: 'desc' } })).map(orderDto) }));
  router.get('/orders/:id', async (req, res) => res.json({ data: orderDto(await db().order.findUnique({ where: { id: param(req) }, include }) ?? missing()) }));
  for (const action of ['confirm', 'deliver', 'cancel'] as const) {
    router.post(`/orders/:id/${action}`, validateBody(adminOrderActionInputSchema), async (req, res) =>
      res.json({ data: await changeOrder(param(req), action, req.body.note, actor(res)) }));
  }
  router.patch('/orders/:id', validateBody(adminOrderStatusInputSchema), async (req, res) => {
    const action = req.body.status === 'confirmed' ? 'confirm' : req.body.status === 'delivered' ? 'deliver' : req.body.status === 'cancelled' ? 'cancel' : null;
    if (!action) throw new ApiError(409, 'INVALID_TRANSITION', 'An order cannot return to placed.');
    res.json({ data: await changeOrder(param(req), action, req.body.note, actor(res)) });
  });
  return router;
}
