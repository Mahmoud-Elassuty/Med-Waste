import { Router, type Request } from 'express';
import type { Customer, Package, Subscription, SubscriptionEvent, CustomerNote, User, Prisma } from '@prisma/client';
import { Prisma as PrismaRuntime } from '@prisma/client';
import {
  DEFAULT_ADMIN_SETTINGS, todayInCairo,
  adminAccountPatchInputSchema, adminPackagePatchInputSchema, adminSettingsInputSchema,
  adminSettingsSchema, adminSubscriptionActivateInputSchema, adminSubscriptionCancelInputSchema,
  adminSubscriptionChangePackageInputSchema, adminSubscriptionExpireInputSchema,
  adminSubscriptionExtendInputSchema, applyAdminPackagePatch, chooseSubscriptionInputSchema,
  createCustomerNoteInputSchema, customerNoteSchema, customerSchema, customerSettingsSchema,
  packageSchema, patchProfileInputSchema, subscriptionEventSchema, subscriptionSchema, userSchema,
} from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import { adminAuth } from '../auth/supabase.js';
import type { Identity } from '../auth/identity.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import { createCustomerNotificationSafely } from '../services/customerNotifications.js';
import { stripeMode } from '../services/stripe.js';

function database() {
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  return db;
}
const identity = (locals: Record<string, unknown>) => locals.identity as Identity;
const missing = (name: string): never => { throw new ApiError(404, 'NOT_FOUND', `${name} was not found.`); };
const invalid = (message: string): never => { throw new ApiError(409, 'INVALID_TRANSITION', message); };
const dateStart = (date: string) => new Date(`${date}T00:00:00.000Z`);
const dateOnly = (date: Date) => date.toISOString().slice(0, 10);
const paramId = (req: Request) => String(req.params.id ?? '');
function addCalendarMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return dateOnly(target);
}

export function packageDto(value: Package) {
  return packageSchema.parse({ ...value, includedKgPerMonth: value.includedKgPerMonth.toNumber(),
    priceMonthlyPiasters: Number(value.priceMonthlyPiasters),
    overagePricePerKgPiasters: Number(value.overagePricePerKgPiasters),
    extraPickupPricePiasters: Number(value.extraPickupPricePiasters),
    description: value.description ?? undefined, audience: value.audience ?? undefined });
}
export function customerDto(value: Customer) {
  return customerSchema.parse({ ...value, lastSignInAt: value.lastSignInAt?.toISOString() ?? null,
    createdAt: value.createdAt.toISOString(), updatedAt: value.updatedAt.toISOString() });
}
export function subscriptionDto(value: Subscription, currentPackage?: Package) {
  return subscriptionSchema.parse({ id: value.id, customerId: value.customerId, packageId: value.packageId,
    status: value.status, currentPeriodStart: value.currentPeriodStart?.toISOString() ?? null,
    currentPeriodEnd: value.currentPeriodEnd?.toISOString() ?? null, requestedAt: value.requestedAt?.toISOString() ?? null,
    cancelReason: value.cancelReason, createdAt: value.createdAt.toISOString(), updatedAt: value.updatedAt.toISOString(),
    ...(currentPackage && !currentPackage.isActive ? { currentPackage: packageDto(currentPackage) } : {}) });
}
function noteDto(value: CustomerNote) { return customerNoteSchema.parse({ ...value, createdAt: value.createdAt.toISOString() }); }
export function eventDto(value: SubscriptionEvent) { return subscriptionEventSchema.parse({ ...value, createdAt: value.createdAt.toISOString() }); }
function userDto(value: User) {
  return userSchema.parse({ ...value, customerId: null, lastSignInAt: value.lastSignInAt?.toISOString() ?? null,
    createdAt: value.createdAt.toISOString(), updatedAt: value.updatedAt.toISOString() });
}
async function customerForUser(userId: string) {
  return await database().customer.findUnique({ where: { userId } }) ?? missing('Customer profile');
}
async function requireCustomer(id: string, tx: Prisma.TransactionClient) {
  return await tx.customer.findUnique({ where: { id } }) ?? missing('Customer');
}
async function requirePackage(id: string, tx: Prisma.TransactionClient) {
  const pkg = await tx.package.findUnique({ where: { id } });
  return pkg?.isActive ? pkg : missing('Subscription plan');
}
async function settings() {
  return await database().adminSettings.findUnique({ where: { id: DEFAULT_ADMIN_SETTINGS.id } }) ?? DEFAULT_ADMIN_SETTINGS;
}
async function updateProfile(customer: Customer, input: Record<string, unknown>) {
  const db = database();
  const oldEmail = customer.email;
  const newEmail = typeof input.email === 'string' ? input.email.toLowerCase() : oldEmail;
  if (newEmail !== oldEmail) {
    if (await db.user.findUnique({ where: { email: newEmail } }))
      throw new ApiError(409, 'VALIDATION_ERROR', 'An account with this email already exists.', { field: 'email' });
    const { error } = await adminAuth().auth.admin.updateUserById(customer.userId, { email: newEmail, email_confirm: true });
    if (error) throw new ApiError(409, 'VALIDATION_ERROR', 'Could not update the account email.', { field: 'email' });
  }
  try {
    return await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: customer.userId }, data: {
        ...(input.contactName !== undefined ? { name: input.contactName as string } : {}),
        ...(input.phone !== undefined ? { phone: input.phone as string } : {}), email: newEmail,
      } });
      return tx.customer.update({ where: { id: customer.id }, data: { ...input, email: newEmail } });
    });
  } catch (error) {
    if (newEmail !== oldEmail) await adminAuth().auth.admin.updateUserById(customer.userId, { email: oldEmail, email_confirm: true });
    throw error;
  }
}

