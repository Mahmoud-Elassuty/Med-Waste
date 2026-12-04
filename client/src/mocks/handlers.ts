import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  adminCancelPickupInputSchema,
  adminMissPickupInputSchema,
  adminReschedulePickupInputSchema,
  adminSchedulePickupInputSchema,
  adminSubscriptionActivateInputSchema,
  adminSubscriptionCancelInputSchema,
  adminSubscriptionChangePackageInputSchema,
  adminSubscriptionExpireInputSchema,
  adminSubscriptionExtendInputSchema,
  actorFor,
  buildAdminOverview,
  deriveQuietAdminOverviewData,
  adminOverviewSchema,
  adminOrderStatusInputSchema,
  adminPackagePatchInputSchema,
  adminSettingsInputSchema,
  adminSettingsSchema,
  adminAccountPatchInputSchema,
  customerSettingsSchema,
  createInquiryNoteInputSchema,
  inquiryNoteArraySchema,
  inquiryNoteSchema,
  applyAdminPackagePatch,
  adminProductInputSchema,
  adminProductPatchInputSchema,
  adminOrderActionInputSchema,
  deleteProductResponseSchema,
  ORDER_ACTIONS,
  transitionOrder,
  apiErrorSchema,
  canRequestPickup,
  chooseSubscriptionInputSchema,
  changePasswordResponseSchema,
  changePasswordSchema,
  collectPickupInputSchema,
  countPickupsInWeek,
  createAdminPickupInputSchema,
  createPickupNoteInputSchema,
  createCustomerNoteInputSchema,
  createCustomerNotificationInputSchema,
  customerNotificationArraySchema,
  customerNotificationFeedSchema,
  customerNotificationSchema,
  createInquiryInputSchema,
  createGuestOrderInputSchema,
  createOrderInputSchema,
  customerArraySchema,
  customerNoteArraySchema,
  customerNoteSchema,
  customerSchema,
  inquiryArraySchema,
  inquirySchema,
  inquiryStatusInputSchema,
  isAllowedPickupDate,
  loginInputSchema,
  manifestArraySchema,
  nextManifestNumber,
  orderArraySchema,
  orderSchema,
  packageArraySchema,
  packageSchema,
  patchProfileInputSchema,
  pickupActionInputSchema,
  pickupArraySchema,
  pickupNoteArraySchema,
  pickupNoteSchema,
  pickupSchema,
  productArraySchema,
  productSchema,
  publicManifestSchema,
  registerInputSchema,
  requestPickupInputSchema,
  sessionSchema,
  subscriptionSchema,
  subscriptionArraySchema,
  transitionPickup,
  userSchema,
  type ApiErrorCode,
  type Customer,
  type CustomerNote,
  type CustomerNotification,
  type OrderAction,
  type Pickup,
  type PickupActor,
  type PickupNote,
  type Subscription,
  type User,
} from '@medwaste/shared';
import { mockDb, getCustomerByUserId, getSubscriptionForCustomer, resetMockDb } from './db';
import { createDemoManifestPdf } from './manifestPdf';
import {
  activateSubscription, assignSubscription, cancelSubscription, changeSubscriptionPackage,
  expireSubscription, extendSubscription,
} from './subscriptionActivation';
import { isOnOrAfterCairoToday, todayInCairo } from '../lib/admin/pickups';
import { addCalendarDays } from '../lib/calendar';

function delayMockRequest(): Promise<void> {
  if (import.meta.env.MODE === 'test') return Promise.resolve();
  const delay = 150 + Math.floor(Math.random() * 251);
  return new Promise((resolve) => setTimeout(resolve, delay));
}

async function ok<T>(schema: z.ZodType<T>, value: unknown, status = 200): Promise<Response> {
  await delayMockRequest();
  return HttpResponse.json({ data: schema.parse(value) }, { status });
}

async function fail(code: ApiErrorCode, message: string, status: number, details?: unknown): Promise<Response> {
  await delayMockRequest();
  return HttpResponse.json(apiErrorSchema.parse({ code, message, ...(details === undefined ? {} : { details }) }), { status });
}

// Mock-only abuse guard. A production backend must enforce this limit by client identity/IP.
const inquiryTimesByClient = new Map<string, number[]>();

async function parseBody<T>(request: Request, schema: z.ZodType<T>): Promise<T | Response> {
  const payload: unknown = await request.json().catch(() => undefined);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) return fail('VALIDATION_ERROR', 'The request data is invalid.', 400, parsed.error.flatten());
  return parsed.data;
}

function isResponse(value: unknown): value is Response {
  return value instanceof Response;
}

function findUser(userId: string): User | undefined {
  return mockDb.users.find((user) => user.id === userId);
}

async function authorize(request: Request, allowedRoles?: readonly User['role'][]): Promise<User | Response> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const userId = token ? mockDb.sessionTokens.get(token) : undefined;
  const user = userId ? findUser(userId) : undefined;
  if (!user) return fail('UNAUTHORIZED', 'Sign in to continue.', 401);
  if (allowedRoles && !allowedRoles.includes(user.role)) return fail('FORBIDDEN', 'You do not have permission to access this resource.', 403);
  return user;
}

