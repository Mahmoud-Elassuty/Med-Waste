import { Router, type Request } from 'express';
import { Prisma, type Pickup as DbPickup, type PickupItem as DbPickupItem, type PickupStatusHistory as DbHistory, type PickupNote as DbPickupNote, type Customer as DbCustomer, type Subscription as DbSubscription, type Package as DbPackage } from '@prisma/client';
import {
  WEEK_START, actorFor, isAllowedPickupDate, todayInCairo, transitionPickup,
  pickupSchema, pickupNoteSchema, requestPickupInputSchema, pickupActionInputSchema,
  createAdminPickupInputSchema, adminSchedulePickupInputSchema, adminMissPickupInputSchema,
  adminReschedulePickupInputSchema, adminCancelPickupInputSchema, createPickupNoteInputSchema,
  collectPickupInputSchema, nextManifestNumber,
  type Pickup as PickupDto, type PickupAction, type PickupTransitionPayload,
} from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import type { Identity } from '../auth/identity.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import { randomBytes } from 'node:crypto';
import { createCustomerNotificationSafely } from '../services/customerNotifications.js';

const include = { items: true, statusHistory: { orderBy: { timestamp: 'asc' as const } } };
type PickupRow = DbPickup & { items: DbPickupItem[]; statusHistory: DbHistory[] };
const dateStart = (date: string) => new Date(`${date}T00:00:00.000Z`);
const dateOnly = (date: Date) => date.toISOString().slice(0, 10);
const paramId = (req: Request) => String(req.params.id ?? '');
const identity = (locals: Record<string, unknown>) => locals.identity as Identity;
const missing = (name: string): never => { throw new ApiError(404, 'NOT_FOUND', `${name} was not found.`); };
function database() {
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  return db;
}
async function notifyPickup(row: PickupRow, action: 'requested' | 'scheduled' | 'rescheduled' | 'collected' | 'completed' | 'missed' | 'cancelled', actor: Identity) {
  const date = dateOnly(row.scheduledDate);
  const details: Record<typeof action, string> = {
    requested: `Your pickup request ${row.number} for ${date} has been received.`,
    scheduled: `Pickup ${row.number} is scheduled for ${date}.`,
    rescheduled: `Pickup ${row.number} has been rescheduled to ${date}.`,
    collected: `Waste for pickup ${row.number} was collected. Your electronic manifest is available in the dashboard.`,
    completed: `Pickup ${row.number} is complete. You can review its manifest in the dashboard.`,
    missed: `Pickup ${row.number} was marked as missed. Please contact the team to arrange the next step.`,
    cancelled: `Pickup ${row.number} has been cancelled.`,
  };
  await createCustomerNotificationSafely({ customerId: row.customerId, authorId: actor.id, authorName: actor.user.name,
    text: details[action], subject: 'Pickup update', path: `/app/pickups/${encodeURIComponent(row.id)}` });
}
export function pickupDto(row: PickupRow): PickupDto {
  return pickupSchema.parse({
    id: row.id, number: row.number, customerId: row.customerId, packageId: row.packageId,
    subscriptionId: row.subscriptionId, status: row.status, scheduledDate: dateOnly(row.scheduledDate),
    address: row.address, city: row.city, note: row.note,
    items: row.items.map((item) => ({ id: item.id, wasteType: item.wasteType,
      estimatedKg: item.estimatedKg.toNumber(), ...(item.actualKg ? { actualKg: item.actualKg.toNumber() } : {}) })),
    statusHistory: [...row.statusHistory].sort((left, right) =>
      left.timestamp.getTime() - right.timestamp.getTime()
      || (left.to === 'rescheduled' ? -1 : right.to === 'rescheduled' ? 1 : 0))
      .map((entry) => ({ id: entry.id, pickupId: entry.pickupId,
      from: entry.from, to: entry.to, actor: { id: entry.actorId, role: entry.actorRole },
      actorName: entry.actorName, actorRole: entry.actorRole, reason: entry.reason, note: entry.note,
      timestamp: entry.timestamp.toISOString() })),
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
  });
}
function noteDto(row: DbPickupNote) {
  return pickupNoteSchema.parse({ id: row.id, pickupId: row.pickupId, text: row.text,
    authorId: row.authorId, authorName: row.authorName, createdAt: row.createdAt.toISOString() });
}
async function customerForUser(userId: string) {
  return await database().customer.findUnique({ where: { userId } }) ?? missing('Customer profile');
}
async function lockCustomer(tx: Prisma.TransactionClient, customerId: string) {
  // All pickup writes for one customer take the same row lock. The weekly count
  // then sees the previous committed request before another request can insert.
  const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM public."Customer" WHERE id = ${customerId} FOR UPDATE`;
  if (!rows.length) missing('Customer');
}
function weekRange(date: string) {
  const start = dateStart(date);
  start.setUTCDate(start.getUTCDate() - (start.getUTCDay() - WEEK_START + 7) % 7);
  const end = new Date(start); end.setUTCDate(end.getUTCDate() + 7);
  return { gte: start, lt: end };
}
async function weeklyCount(tx: Prisma.TransactionClient, customerId: string, date: string, exceptId?: string) {
  return tx.pickup.count({ where: { customerId, scheduledDate: weekRange(date), status: { not: 'cancelled' },
    ...(exceptId ? { id: { not: exceptId } } : {}) } });
}
async function nextAvailableDates(tx: Prisma.TransactionClient, customerId: string, pkg: DbPackage, afterDate: string) {
  const result: string[] = [];
  const seenWeeks = new Map<string, number>();
  const date = dateStart(afterDate);
  for (let offset = 1; offset <= 84 && result.length < 3; offset += 1) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (!isAllowedPickupDate(pkg, date)) continue;
    const candidate = dateOnly(date);
    const week = dateOnly(weekRange(candidate).gte);
    let count = seenWeeks.get(week);
    if (count === undefined) { count = await weeklyCount(tx, customerId, candidate); seenWeeks.set(week, count); }
    if (count < pkg.pickupsPerWeek) result.push(candidate);
  }
  return result;
}
async function ensureWeeklySpace(tx: Prisma.TransactionClient, customerId: string, pkg: DbPackage, date: string, admin: boolean, exceptId?: string) {
  if (await weeklyCount(tx, customerId, date, exceptId) < pkg.pickupsPerWeek) return;
  throw new ApiError(409, 'PICKUP_LIMIT_REACHED', 'The package pickup limit for this week has been reached.',
    admin ? { nextAvailableDates: await nextAvailableDates(tx, customerId, pkg, date) } : undefined);
}
async function activePlan(tx: Prisma.TransactionClient, customerId: string) {
  const subscription = await tx.subscription.findUnique({ where: { customerId } });
  if (!subscription || subscription.status !== 'active')
    throw new ApiError(403, 'SUBSCRIPTION_REQUIRED', 'An active subscription is required to request a pickup.');
  const pkg = await tx.package.findUnique({ where: { id: subscription.packageId } }) ?? missing('Subscription plan');
  return { subscription, pkg };
}
async function nextNumber(tx: Prisma.TransactionClient) {
  const year = new Date().getUTCFullYear();
  const counter = await tx.counter.upsert({ where: { key_year: { key: 'pickup', year } },
    create: { key: 'pickup', year, value: 1 }, update: { value: { increment: 1 } } });
  if (counter.value > 9999) throw new ApiError(409, 'VALIDATION_ERROR', 'The yearly pickup number limit has been reached.');
  return `PU-${year}-${String(counter.value).padStart(4, '0')}`;
}
async function createPickup(tx: Prisma.TransactionClient, customer: DbCustomer, subscription: DbSubscription,
  input: { scheduledDate: string; items: Array<{ wasteType: DbPickupItem['wasteType']; estimatedKg: number }>; note?: string; address?: string; city?: string },
  actor: Identity, confirmed = false) {
  const row = await tx.pickup.create({ data: {
    number: await nextNumber(tx), customerId: customer.id, packageId: subscription.packageId,
    subscriptionId: subscription.id, status: 'requested', scheduledDate: dateStart(input.scheduledDate),
    address: input.address ?? null, city: input.city ?? null, note: input.note ?? null,
    items: { create: input.items },
    statusHistory: { create: { from: null, to: 'requested', actorId: actor.id, actorRole: actor.role,
      actorName: actor.role === 'admin' ? actor.user.name : customer.contactName, note: input.note ?? null } },
  }, include });
  if (!confirmed) return row;
  return transitionAndSave(tx, row, 'schedule', { scheduledDate: input.scheduledDate }, actor);
}
async function transitionAndSave(tx: Prisma.TransactionClient, row: PickupRow, action: PickupAction,
  payload: PickupTransitionPayload, actor: Identity, now = new Date()) {
  const current = pickupDto(row);
  const actorName = actor.role === 'admin' ? actor.user.name : (await tx.customer.findUnique({ where: { id: row.customerId } }))?.contactName ?? actor.user.name;
  const result = transitionPickup(current, action, actorFor(actor.id, actor.role), payload, now, actorName);
  if (!result.ok) throw new ApiError(409, 'INVALID_TRANSITION', result.error.message, result.error.details);
  await tx.pickup.update({ where: { id: row.id }, data: {
    status: result.pickup.status, scheduledDate: dateStart(result.pickup.scheduledDate),
  } });
  await tx.pickupStatusHistory.createMany({ data: result.historyEntries.map((entry) => ({
    id: entry.id, pickupId: row.id, from: entry.from, to: entry.to, actorId: entry.actor.id,
    actorRole: entry.actorRole, actorName: entry.actorName, reason: entry.reason ?? null,
    note: entry.note ?? null, timestamp: new Date(entry.timestamp),
  })) });
  if (action === 'collect') {
    await tx.pickupItem.deleteMany({ where: { pickupId: row.id } });
    await tx.pickupItem.createMany({ data: result.pickup.items.map((item) => ({
      pickupId: row.id, wasteType: item.wasteType, estimatedKg: item.estimatedKg, actualKg: item.actualKg!,
    })) });
  }
  return tx.pickup.findUniqueOrThrow({ where: { id: row.id }, include });
}
async function actionOnPickup(id: string, actor: Identity, action: PickupAction, payload: PickupTransitionPayload,
  customerId?: string) {
  return database().$transaction(async (tx) => {
    const original = await tx.pickup.findUnique({ where: { id }, select: { customerId: true } }) ?? missing('Pickup');
    if (customerId && original.customerId !== customerId) missing('Pickup');
    await lockCustomer(tx, original.customerId);
    const row = await tx.pickup.findUnique({ where: { id }, include }) ?? missing('Pickup');
    if (action === 'schedule' || action === 'reschedule') {
      const date = payload.scheduledDate!;
      if (date < todayInCairo()) throw new ApiError(400, 'VALIDATION_ERROR', 'Choose today or a future date.', { field: 'scheduledDate' });
      if (action === 'reschedule' && date === dateOnly(row.scheduledDate))
        throw new ApiError(409, 'INVALID_TRANSITION', 'Choose a different date.');
      const pkg = await tx.package.findUnique({ where: { id: row.packageId } }) ?? missing('Subscription plan');
      await ensureWeeklySpace(tx, row.customerId, pkg, date, true, row.id);
    }
    if (action === 'miss' && dateOnly(row.scheduledDate) > todayInCairo())
      throw new ApiError(400, 'VALIDATION_ERROR', 'This pickup cannot be marked missed before its scheduled date.', { field: 'scheduledDate' });
    return transitionAndSave(tx, row, action, payload, actor);
  }, { maxWait: 30_000, timeout: 30_000 });
}

export function createCustomerPickupsRouter() {
  const router = Router();
  router.get('/pickups', async (_req, res) => {
    const customer = await customerForUser(identity(res.locals).id);
    const rows = await database().pickup.findMany({ where: { customerId: customer.id }, include, orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(pickupDto) });
  });
  router.post('/pickups', validateBody(requestPickupInputSchema), async (req, res) => {
    const customer = await customerForUser(identity(res.locals).id);
    if (!customer.address?.trim() || !customer.city?.trim())
      throw new ApiError(400, 'VALIDATION_ERROR', 'Add the facility address and city before requesting the first pickup.', { fields: ['address', 'city'] });
    if (new Set(req.body.items.map((item: { wasteType: string }) => item.wasteType)).size !== req.body.items.length)
      throw new ApiError(422, 'VALIDATION_ERROR', 'Each waste stream may only be selected once.');
    if (req.body.scheduledDate <= todayInCairo())
      throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a future pickup date.', { field: 'scheduledDate' });
    const row = await database().$transaction(async (tx) => {
      await lockCustomer(tx, customer.id);
      const { subscription, pkg } = await activePlan(tx, customer.id);
      if (!isAllowedPickupDate(pkg, req.body.scheduledDate))
        throw new ApiError(400, 'VALIDATION_ERROR', 'Choose one of the pickup weekdays included in the package.',
          { field: 'scheduledDate', allowedWeekdays: pkg.pickupWeekdays });
      await ensureWeeklySpace(tx, customer.id, pkg, req.body.scheduledDate, false);
      return createPickup(tx, customer, subscription, { ...req.body, address: customer.address!, city: customer.city! }, identity(res.locals));
    }, { maxWait: 30_000, timeout: 30_000 });
    await notifyPickup(row, 'requested', identity(res.locals));
    res.status(201).json({ data: pickupDto(row) });
  });
  router.get('/pickups/:id', async (req, res) => {
    const customer = await customerForUser(identity(res.locals).id);
    const row = await database().pickup.findFirst({ where: { id: paramId(req), customerId: customer.id }, include }) ?? missing('Pickup');
    res.json({ data: pickupDto(row) });
  });
  router.post('/pickups/:id/cancel', validateBody(pickupActionInputSchema), async (req, res) => {
    const customer = await customerForUser(identity(res.locals).id);
    const row = await actionOnPickup(paramId(req), identity(res.locals), 'cancel', req.body, customer.id);
    await notifyPickup(row, 'cancelled', identity(res.locals));
    res.json({ data: pickupDto(row) });
  });
  return router;
}

export function createAdminPickupsRouter() {
  const router = Router();
  router.post('/pickups/:id/collect', validateBody(collectPickupInputSchema), async (req, res) => {
    const collectedAt = req.body.collectedAt ? new Date(req.body.collectedAt) : new Date();
    if (collectedAt.getTime() > Date.now())
      throw new ApiError(400, 'VALIDATION_ERROR', 'Collection date and time cannot be in the future.', { field: 'collectedAt' });
    const row = await database().$transaction(async (tx) => {
      const original = await tx.pickup.findUnique({ where: { id: paramId(req) }, select: { customerId: true } }) ?? missing('Pickup');
      await lockCustomer(tx, original.customerId);
      const current = await tx.pickup.findUnique({ where: { id: paramId(req) }, include }) ?? missing('Pickup');
      const collected = await transitionAndSave(tx, current, 'collect', req.body, identity(res.locals), collectedAt);
      const customer = await tx.customer.findUnique({ where: { id: current.customerId } }) ?? missing('Customer');
      const year = Number(todayInCairo(collectedAt).slice(0, 4));
      const counter = await tx.counter.upsert({ where: { key_year: { key: 'manifest', year } },
        create: { key: 'manifest', year, value: 1 }, update: { value: { increment: 1 } } });
      const manifestNumber = nextManifestNumber(counter.value - 1, year);
      const totalKg = collected.items.reduce((sum, item) => sum.plus(item.actualKg ?? 0), new Prisma.Decimal(0));
      await tx.manifest.create({ data: {
        manifestNumber, verifyCode: randomBytes(24).toString('hex'), pickupId: current.id,
        customerId: customer.id, facilityName: customer.facilityName, totalKg,
        collectedBy: req.body.collectedBy?.trim() || null, collectedAt,
        items: { create: collected.items.map((item) => ({ wasteType: item.wasteType, actualKg: item.actualKg! })) },
      } });
      return collected;
    }, { maxWait: 30_000, timeout: 30_000 });
    await notifyPickup(row, 'collected', identity(res.locals));
    res.json({ data: pickupDto(row) });
  });
  router.post('/pickups/:id/complete', validateBody(pickupActionInputSchema), async (req, res) => {
    if (!await database().manifest.findUnique({ where: { pickupId: paramId(req) }, select: { id: true } }))
      throw new ApiError(409, 'INVALID_TRANSITION', 'A collection manifest is required before completing a pickup.');
    const row = await actionOnPickup(paramId(req), identity(res.locals), 'complete', req.body);
    await notifyPickup(row, 'completed', identity(res.locals));
    res.json({ data: pickupDto(row) });
  });
  router.get('/pickups', async (_req, res) => {
    const rows = await database().pickup.findMany({ include, orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(pickupDto) });
  });
  router.post('/pickups', validateBody(createAdminPickupInputSchema), async (req, res) => {
    if (req.body.scheduledDate < todayInCairo())
      throw new ApiError(400, 'VALIDATION_ERROR', 'Choose today or a future date.', { field: 'scheduledDate' });
    const row = await database().$transaction(async (tx) => {
      await lockCustomer(tx, req.body.customerId);
      const customer = await tx.customer.findUniqueOrThrow({ where: { id: req.body.customerId } });
      const { subscription, pkg } = await activePlan(tx, customer.id);
      await ensureWeeklySpace(tx, customer.id, pkg, req.body.scheduledDate, true);
      return createPickup(tx, customer, subscription, req.body, identity(res.locals), req.body.confirmed);
    }, { maxWait: 30_000, timeout: 30_000 });
    await notifyPickup(row, row.status === 'scheduled' ? 'scheduled' : 'requested', identity(res.locals));
    res.status(201).json({ data: pickupDto(row) });
  });
  router.get('/pickups/:id', async (req, res) => {
    const row = await database().pickup.findUnique({ where: { id: paramId(req) }, include }) ?? missing('Pickup');
    res.json({ data: pickupDto(row) });
  });
  router.get('/pickups/:id/notes', async (req, res) => {
    if (!await database().pickup.findUnique({ where: { id: paramId(req) }, select: { id: true } })) missing('Pickup');
    const rows = await database().pickupNote.findMany({ where: { pickupId: paramId(req) }, orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(noteDto) });
  });
  router.post('/pickups/:id/notes', validateBody(createPickupNoteInputSchema), async (req, res) => {
    if (!await database().pickup.findUnique({ where: { id: paramId(req) }, select: { id: true } })) missing('Pickup');
    const admin = identity(res.locals);
    const row = await database().pickupNote.create({ data: { pickupId: paramId(req), text: req.body.text,
      authorId: admin.id, authorName: admin.user.name } });
    res.status(201).json({ data: noteDto(row) });
  });
  const actions = {
    schedule: adminSchedulePickupInputSchema,
    miss: adminMissPickupInputSchema,
    reschedule: adminReschedulePickupInputSchema,
    cancel: adminCancelPickupInputSchema,
  } as const;
  for (const [action, schema] of Object.entries(actions)) {
    router.post(`/pickups/:id/${action}`, validateBody(schema), async (req, res) => {
      const row = await actionOnPickup(paramId(req), identity(res.locals), action as PickupAction, req.body);
      await notifyPickup(row, action === 'schedule' ? 'scheduled' : action === 'reschedule' ? 'rescheduled' : action === 'miss' ? 'missed' : 'cancelled', identity(res.locals));
      res.json({ data: pickupDto(row) });
    });
  }
  return router;
}