export function createPackagesRouter() {
  const router = Router();
  router.get('/', async (_req, res) => {
    const rows = await database().package.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
    res.json({ data: rows.map(packageDto) });
  });
  return router;
}

export function createCustomerRouter() {
  const router = Router();
  router.get('/profile', async (_req, res) => res.json({ data: customerDto(await customerForUser(identity(res.locals).id)) }));
  router.patch('/profile', validateBody(patchProfileInputSchema), async (req, res) => {
    const customer = await customerForUser(identity(res.locals).id);
    res.json({ data: customerDto(await updateProfile(customer, req.body)) });
  });
  router.get('/settings', async (_req, res) => res.json({ data: customerSettingsSchema.parse({ renewalWindowDays: (await settings()).renewalWindowDays }) }));
  router.get('/subscription', async (_req, res) => {
    const customer = await customerForUser(identity(res.locals).id);
    const row = await database().subscription.findUnique({ where: { customerId: customer.id }, include: { package: true } });
    res.json({ data: row ? subscriptionDto(row, row.package) : null });
  });
  router.post('/subscription', validateBody(chooseSubscriptionInputSchema), async (req, res) => {
    if (stripeMode() !== 'unconfigured') throw new ApiError(409, 'VALIDATION_ERROR', 'Use secure Stripe Checkout to request a plan.');
    const customer = await customerForUser(identity(res.locals).id);
    const row = await database().$transaction(async (tx) => {
      await requirePackage(req.body.packageId, tx);
      const current = await tx.subscription.findUnique({ where: { customerId: customer.id } });
      if (current?.status === 'active') invalid('An active subscription must be changed by an administrator.');
      return tx.subscription.upsert({ where: { customerId: customer.id }, create: {
        customerId: customer.id, packageId: req.body.packageId, status: 'pending', requestedAt: new Date(), checkoutMode: 'simulated',
      }, update: { packageId: req.body.packageId, status: 'pending', requestedAt: new Date(),
        currentPeriodStart: null, currentPeriodEnd: null, cancelReason: null, checkoutMode: 'simulated' } });
    });
    res.status(201).json({ data: subscriptionDto(row) });
  });
  return router;
}