function makeSession(user: User) {
  const token = `mock_${crypto.randomUUID()}`;
  mockDb.sessionTokens.set(token, user.id);
  return sessionSchema.parse({ token, user });
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function updateCustomerAndUser(customer: Customer, values: Partial<Pick<Customer, 'facilityName' | 'contactName' | 'email' | 'phone' | 'address' | 'city'>>): Customer {
  const updatedAt = new Date().toISOString();
  const updated = customerSchema.parse({ ...customer, ...values, updatedAt });
  const index = mockDb.customers.findIndex(({ id }) => id === customer.id);
  mockDb.customers[index] = updated;
  const userIndex = mockDb.users.findIndex(({ id }) => id === customer.userId);
  if (userIndex >= 0) {
    const user = mockDb.users[userIndex]!;
    mockDb.users[userIndex] = userSchema.parse({
      ...user,
      name: updated.contactName,
      email: updated.email,
      phone: updated.phone,
      updatedAt,
    });
    if (user.email !== updated.email) {
      const credential = mockDb.credentials.get(user.email);
      if (credential) {
        mockDb.credentials.delete(user.email);
        mockDb.credentials.set(updated.email, credential);
      }
    }
  }
  return updated;
}

function getOrderOwner(user: User): string {
  return user.customerId ?? user.id;
}

async function validatePickupRequest(customer: Customer, input: { scheduledDate: string; items: Array<{ wasteType: 'infectious' | 'sharps' | 'pathological' | 'pharmaceutical' | 'chemical' | 'general'; estimatedKg: number }>; note?: string }): Promise<{ subscription: Subscription; pkg: (typeof mockDb.packages)[number] } | Response> {
  if (!customer.address?.trim() || !customer.city?.trim()) return fail('VALIDATION_ERROR', 'Add the facility address and city before requesting the first pickup.', 400, { fields: ['address', 'city'] });
  const subscription = getSubscriptionForCustomer(customer.id);
  if (!subscription) return fail('SUBSCRIPTION_REQUIRED', 'Choose a package before requesting a pickup.', 403);
  if (!canRequestPickup(subscription)) return fail('SUBSCRIPTION_REQUIRED', 'An active subscription is required to request a pickup.', 403);
  const pkg = mockDb.packages.find(({ id }) => id === subscription.packageId);
  if (!pkg) return fail('NOT_FOUND', 'The subscribed package was not found.', 404);
  if (!isAllowedPickupDate(pkg, input.scheduledDate)) return fail('VALIDATION_ERROR', 'Choose one of the pickup weekdays included in the package.', 400, { field: 'scheduledDate', allowedWeekdays: pkg.pickupWeekdays });
  if (countPickupsInWeek(mockDb.pickups, customer.id, input.scheduledDate) >= pkg.pickupsPerWeek) return fail('PICKUP_LIMIT_REACHED', 'The package pickup limit for this week has been reached.', 409);
  return { subscription, pkg };
}

function displayActorName(user: User): string {
  return user.role === 'admin' ? user.name : getCustomerByUserId(user.id)?.contactName ?? user.name;
}

function nextAdminAvailableDates(customerId: string, packageInfo: (typeof mockDb.packages)[number], afterDate: string, limit = 3): string[] {
  const available: string[] = [];
  for (let offset = 1; offset <= 84 && available.length < limit; offset += 1) {
    const date = addCalendarDays(afterDate, offset);
    if (isAllowedPickupDate(packageInfo, date) && countPickupsInWeek(mockDb.pickups, customerId, date) < packageInfo.pickupsPerWeek) available.push(date);
  }
  return available;
}

function createPickup(customer: Customer, subscription: Subscription, input: { scheduledDate: string; items: Array<{ wasteType: Pickup['items'][number]['wasteType']; estimatedKg: number }>; note?: string; address?: string; city?: string }, actor: PickupActor, actorName: string): Pickup {
  const now = new Date().toISOString();
  const id = newId('pickup');
  const year = new Date(now).getUTCFullYear();
  const counter = mockDb.counters.pickup[year] ?? 0;
  mockDb.counters.pickup[year] = counter + 1;
  const created = pickupSchema.parse({
    id,
    number: `PU-${year}-${String(counter + 1).padStart(4, '0')}`,
    customerId: customer.id,
    packageId: subscription.packageId,
    subscriptionId: subscription.id,
    status: 'requested',
    scheduledDate: input.scheduledDate,
    ...(input.address === undefined ? {} : { address: input.address }),
    ...(input.city === undefined ? {} : { city: input.city }),
    items: input.items.map((item) => ({ id: newId('pickup-item'), ...item })),
    note: input.note ?? null,
    statusHistory: [{ id: newId('pickup-history'), pickupId: id, from: null, to: 'requested', actor, actorName, actorRole: actor.role, reason: null, note: input.note ?? null, timestamp: now }],
    createdAt: now,
    updatedAt: now,
  });
  mockDb.pickups.push(created);
  return created;
}

function createManifestForPickup(pickup: Pickup, collectedBy?: string): void {
  if (mockDb.manifests.some(({ pickupId }) => pickupId === pickup.id)) return;
  const actualItems = pickup.items.flatMap((item) => item.actualKg === undefined ? [] : [{ id: newId('manifest-item'), wasteType: item.wasteType, actualKg: item.actualKg }]);
  if (actualItems.length !== pickup.items.length) throw new Error('Cannot create a manifest without actual kilograms for every item.');
  const collectedAt = pickup.statusHistory.filter(({ to }) => to === 'collected').at(-1)?.timestamp ?? new Date().toISOString();
  const year = Number(todayInCairo(new Date(collectedAt)).slice(0, 4));
  const counter = mockDb.counters.manifest[year] ?? 0;
  mockDb.counters.manifest[year] = counter + 1;
  mockDb.manifests.push({
    id: newId('manifest'),
    manifestNumber: nextManifestNumber(counter, year),
    verifyCode: `verify_${crypto.randomUUID().replaceAll('-', '')}`,
    pickupId: pickup.id,
    customerId: pickup.customerId,
    items: actualItems,
    totalKg: actualItems.reduce((total, item) => total + item.actualKg, 0),
    collectedBy: collectedBy?.trim() || null,
    collectedAt,
    createdAt: collectedAt,
  });
}

async function transitionAndSave(pickup: Pickup, action: Parameters<typeof transitionPickup>[1], actor: PickupActor, input: Parameters<typeof transitionPickup>[3] = {}, actorName = actor.role === 'admin' ? 'Admin' : 'Customer', now = new Date()): Promise<Pickup | Response> {
  const transition = transitionPickup(pickup, action, actor, input, now, actorName);
  if (!transition.ok) return await fail('INVALID_TRANSITION', transition.error.message, 409, transition.error.details);
  const index = mockDb.pickups.findIndex(({ id }) => id === pickup.id);
  mockDb.pickups[index] = transition.pickup;
  if (transition.pickup.status === 'collected') createManifestForPickup(transition.pickup, action === 'collect' ? (input as { collectedBy?: string }).collectedBy : undefined);
  return transition.pickup;
}

function applyOrderAction(id: unknown, action: OrderAction, user: User, note?: string): Promise<Response> {
  const order = mockDb.orders.find((entry) => entry.id === id);
  if (!order) return fail('NOT_FOUND', 'Order was not found.', 404);
  const timestamp = new Date().toISOString();
  const result = transitionOrder(order, { type: action, timestamp, historyId: newId('order-history'), note }, { id: user.id, role: user.role, name: user.name });
  if (!result.ok) return fail(result.error.code, result.error.message, 409);
  // Validate all replacements before committing either stock or order. Deleted catalog items stay deleted.
  const updated = orderSchema.parse(result.order);
  const restored = new Map<string, number>();
  if (action === 'cancel') order.items.forEach((item) => restored.set(item.productId, (restored.get(item.productId) ?? 0) + item.quantity));
  const products = mockDb.products.map((product) => restored.has(product.id)
    ? productSchema.parse({ ...product, stock: product.stock + restored.get(product.id)!, updatedAt: timestamp }) : product);
  mockDb.products = products;
  mockDb.orders[mockDb.orders.findIndex((entry) => entry.id === order.id)] = updated;
  return ok(orderSchema, updated);
}

export const handlers = [
  http.get('/api/payments/config', () => ok(z.object({ mode: z.literal('unconfigured'), enabled: z.literal(false) }), { mode: 'unconfigured', enabled: false })),
  // Authentication: mock tokens and passwords are intentionally development-only.
  http.post('/api/auth/refresh', () => fail('UNAUTHORIZED', 'Please sign in again.', 401)),
  http.post('/api/auth/register', async ({ request }) => {
    const input = await parseBody(request, registerInputSchema);
    if (isResponse(input)) return input;
    if (mockDb.credentials.has(input.email)) return fail('VALIDATION_ERROR', 'An account with this email already exists.', 409, { field: 'email' });
    const now = new Date().toISOString();
    const customerId = newId('customer');
    const user = userSchema.parse({ id: newId('user'), name: input.contactName, email: input.email, phone: input.phone, role: 'customer', customerId, createdAt: now, updatedAt: now });
    const customer = customerSchema.parse({ id: customerId, userId: user.id, facilityName: input.facilityName, contactName: input.contactName, email: input.email, phone: input.phone, address: null, city: null, createdAt: now, updatedAt: now });
    mockDb.users.push(user);
    mockDb.customers.push(customer);
    mockDb.credentials.set(user.email, { userId: user.id, password: input.password });
    return ok(sessionSchema, makeSession(user), 201);
  }),

  http.post('/api/auth/login', async ({ request }) => {
    const input = await parseBody(request, loginInputSchema);
    if (isResponse(input)) return input;
    const credential = mockDb.credentials.get(input.email);
    const user = credential && credential.password === input.password ? findUser(credential.userId) : undefined;
    if (!user) return fail('UNAUTHORIZED', 'The email or password is incorrect.', 401);
    const lastSignInAt = new Date().toISOString();
    const signedInUser = userSchema.parse({ ...user, lastSignInAt });
    const userIndex = mockDb.users.findIndex(({ id }) => id === user.id);
    if (userIndex >= 0) mockDb.users[userIndex] = signedInUser;
    const customerIndex = mockDb.customers.findIndex(({ userId }) => userId === user.id);
    if (customerIndex >= 0) {
      const customer = mockDb.customers[customerIndex]!;
      mockDb.customers[customerIndex] = customerSchema.parse({ ...customer, lastSignInAt });
    }
    return ok(sessionSchema, makeSession(signedInUser));
  }),

  // Mock-only password changes update the in-memory demo credential; production stores must never persist plaintext passwords.
  http.post('/api/auth/change-password', async ({ request }) => {
    const user = await authorize(request);
    if (isResponse(user)) return user;
    const input = await parseBody(request, changePasswordSchema);
    if (isResponse(input)) return input;
    const credential = mockDb.credentials.get(user.email);
    if (!credential || credential.password !== input.currentPassword) {
      return fail('INVALID_CREDENTIALS', 'The current password is incorrect.', 401);
    }
    mockDb.credentials.set(user.email, { ...credential, password: input.newPassword });
    return ok(changePasswordResponseSchema, { changed: true });
  }),

  http.post('/api/auth/logout', async ({ request }) => {
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (token) mockDb.sessionTokens.delete(token);
    return ok(z.object({ ok: z.literal(true) }).strict(), { ok: true });
  }),

  http.get('/api/auth/me', async ({ request }) => {
    const user = await authorize(request);
    return isResponse(user) ? user : ok(userSchema, user);
  }),

  // Public catalog, inquiries, and manifest verification.
  http.get('/api/packages', async () => ok(packageArraySchema, mockDb.packages.filter(({ isActive }) => isActive))),
  http.get('/api/products', async ({ request }) => {
    const url = new URL(request.url);
    const featured = url.searchParams.get('featured');
    const limitResult = z.coerce.number().int().positive().max(100).safeParse(url.searchParams.get('limit') ?? 100);
    if (!limitResult.success || (featured !== null && featured !== 'true' && featured !== 'false')) return fail('VALIDATION_ERROR', 'The product filter is invalid.', 400);
    let products = mockDb.products.filter(({ isActive }) => isActive);
    if (featured === 'true') products = products.filter(({ isFeatured }) => isFeatured);
    return ok(productArraySchema, products.slice(0, limitResult.data));
  }),

  http.post('/api/inquiries', async ({ request }) => {
    const input = await parseBody(request, createInquiryInputSchema);
    if (isResponse(input)) return input;
    const nowMs = Date.now();
    const clientKey = request.headers.get('x-forwarded-for')
      ?? request.headers.get('authorization')
      ?? request.headers.get('user-agent')
      ?? 'mock-client';
    const recent = (inquiryTimesByClient.get(clientKey) ?? []).filter((time) => nowMs - time < 10 * 60 * 1000);
    if (recent.length >= 5) return fail('RATE_LIMITED', 'Too many messages. Please try again in a few minutes.', 429);
    recent.push(nowMs);
    inquiryTimesByClient.set(clientKey, recent);
    const now = new Date().toISOString();
    const subject = input.subject ?? input.message.split(/\r?\n/)[0]?.slice(0, 200) ?? 'General inquiry';
    const inquiry = inquirySchema.parse({ id: newId('inquiry'), ...input, facility: input.facility ?? null, subject, type: input.type ?? 'contact', status: 'new', handledBy: null, createdAt: now, updatedAt: now });
    mockDb.inquiries.push(inquiry);
    return ok(inquirySchema, inquiry, 201);
  }),

  http.get('/api/manifests/verify/:code', async ({ params }) => {
    const normalize = (code: string) => code.trim().replace(/\s+/g, '').toUpperCase();
    const manifest = mockDb.manifests.find(({ verifyCode }) => normalize(verifyCode) === normalize(String(params.code ?? '')));
    if (!manifest) return fail('NOT_FOUND', 'Manifest verification code was not found.', 404);
    const customer = mockDb.customers.find(({ id }) => id === manifest.customerId);
    return ok(publicManifestSchema, {
      manifestNumber: manifest.manifestNumber,
      issuedAt: manifest.createdAt,
      facilityName: customer?.facilityName ?? 'Facility',
      items: manifest.items.map(({ wasteType, actualKg }) => ({ wasteType, recordedKg: actualKg })),
      totalKg: manifest.totalKg,
      issuedBy: 'MedWaste',
    });
  }),

  // Customer profile and subscription.
  http.get('/api/me/profile', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const customer = user.customerId ? mockDb.customers.find(({ id }) => id === user.customerId) : undefined;
    return customer ? ok(customerSchema, customer) : fail('NOT_FOUND', 'Customer profile was not found.', 404);
  }),

  http.patch('/api/me/profile', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, patchProfileInputSchema);
    if (isResponse(input)) return input;
    const customer = user.customerId ? mockDb.customers.find(({ id }) => id === user.customerId) : undefined;
    if (!customer) return fail('NOT_FOUND', 'Customer profile was not found.', 404);
    if (input.email && mockDb.credentials.has(input.email) && input.email !== customer.email) return fail('VALIDATION_ERROR', 'An account with this email already exists.', 409, { field: 'email' });
    return ok(customerSchema, updateCustomerAndUser(customer, input));
  }),

  http.get('/api/me/subscription', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const customer = user.customerId ? mockDb.customers.find(({ id }) => id === user.customerId) : undefined;
    if (!customer) return fail('NOT_FOUND', 'Customer profile was not found.', 404);
    const subscription = getSubscriptionForCustomer(customer.id) ?? null;
    const currentPackage = subscription && mockDb.packages.find(({ id, code }) => id === subscription.packageId || code === subscription.packageId);
    return ok(subscriptionSchema.nullable(), subscription && currentPackage && !currentPackage.isActive ? { ...subscription, currentPackage } : subscription);
  }),

  http.post('/api/me/subscription', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, chooseSubscriptionInputSchema);
    if (isResponse(input)) return input;
    const customer = user.customerId ? mockDb.customers.find(({ id }) => id === user.customerId) : undefined;
    const pkg = mockDb.packages.find(({ id }) => id === input.packageId);
    if (!customer) return fail('NOT_FOUND', 'Customer profile was not found.', 404);
    if (!pkg || !pkg.isActive) return fail('NOT_FOUND', 'The selected package was not found.', 404);
    const now = new Date().toISOString();
    const existing = getSubscriptionForCustomer(customer.id);
    const subscription = subscriptionSchema.parse({
      ...(existing ? existing : { id: newId('subscription'), customerId: customer.id, createdAt: now }),
      packageId: pkg.id, status: 'pending', currentPeriodStart: null, currentPeriodEnd: null, requestedAt: now, cancelReason: null, updatedAt: now,
    });
    const index = mockDb.subscriptions.findIndex(({ customerId }) => customerId === customer.id);
    if (index < 0) mockDb.subscriptions.push(subscription);
    else mockDb.subscriptions[index] = subscription;
    return ok(subscriptionSchema, subscription, 201);
  }),

  // Customer pickups, manifests, and orders.
  http.get('/api/me/pickups', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    return ok(pickupArraySchema, mockDb.pickups.filter(({ customerId }) => customerId === user.customerId));
  }),

  http.post('/api/me/pickups', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, requestPickupInputSchema);
    if (isResponse(input)) return input;
    const customer = user.customerId ? mockDb.customers.find(({ id }) => id === user.customerId) : undefined;
    if (!customer) return fail('NOT_FOUND', 'Customer profile was not found.', 404);
    const validation = await validatePickupRequest(customer, input);
    if (isResponse(validation)) return validation;
    return ok(pickupSchema, createPickup(customer, validation.subscription, input, actorFor(user.id, user.role), displayActorName(user)), 201);
  }),

  http.get('/api/me/pickups/:id', async ({ request, params }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const pickup = mockDb.pickups.find(({ id, customerId }) => id === params.id && customerId === user.customerId);
    return pickup ? ok(pickupSchema, pickup) : fail('NOT_FOUND', 'Pickup was not found.', 404);
  }),

  http.post('/api/me/pickups/:id/cancel', async ({ request, params }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const body = await parseBody(request, pickupActionInputSchema);
    if (isResponse(body)) return body;
    const pickup = mockDb.pickups.find(({ id, customerId }) => id === params.id && customerId === user.customerId);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    const updated = await transitionAndSave(pickup, 'cancel', actorFor(user.id, user.role), body, displayActorName(user));
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.get('/api/me/manifests', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const customerId = user.customerId;
    return ok(manifestArraySchema, mockDb.manifests.filter(({ customerId: owner }) => owner === customerId));
  }),

  http.get('/api/me/manifests/:number/pdf', async ({ request, params }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const manifest = mockDb.manifests.find(({ manifestNumber, customerId }) => manifestNumber === params.number && customerId === user.customerId);
    if (!manifest) return fail('NOT_FOUND', 'Manifest was not found.', 404);
    const facility = mockDb.customers.find(({ id }) => id === manifest.customerId)?.facilityName ?? 'Facility';
    const pdf = await createDemoManifestPdf(manifest, facility);
    return new HttpResponse(new Uint8Array(pdf).buffer, {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${manifest.manifestNumber}.pdf"` },
    });
  }),

  http.get('/api/me/orders', async ({ request }) => {
    const user = await authorize(request);
    if (isResponse(user)) return user;
    return ok(orderArraySchema, mockDb.orders.filter(({ customerId }) => customerId === getOrderOwner(user)));
  }),

  http.post('/api/me/orders', async ({ request }) => {
    const user = await authorize(request);
    if (isResponse(user)) return user;
    const input = await parseBody(request, createOrderInputSchema);
    if (isResponse(input)) return input;
    const aggregated = new Map<string, number>();
    input.items.forEach(({ productId, quantity }) => aggregated.set(productId, (aggregated.get(productId) ?? 0) + quantity));
    const products = [...aggregated.entries()].map(([productId, quantity]) => ({ product: mockDb.products.find(({ id, isActive }) => id === productId && isActive), quantity }));
    if (products.some(({ product }) => !product)) return fail('NOT_FOUND', 'One or more products were not found.', 404);
    if (products.some(({ product, quantity }) => product!.stock < quantity)) return fail('VALIDATION_ERROR', 'There is not enough stock for one or more products.', 409, { code: 'INSUFFICIENT_STOCK' });
    const orderItems = products.map(({ product, quantity }) => ({ id: newId('order-item'), productId: product!.id, sku: product!.sku, name: product!.name, unitPricePiasters: product!.pricePiasters, quantity }));
    const totalPiasters = orderItems.reduce((total, item) => total + item.unitPricePiasters * item.quantity, 0);
    if (!Number.isSafeInteger(totalPiasters)) return fail('VALIDATION_ERROR', 'The order total exceeds the supported range.', 400);
    // All product availability checks happen before any stock mutation.
    products.forEach(({ product, quantity }) => {
      const index = mockDb.products.findIndex(({ id }) => id === product!.id);
      mockDb.products[index] = productSchema.parse({ ...product, stock: product!.stock - quantity, updatedAt: new Date().toISOString() });
    });
    const year = new Date().getUTCFullYear();
    const orderCounter = mockDb.counters.order[year] ?? 0;
    mockDb.counters.order[year] = orderCounter + 1;
    const now = new Date().toISOString();
    const orderId = newId('order');
    const order = orderSchema.parse({
      id: orderId, number: `ORD-${year}-${String(orderCounter + 1).padStart(4, '0')}`, code: `OR-${year}-${String(orderCounter + 1).padStart(6, '0')}`,
      customerId: getOrderOwner(user), items: orderItems, totalPiasters, status: 'placed',
      shippingAddress: input.shippingAddress, city: input.city, ...(input.notes ? { notes: input.notes } : {}),
      statusHistory: [{ id: newId('order-history'), orderId, from: null, to: 'placed', actor: { id: user.id, role: user.role }, actorName: user.name, note: null, timestamp: now }],
      createdAt: now, updatedAt: now,
    });
    mockDb.orders.push(order);
    return ok(orderSchema, order, 201);
  }),

  // Mock-only guest product checkout. A production API must add its own abuse controls and persistence rules.
  http.post('/api/guest/orders', async ({ request }) => {
    const input = await parseBody(request, createGuestOrderInputSchema);
    if (isResponse(input)) return input;
    const aggregated = new Map<string, number>();
    input.items.forEach(({ productId, quantity }) => aggregated.set(productId, (aggregated.get(productId) ?? 0) + quantity));
    const products = [...aggregated.entries()].map(([productId, quantity]) => ({ product: mockDb.products.find(({ id, isActive }) => id === productId && isActive), quantity }));
    if (products.some(({ product }) => !product)) return fail('NOT_FOUND', 'One or more products were not found.', 404);
    if (products.some(({ product, quantity }) => product!.stock < quantity)) return fail('VALIDATION_ERROR', 'There is not enough stock for one or more products.', 409, { code: 'INSUFFICIENT_STOCK' });
    const orderItems = products.map(({ product, quantity }) => ({ id: newId('order-item'), productId: product!.id, sku: product!.sku, name: product!.name, unitPricePiasters: product!.pricePiasters, quantity }));
    const totalPiasters = orderItems.reduce((total, item) => total + item.unitPricePiasters * item.quantity, 0);
    if (!Number.isSafeInteger(totalPiasters)) return fail('VALIDATION_ERROR', 'The order total exceeds the supported range.', 400);
    products.forEach(({ product, quantity }) => {
      const index = mockDb.products.findIndex(({ id }) => id === product!.id);
      mockDb.products[index] = productSchema.parse({ ...product, stock: product!.stock - quantity, updatedAt: new Date().toISOString() });
    });
    const year = new Date().getUTCFullYear();
    const orderCounter = mockDb.counters.order[year] ?? 0;
    mockDb.counters.order[year] = orderCounter + 1;
    const now = new Date().toISOString();
    const orderId = newId('order');
    const order = orderSchema.parse({
      id: orderId, number: `ORD-${year}-${String(orderCounter + 1).padStart(4, '0')}`, code: `OR-${year}-${String(orderCounter + 1).padStart(6, '0')}`,
      customerId: null, guestContact: input.guestContact, items: orderItems, totalPiasters, status: 'placed',
      shippingAddress: input.shippingAddress, city: input.city, ...(input.notes ? { notes: input.notes } : {}),
      statusHistory: [{ id: newId('order-history'), orderId, from: null, to: 'placed', actor: { id: 'guest-checkout', role: 'customer' }, actorName: input.guestContact.name, note: null, timestamp: now }],
      createdAt: now, updatedAt: now,
    });
    mockDb.orders.push(order);
    return ok(orderSchema, order, 201);
  }),

  // Admin overview and resource management.
  http.get('/api/admin/overview', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const seed = {
      customers: mockDb.customers, subscriptions: mockDb.subscriptions, packages: mockDb.packages,
      pickups: mockDb.pickups, products: mockDb.products, orders: mockDb.orders,
      inquiries: mockDb.inquiries, subscriptionEvents: mockDb.subscriptionEvents, manifests: mockDb.manifests,
    };
    const scenario = new URL(request.url).searchParams.get('scenario');
    const data = import.meta.env.DEV && scenario === 'quiet' ? deriveQuietAdminOverviewData(seed) : seed;
    const overviewSettings = { lowStockThreshold: mockDb.settings.lowStockThreshold, renewalWindowDays: mockDb.settings.renewalWindowDays };
    return ok(adminOverviewSchema, buildAdminOverview(data, new Date(), overviewSettings));
  }),

  http.get('/api/me/settings', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    return isResponse(user) ? user : ok(customerSettingsSchema, { renewalWindowDays: mockDb.settings.renewalWindowDays });
  }),

  http.get('/api/admin/settings', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(adminSettingsSchema, mockDb.settings);
  }),

  http.put('/api/admin/settings', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminSettingsInputSchema);
    if (isResponse(input)) return input;
    mockDb.settings = adminSettingsSchema.parse({ id: mockDb.settings.id, ...input });
    return ok(adminSettingsSchema, mockDb.settings);
  }),

  http.patch('/api/admin/account', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminAccountPatchInputSchema);
    if (isResponse(input)) return input;
    const updated = userSchema.parse({ ...user, name: input.name, updatedAt: new Date().toISOString() });
    const index = mockDb.users.findIndex(({ id }) => id === user.id);
    if (index >= 0) mockDb.users[index] = updated;
    return ok(userSchema, updated);
  }),

  http.get('/api/admin/customers', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(customerArraySchema, mockDb.customers);
  }),

  http.get('/api/admin/customer-subscriptions', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(subscriptionArraySchema, mockDb.subscriptions);
  }),

  http.get('/api/admin/customers/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    return customer ? ok(customerSchema, customer) : fail('NOT_FOUND', 'Customer was not found.', 404);
  }),

  http.get('/api/admin/customers/:id/subscription', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    return ok(subscriptionSchema.nullable(), getSubscriptionForCustomer(customer.id) ?? null);
  }),

  http.patch('/api/admin/customers/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, patchProfileInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    if (input.email && mockDb.credentials.has(input.email) && input.email !== customer.email) return fail('VALIDATION_ERROR', 'An account with this email already exists.', 409, { field: 'email' });
    return ok(customerSchema, updateCustomerAndUser(customer, input));
  }),

  http.get('/api/admin/customers/:id/notes', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    if (!mockDb.customers.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Customer was not found.', 404);
    return ok(customerNoteArraySchema, mockDb.customerNotes.filter(({ customerId }) => customerId === params.id).slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)));
  }),

  http.post('/api/admin/customers/:id/notes', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, createCustomerNoteInputSchema);
    if (isResponse(input)) return input;
    if (!mockDb.customers.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const note: CustomerNote = customerNoteSchema.parse({ id: newId('customer-note'), customerId: params.id, text: input.text, authorId: user.id, authorName: user.name, createdAt: new Date().toISOString() });
    mockDb.customerNotes.push(note);
    return ok(customerNoteSchema, note, 201);
  }),

  http.get('/api/admin/customers/:id/notifications', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    if (!mockDb.customers.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Customer was not found.', 404);
    return ok(customerNotificationArraySchema, mockDb.customerNotifications.filter(({ customerId }) => customerId === params.id).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50));
  }),

  http.post('/api/admin/customers/:id/notifications', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, createCustomerNotificationInputSchema);
    if (isResponse(input)) return input;
    if (!mockDb.customers.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const notification: CustomerNotification = customerNotificationSchema.parse({
      id: newId('notification'), customerId: params.id, text: input.text, authorName: user.name,
      createdAt: new Date().toISOString(), readAt: null, emailStatus: 'disabled',
    });
    mockDb.customerNotifications.push(notification);
    return ok(customerNotificationSchema, notification, 201);
  }),

  http.get('/api/me/notifications', async ({ request }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const notifications = mockDb.customerNotifications.filter(({ customerId }) => customerId === user.customerId);
    return ok(customerNotificationFeedSchema, {
      items: notifications.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50),
      unreadCount: notifications.filter(({ readAt }) => !readAt).length,
    });
  }),

  http.patch('/api/me/notifications/:id/read', async ({ request, params }) => {
    const user = await authorize(request, ['customer']);
    if (isResponse(user)) return user;
    const index = mockDb.customerNotifications.findIndex(({ id, customerId }) => id === params.id && customerId === user.customerId);
    if (index < 0) return fail('NOT_FOUND', 'Notification was not found.', 404);
    const current = mockDb.customerNotifications[index]!;
    const notification = current.readAt ? current : { ...current, readAt: new Date().toISOString() };
    mockDb.customerNotifications[index] = notification;
    return ok(customerNotificationSchema, notification);
  }),

  http.post('/api/admin/customers/:id/subscription/activate', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminSubscriptionActivateInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const current = getSubscriptionForCustomer(customer.id);
    const actor = { id: user.id, name: user.name };
    const result = current ? activateSubscription(current.id, 'admin', input, actor) : assignSubscription(customer.id, 'admin', input, actor);
    if (result.error) return fail(result.error, result.error === 'NOT_FOUND' ? 'Subscription plan was not found.' : 'This subscription cannot be activated from its current status.', result.error === 'NOT_FOUND' ? 404 : 409);
    return ok(subscriptionSchema, result.subscription);
  }),

  http.post('/api/admin/customers/:id/subscription/expire', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminSubscriptionExpireInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const current = getSubscriptionForCustomer(customer.id);
    if (!current) return fail('NOT_FOUND', 'Subscription was not found.', 404);
    const result = expireSubscription(current.id, 'admin', { id: user.id, name: user.name });
    if (result.error) return fail(result.error, 'Only an active subscription can be expired.', result.error === 'NOT_FOUND' ? 404 : 409);
    return ok(subscriptionSchema, result.subscription);
  }),

  http.post('/api/admin/customers/:id/subscription/extend', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminSubscriptionExtendInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const current = getSubscriptionForCustomer(customer.id);
    if (!current) return fail('NOT_FOUND', 'Subscription was not found.', 404);
    const result = extendSubscription(current.id, 'admin', input, { id: user.id, name: user.name });
    if (result.error) return fail(result.error, 'Only an active or expired subscription can be extended.', result.error === 'NOT_FOUND' ? 404 : 409);
    return ok(subscriptionSchema, result.subscription);
  }),

  http.post('/api/admin/customers/:id/subscription/change-package', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminSubscriptionChangePackageInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const current = getSubscriptionForCustomer(customer.id);
    if (!current) return fail('NOT_FOUND', 'Subscription was not found.', 404);
    const result = changeSubscriptionPackage(current.id, 'admin', input.packageId, { id: user.id, name: user.name });
    if (result.error) return fail(result.error, 'The subscription or selected plan was not found.', 404);
    return ok(subscriptionSchema, result.subscription);
  }),

  http.post('/api/admin/customers/:id/subscription/cancel', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminSubscriptionCancelInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === params.id);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const current = getSubscriptionForCustomer(customer.id);
    if (!current) return fail('NOT_FOUND', 'Subscription was not found.', 404);
    const result = cancelSubscription(current.id, 'admin', input.reason, { id: user.id, name: user.name });
    if (result.error) return fail(result.error, 'Only pending or active subscriptions can be cancelled.', result.error === 'NOT_FOUND' ? 404 : 409);
    return ok(subscriptionSchema, result.subscription);
  }),

  http.get('/api/admin/pickups', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(pickupArraySchema, mockDb.pickups);
  }),

  http.post('/api/admin/pickups', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, createAdminPickupInputSchema);
    if (isResponse(input)) return input;
    const customer = mockDb.customers.find(({ id }) => id === input.customerId);
    if (!customer) return fail('NOT_FOUND', 'Customer was not found.', 404);
    const subscription = getSubscriptionForCustomer(customer.id);
    if (!subscription || !canRequestPickup(subscription)) return fail('SUBSCRIPTION_REQUIRED', 'An active subscription is required to create a pickup.', 403);
    const packageInfo = mockDb.packages.find(({ id }) => id === subscription.packageId);
    if (!packageInfo) return fail('NOT_FOUND', 'The subscribed package was not found.', 404);
    if (!isOnOrAfterCairoToday(input.scheduledDate)) return fail('VALIDATION_ERROR', 'Choose today or a future date.', 400, { field: 'scheduledDate' });
    if (countPickupsInWeek(mockDb.pickups, customer.id, input.scheduledDate) >= packageInfo.pickupsPerWeek) {
      return fail('PICKUP_LIMIT_REACHED', 'The package pickup limit for this week has been reached.', 409, {
        nextAvailableDates: nextAdminAvailableDates(customer.id, packageInfo, input.scheduledDate),
      });
    }
    const actor = actorFor(user.id, user.role);
    const actorName = displayActorName(user);
    const created = createPickup(customer, subscription, {
      scheduledDate: input.scheduledDate,
      items: input.items,
      address: input.address,
      city: input.city,
      ...(input.note === undefined ? {} : { note: input.note }),
    }, actor, actorName);
    if (!input.confirmed) return ok(pickupSchema, created, 201);
    const scheduled = await transitionAndSave(created, 'schedule', actor, { scheduledDate: input.scheduledDate }, actorName);
    return isResponse(scheduled) ? scheduled : ok(pickupSchema, scheduled, 201);
  }),

  http.get('/api/admin/pickups/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    return pickup ? ok(pickupSchema, pickup) : fail('NOT_FOUND', 'Pickup was not found.', 404);
  }),

  http.get('/api/admin/pickups/:id/notes', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    if (!mockDb.pickups.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    return ok(pickupNoteArraySchema, mockDb.pickupNotes.filter(({ pickupId }) => pickupId === params.id).slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)));
  }),

  http.post('/api/admin/pickups/:id/notes', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, createPickupNoteInputSchema);
    if (isResponse(input)) return input;
    if (!mockDb.pickups.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    const note: PickupNote = pickupNoteSchema.parse({ id: newId('pickup-note'), pickupId: params.id, text: input.text, authorId: user.id, authorName: displayActorName(user), createdAt: new Date().toISOString() });
    mockDb.pickupNotes.push(note);
    return ok(pickupNoteSchema, note, 201);
  }),

  http.post('/api/admin/pickups/:id/schedule', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const body = await parseBody(request, adminSchedulePickupInputSchema);
    if (isResponse(body)) return body;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    if (!isOnOrAfterCairoToday(body.scheduledDate)) return fail('VALIDATION_ERROR', 'Choose today or a future date.', 400, { field: 'scheduledDate' });
    const updated = await transitionAndSave(pickup, 'schedule', actorFor(user.id, user.role), body, displayActorName(user));
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.post('/api/admin/pickups/:id/collect', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, collectPickupInputSchema);
    if (isResponse(input)) return input;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    const collectedAt = input.collectedAt ? new Date(input.collectedAt) : new Date();
    if (Number.isNaN(collectedAt.valueOf()) || collectedAt.valueOf() > Date.now()) return fail('VALIDATION_ERROR', 'Collection date and time cannot be in the future.', 400, { field: 'collectedAt' });
    const updated = await transitionAndSave(pickup, 'collect', actorFor(user.id, user.role), input, displayActorName(user), collectedAt);
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.post('/api/admin/pickups/:id/complete', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const body = await parseBody(request, pickupActionInputSchema);
    if (isResponse(body)) return body;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    const updated = await transitionAndSave(pickup, 'complete', actorFor(user.id, user.role), body, displayActorName(user));
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.post('/api/admin/pickups/:id/miss', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminMissPickupInputSchema);
    if (isResponse(input)) return input;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    if (pickup.scheduledDate > todayInCairo()) return fail('VALIDATION_ERROR', 'This pickup cannot be marked missed before its scheduled date.', 400, { field: 'scheduledDate' });
    const updated = await transitionAndSave(pickup, 'miss', actorFor(user.id, user.role), input, displayActorName(user));
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.post('/api/admin/pickups/:id/reschedule', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminReschedulePickupInputSchema);
    if (isResponse(input)) return input;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    if (!isOnOrAfterCairoToday(input.scheduledDate)) return fail('VALIDATION_ERROR', 'Choose today or a future date.', 400, { field: 'scheduledDate' });
    const updated = await transitionAndSave(pickup, 'reschedule', actorFor(user.id, user.role), input, displayActorName(user));
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.post('/api/admin/pickups/:id/cancel', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminCancelPickupInputSchema);
    if (isResponse(input)) return input;
    const pickup = mockDb.pickups.find(({ id }) => id === params.id);
    if (!pickup) return fail('NOT_FOUND', 'Pickup was not found.', 404);
    const updated = await transitionAndSave(pickup, 'cancel', actorFor(user.id, user.role), input, displayActorName(user));
    return isResponse(updated) ? updated : ok(pickupSchema, updated);
  }),

  http.get('/api/admin/manifests', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(manifestArraySchema, mockDb.manifests);
  }),

  http.get('/api/admin/manifests/:number/pdf', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const manifest = mockDb.manifests.find(({ manifestNumber }) => manifestNumber === params.number);
    if (!manifest) return fail('NOT_FOUND', 'Manifest was not found.', 404);
    const facility = mockDb.customers.find(({ id }) => id === manifest.customerId)?.facilityName ?? 'Facility';
    const pdf = await createDemoManifestPdf(manifest, facility);
    return new HttpResponse(new Uint8Array(pdf).buffer, {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${manifest.manifestNumber}.pdf"` },
    });
  }),

  http.get('/api/admin/orders', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(orderArraySchema, mockDb.orders);
  }),

  http.get('/api/admin/orders/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const order = mockDb.orders.find(({ id }) => id === params.id);
    return order ? ok(orderSchema, order) : fail('NOT_FOUND', 'Order was not found.', 404);
  }),

  ...ORDER_ACTIONS.map((action) => http.post(`/api/admin/orders/:id/${action}`, async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminOrderActionInputSchema);
    if (isResponse(input)) return input;
    return applyOrderAction(params.id, action, user, input.note);
  })),

  http.patch('/api/admin/orders/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminOrderStatusInputSchema);
    if (isResponse(input)) return input;
    // Compatibility endpoint: all transitions use the same implementation as POST actions.
    const action = input.status === 'confirmed' ? 'confirm' : input.status === 'delivered' ? 'deliver' : input.status === 'cancelled' ? 'cancel' : null;
    return action ? applyOrderAction(params.id, action, user, input.note) : fail('INVALID_TRANSITION', 'An order cannot return to placed.', 409);
  }),

  http.get('/api/admin/products', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(productArraySchema, mockDb.products);
  }),

  http.post('/api/admin/products', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminProductInputSchema);
    if (isResponse(input)) return input;
    if (mockDb.products.some(({ sku }) => sku === input.sku)) return fail('VALIDATION_ERROR', 'This SKU is already in use.', 409, { fieldErrors: { sku: ['This SKU is already in use.'] } });
    if (mockDb.products.some(({ slug }) => slug === input.slug)) return fail('VALIDATION_ERROR', 'This product address is already in use.', 409, { fieldErrors: { slug: ['This product address is already in use.'] } });
    const now = new Date().toISOString();
    const product = productSchema.parse({ id: newId('product'), ...input, createdAt: now, updatedAt: now });
    mockDb.products.push(product);
    return ok(productSchema, product, 201);
  }),

  http.patch('/api/admin/products/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminProductPatchInputSchema);
    if (isResponse(input)) return input;
    const product = mockDb.products.find(({ id }) => id === params.id);
    if (!product) return fail('NOT_FOUND', 'Product was not found.', 404);
    if (input.slug && mockDb.products.some((entry) => entry.id !== product.id && entry.slug === input.slug)) return fail('VALIDATION_ERROR', 'This product address is already in use.', 409, { fieldErrors: { slug: ['This product address is already in use.'] } });
    const updated = productSchema.parse({ ...product, ...input, updatedAt: new Date().toISOString() });
    mockDb.products[mockDb.products.findIndex(({ id }) => id === product.id)] = updated;
    return ok(productSchema, updated);
  }),

  http.delete('/api/admin/products/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const index = mockDb.products.findIndex(({ id }) => id === params.id);
    if (index < 0) return fail('NOT_FOUND', 'Product was not found.', 404);
    mockDb.products.splice(index, 1);
    return ok(deleteProductResponseSchema, { deleted: true });
  }),

  http.get('/api/admin/packages', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(packageArraySchema, mockDb.packages);
  }),

  http.patch('/api/admin/packages/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, adminPackagePatchInputSchema);
    if (isResponse(input)) return input;
    const pkg = mockDb.packages.find(({ id }) => id === params.id);
    if (!pkg) return fail('NOT_FOUND', 'Package was not found.', 404);
    let updatedPackages;
    try { updatedPackages = applyAdminPackagePatch(mockDb.packages, String(params.id), input); }
    catch (error) {
      if (error instanceof z.ZodError) return fail('VALIDATION_ERROR', 'The package details are invalid.', 400, error.flatten());
      return fail('NOT_FOUND', 'Package was not found.', 404);
    }
    const updated = updatedPackages.find(({ id }) => id === pkg.id)!;
    mockDb.packages.splice(0, mockDb.packages.length, ...updatedPackages);
    return ok(packageSchema, updated);
  }),

  http.get('/api/admin/inquiries', async ({ request }) => {
    const user = await authorize(request, ['admin']);
    return isResponse(user) ? user : ok(inquiryArraySchema, mockDb.inquiries);
  }),

  http.patch('/api/admin/inquiries/:id', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    const input = await parseBody(request, inquiryStatusInputSchema);
    if (isResponse(input)) return input;
    const inquiry = mockDb.inquiries.find(({ id }) => id === params.id);
    if (!inquiry) return fail('NOT_FOUND', 'Inquiry was not found.', 404);
    const updatedAt = new Date().toISOString();
    const updated = inquirySchema.parse({
      ...inquiry, status: input.status, handledBy: input.status === 'handled' ? user.id : null,
      handledAt: input.status === 'handled' ? updatedAt : null, handledByName: input.status === 'handled' ? user.name : null, updatedAt,
    });
    mockDb.inquiries[mockDb.inquiries.findIndex(({ id }) => id === inquiry.id)] = updated;
    return ok(inquirySchema, updated);
  }),

  http.get('/api/admin/inquiries/:id/notes', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    if (!mockDb.inquiries.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Inquiry was not found.', 404);
    return ok(inquiryNoteArraySchema, mockDb.inquiryNotes.filter(({ inquiryId }) => inquiryId === params.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }),

  http.post('/api/admin/inquiries/:id/notes', async ({ request, params }) => {
    const user = await authorize(request, ['admin']);
    if (isResponse(user)) return user;
    if (!mockDb.inquiries.some(({ id }) => id === params.id)) return fail('NOT_FOUND', 'Inquiry was not found.', 404);
    const input = await parseBody(request, createInquiryNoteInputSchema);
    if (isResponse(input)) return input;
    const note = inquiryNoteSchema.parse({ id: newId('inquiry-note'), inquiryId: params.id, ...input, authorId: user.id, authorName: user.name, createdAt: new Date().toISOString() });
    mockDb.inquiryNotes.push(note);
    return ok(inquiryNoteSchema, note, 201);
  }),
];

export function resetMockApi(): void {
  inquiryTimesByClient.clear();
  resetMockDb();
}