type Action = 'activate' | 'extend' | 'change-package' | 'cancel' | 'expire';
async function mutateSubscription(customerId: string, action: Action, input: Record<string, unknown>, actor: Identity) {
  return database().$transaction(async (tx) => {
    await requireCustomer(customerId, tx);
    const current = await tx.subscription.findUnique({ where: { customerId } });
    if (!current && action !== 'activate') missing('Subscription');
    let data: Prisma.SubscriptionUncheckedCreateInput | Prisma.SubscriptionUncheckedUpdateInput;
    let eventType: SubscriptionEvent['type'];
    let packageId = current?.packageId;
    if (action === 'activate') {
      const pkg = await requirePackage(input.packageId as string, tx);
      if (current?.status === 'active') invalid('This subscription is already active.');
      packageId = pkg.id;
      data = { packageId, status: 'active', currentPeriodStart: dateStart(input.startDate as string),
        currentPeriodEnd: dateStart(input.endDate as string), cancelReason: null };
      eventType = current && current.status !== 'pending' ? 'reactivated' : 'activated';
    } else if (action === 'extend') {
      if (!current || !['active', 'expired'].includes(current.status) || !current.currentPeriodStart || !current.currentPeriodEnd)
        invalid('Only an active or expired subscription can be extended.');
      const oldEnd = dateOnly(current!.currentPeriodEnd!);
      const end = typeof input.months === 'number' ? addCalendarMonths(oldEnd, input.months) : input.endDate as string;
      if (end <= oldEnd || end <= dateOnly(current!.currentPeriodStart!)) invalid('The new end date must be after the current end date.');
      data = { currentPeriodEnd: dateStart(end) }; eventType = 'extended';
    } else if (action === 'change-package') {
      const pkg = await requirePackage(input.packageId as string, tx);
      packageId = pkg.id; data = { packageId, ...(current?.status !== 'cancelled' ? { cancelReason: null } : {}) };
      eventType = 'package_changed';
    } else if (action === 'cancel') {
      if (!current || !['pending', 'active'].includes(current.status)) invalid('Only pending or active subscriptions can be cancelled.');
      data = { status: 'cancelled', cancelReason: (input.reason as string | undefined) || null }; eventType = 'cancelled';
    } else {
      if (!current || current.status !== 'active') invalid('Only an active subscription can be expired.');
      const today = todayInCairo();
      if (current!.currentPeriodStart && today <= dateOnly(current!.currentPeriodStart)) invalid('The subscription period has not started.');
      data = { status: 'expired', currentPeriodEnd: dateStart(today) }; eventType = 'expired';
    }
    let row: Subscription;
    if (current) {
      const changed = await tx.subscription.updateMany({ where: { id: current.id, updatedAt: current.updatedAt }, data });
      if (changed.count !== 1) invalid('Subscription changed. Please reload and try again.');
      row = await tx.subscription.findUniqueOrThrow({ where: { id: current.id } });
    } else {
      row = await tx.subscription.create({ data: { customerId, packageId: packageId!, status: 'active',
        currentPeriodStart: dateStart(input.startDate as string), currentPeriodEnd: dateStart(input.endDate as string), checkoutMode: 'simulated' } });
    }
    await tx.subscriptionEvent.create({ data: { subscriptionId: row.id, customerId, type: eventType,
      packageId: row.packageId, actorId: actor.id, actorName: actor.user.name } });
    return row;
  }, { isolationLevel: PrismaRuntime.TransactionIsolationLevel.Serializable });
}

export function createAdminSubscriptionsRouter() {
  const router = Router();
  router.get('/settings', async (_req, res) => res.json({ data: adminSettingsSchema.parse(await settings()) }));
  router.put('/settings', validateBody(adminSettingsInputSchema), async (req, res) => {
    const row = await database().adminSettings.upsert({ where: { id: DEFAULT_ADMIN_SETTINGS.id },
      create: { id: DEFAULT_ADMIN_SETTINGS.id, ...req.body }, update: req.body });
    res.json({ data: adminSettingsSchema.parse(row) });
  });
  router.patch('/account', validateBody(adminAccountPatchInputSchema), async (req, res) => {
    const row = await database().user.update({ where: { id: identity(res.locals).id }, data: { name: req.body.name } });
    res.json({ data: userDto(row) });
  });
  router.get('/packages', async (_req, res) => {
    const rows = await database().package.findMany({ orderBy: { sortOrder: 'asc' } });
    res.json({ data: rows.map(packageDto) });
  });
  router.patch('/packages/:id', validateBody(adminPackagePatchInputSchema), async (req, res) => {
    const row = await database().$transaction(async (tx) => {
      const all = await tx.package.findMany({ orderBy: { sortOrder: 'asc' } });
      if (!all.some((item) => item.id === paramId(req))) missing('Package');
      let updated;
      try { updated = applyAdminPackagePatch(all.map(packageDto), paramId(req), req.body); }
      catch { throw new ApiError(422, 'VALIDATION_ERROR', 'The package details are invalid.'); }
      if (req.body.isPopular) await tx.package.updateMany({ where: { id: { not: paramId(req) } }, data: { isPopular: false } });
      return tx.package.update({ where: { id: paramId(req) }, data: {
        ...req.body, ...(updated.find((item) => item.id === paramId(req))?.isPopular === false ? { isPopular: false } : {}),
      } });
    }, { isolationLevel: PrismaRuntime.TransactionIsolationLevel.Serializable });
    res.json({ data: packageDto(row) });
  });
  router.get('/customers', async (_req, res) => {
    const rows = await database().customer.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(customerDto) });
  });
  router.get('/customer-subscriptions', async (_req, res) => {
    const rows = await database().subscription.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map((row) => subscriptionDto(row)) });
  });
  router.get('/customers/:id', async (req, res) => {
    const row = await database().customer.findUnique({ where: { id: paramId(req) } }) ?? missing('Customer');
    res.json({ data: customerDto(row) });
  });
  router.patch('/customers/:id', validateBody(patchProfileInputSchema), async (req, res) => {
    const row = await database().customer.findUnique({ where: { id: paramId(req) } }) ?? missing('Customer');
    res.json({ data: customerDto(await updateProfile(row, req.body)) });
  });
  router.get('/customers/:id/subscription', async (req, res) => {
    const row = await database().customer.findUnique({ where: { id: paramId(req) } }) ?? missing('Customer');
    const subscription = await database().subscription.findUnique({ where: { customerId: row.id } });
    res.json({ data: subscription ? subscriptionDto(subscription) : null });
  });
  router.get('/customers/:id/notes', async (req, res) => {
    const row = await database().customer.findUnique({ where: { id: paramId(req) } }) ?? missing('Customer');
    const notes = await database().customerNote.findMany({ where: { customerId: row.id }, orderBy: { createdAt: 'desc' } });
    res.json({ data: notes.map(noteDto) });
  });
  router.post('/customers/:id/notes', validateBody(createCustomerNoteInputSchema), async (req, res) => {
    const row = await database().customer.findUnique({ where: { id: paramId(req) } }) ?? missing('Customer');
    const admin = identity(res.locals);
    const note = await database().customerNote.create({ data: { customerId: row.id, text: req.body.text,
      authorId: admin.id, authorName: admin.user.name } });
    res.status(201).json({ data: noteDto(note) });
  });
  const actions = {
    activate: adminSubscriptionActivateInputSchema,
    extend: adminSubscriptionExtendInputSchema,
    'change-package': adminSubscriptionChangePackageInputSchema,
    cancel: adminSubscriptionCancelInputSchema,
    expire: adminSubscriptionExpireInputSchema,
  } as const;
  for (const [action, schema] of Object.entries(actions)) {
    router.post(`/customers/:id/subscription/${action}`, validateBody(schema), async (req, res) => {
      const admin = identity(res.locals);
      const row = await mutateSubscription(paramId(req), action as Action, req.body, admin);
      const descriptions: Record<Action, string> = {
        activate: `Your MedWaste subscription is active until ${row.currentPeriodEnd ? dateOnly(row.currentPeriodEnd) : 'the end of its period'}.`,
        extend: `Your MedWaste subscription has been extended until ${row.currentPeriodEnd ? dateOnly(row.currentPeriodEnd) : 'the new end date'}.`,
        'change-package': 'Your MedWaste subscription package has changed. View your dashboard for the current plan.',
        cancel: 'Your MedWaste subscription has been cancelled. Contact the team if you need help.',
        expire: 'Your MedWaste subscription has expired. Contact the team to renew it.',
      };
      await createCustomerNotificationSafely({ customerId: row.customerId, authorId: admin.id, authorName: admin.user.name,
        text: descriptions[action as Action], subject: 'Subscription update', path: '/app/subscription' });
      res.json({ data: subscriptionDto(row) });
    });
  }
  router.get('/customers/:id/subscription/events', async (req, res) => {
    const row = await database().customer.findUnique({ where: { id: paramId(req) } }) ?? missing('Customer');
    const events = await database().subscriptionEvent.findMany({ where: { customerId: row.id }, orderBy: { createdAt: 'desc' } });
    res.json({ data: events.map(eventDto) });
  });
  return router;
}
