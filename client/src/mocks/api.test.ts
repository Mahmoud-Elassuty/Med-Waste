import { beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@medwaste/shared';
import {
  collectPickup,
  completePickup,
  adminCancelPickup,
  activateSubscription as activateSubscriptionApi,
  cancelAdminSubscription,
  changeAdminSubscriptionPackage,
  changePassword,
  createAdminCustomerNote,
  createAdminPickupNote,
  createAdminPickup,
  createInquiry,
  createOrder,
  getAdminCustomers,
  getAdminCustomerSubscriptions,
  getAdminCustomerNotes,
  getAdminManifests,
  getAdminOverview,
  getAdminPickupNotes,
  getAdminPickups,
  getCurrentUser,
  getCurrentSubscription,
  getProfile,
  getCustomerPickups,
  getCustomerManifests,
  getCustomerOrders,
  extendSubscription as extendAdminSubscription,
  expireSubscription as expireAdminSubscription,
  getPackages,
  getProducts,
  login,
  requestPickup,
  missPickup,
  reschedulePickup,
  schedulePickup,
  setAuthToken,
  verifyManifest,
} from '../lib/api';
import { mockDb, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD } from './db';
import { resetMockApi } from './handlers';
import { activateSubscription as activateSubscriptionRecord } from './subscriptionActivation';
import { todayInCairo, weekdayIndex } from '../lib/admin/pickups';
import { addCalendarDays } from '../lib/calendar';

const activeCustomer = { email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD };
const adminCredentials = { email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD };

function dateAfter(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function offPlanDate(weekdays: readonly number[], after = todayInCairo()): string {
  for (let offset = 1; offset <= 14; offset += 1) {
    const candidate = dateAfter(after, offset);
    if (!weekdays.includes(weekdayIndex(candidate))) return candidate;
  }
  throw new Error('Expected a date outside the package weekday schedule.');
}

describe('MSW contract API', () => {
  beforeEach(() => {
    resetMockApi();
    setAuthToken(null);
  });

  it('exposes only customer and admin roles and validates public catalogs at the typed boundary', async () => {
    expect(ROLES).toEqual(['customer', 'admin']);
    const packages = await getPackages();
    const products = await getProducts({ featured: true, limit: 2 });
    expect(packages[0]).toMatchObject({ code: 'basic', priceMonthly: 1450 });
    expect(products).toHaveLength(2);
    expect(products[0]?.price).toBeGreaterThan(0);
  });

  it('builds a busy and derived quiet admin overview and keeps its endpoint admin-only', async () => {
    await expect(getAdminOverview()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    await login(activeCustomer);
    await expect(getAdminOverview()).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    await login(adminCredentials);
    const busy = await getAdminOverview();
    expect(busy.counts).toMatchObject({ awaitingConfirmation: 8, pendingActivation: 3, lowStock: 3, outOfStock: 1 });
    expect(busy.queues).toMatchObject({ requestedPickups: { total: 8 }, pendingSubscriptions: { total: 3 }, newInquiries: { total: 4 }, openOrders: { total: 6 } });
    expect(busy.weekDays).toHaveLength(7);
    expect(busy.recentActivity.length).toBeLessThanOrEqual(8);
    const quiet = await getAdminOverview('quiet');
    expect(quiet.quietDay).toBe(true);
    expect(Object.values(quiet.queues).map(({ total }) => total)).toEqual([0, 0, 0, 0]);
    expect(mockDb.pickups.filter(({ status }) => status === 'requested')).toHaveLength(8);
  });

  it('registers customer accounts only and returns an authenticated current user', async () => {
    const session = await import('../lib/api').then(({ register }) => register({
      facilityName: 'New Clinic', contactName: 'Nour Ali', email: 'NOUR@newclinic.test',
      phone: '+201234567890', password: 'ClinicPass123',
    }));
    expect(session.user.role).toBe('customer');
    expect(session.user.email).toBe('nour@newclinic.test');
    await expect(getCurrentUser()).resolves.toMatchObject({ id: session.user.id, role: 'customer' });
  });

  it('updates optional last-sign-in timestamps on both the user and customer records', async () => {
    const customer = mockDb.customers[0]!;
    await login({ email: customer.email, password: DEMO_CUSTOMER_PASSWORD });
    await expect(getCurrentUser()).resolves.toMatchObject({ lastSignInAt: expect.any(String) });
    await expect(getProfile()).resolves.toMatchObject({ id: customer.id, lastSignInAt: expect.any(String) });
  });

  it('changes the signed-in user password through the typed mock endpoint and preserves the session on a wrong current password', async () => {
    await login(activeCustomer);
    await expect(changePassword({ currentPassword: 'wrong-password', newPassword: 'UpdatedDemo123!' }))
      .rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    await expect(getCurrentUser()).resolves.toMatchObject({ email: activeCustomer.email });

    await expect(changePassword({ currentPassword: activeCustomer.password, newPassword: 'UpdatedDemo123!' }))
      .resolves.toEqual({ changed: true });
    setAuthToken(null);
    await expect(login({ email: activeCustomer.email, password: activeCustomer.password })).rejects.toMatchObject({ status: 401 });
    await expect(login({ email: activeCustomer.email, password: 'UpdatedDemo123!' })).resolves.toMatchObject({ user: { email: activeCustomer.email } });
  });

  it('requires an authenticated user before changing a password', async () => {
    await expect(changePassword({ currentPassword: 'anything', newPassword: 'UpdatedDemo123!' }))
      .rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('returns a typed unauthorized error for admin-only resources without a session', async () => {
    await expect(getAdminCustomers()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('loads customer subscriptions in one admin-only list request', async () => {
    await expect(getAdminCustomerSubscriptions()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    await login(adminCredentials);
    await expect(getAdminCustomerSubscriptions()).resolves.toHaveLength(mockDb.subscriptions.length);
    await login(activeCustomer);
    await expect(getAdminCustomerSubscriptions()).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });

  it('blocks pickup requests unless the subscription is active', async () => {
    await login({ email: 'omar@gardencity.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    await expect(requestPickup({
      scheduledDate: '2026-12-03', items: [{ wasteType: 'sharps', estimatedKg: 1.2 }],
    })).rejects.toMatchObject({ status: 403, code: 'SUBSCRIPTION_REQUIRED' });
  });

  it('keeps plan requests pending until the admin activates them through the shared activation point', async () => {
    const customer = mockDb.customers.find(({ email }) => email === 'omar@gardencity.medwaste.test')!;
    const pending = mockDb.subscriptions.find(({ customerId }) => customerId === customer.id)!;
    expect(pending.status).toBe('pending');

    await login(adminCredentials);
    const startDate = todayInCairo();
    const endDate = dateAfter(startDate, 30);
    await expect(activateSubscriptionApi(customer.id, { packageId: pending.packageId, startDate, endDate }))
      .resolves.toMatchObject({ id: pending.id, status: 'active', currentPeriodStart: `${startDate}T00:00:00.000Z`, currentPeriodEnd: `${endDate}T00:00:00.000Z` });
    expect(mockDb.subscriptionEvents.at(-1)).toMatchObject({ subscriptionId: pending.id, type: 'activated', actorId: mockDb.users.find(({ email }) => email === DEMO_ADMIN_EMAIL)?.id, actorName: 'MedWaste Admin' });
    expect(mockDb.subscriptions.find(({ id }) => id === pending.id)?.status).toBe('active');
  });

  it('lets an activated customer request a pickup and blocks requests after admin cancellation', async () => {
    const pending = mockDb.subscriptions.find(({ status }) => status === 'pending')!;
    const pendingCustomer = mockDb.customers.find(({ id }) => id === pending.customerId)!;
    await login(adminCredentials);
    const startDate = todayInCairo();
    const endDate = dateAfter(startDate, 30);
    await activateSubscriptionApi(pending.customerId, { packageId: pending.packageId, startDate, endDate });

    await login({ email: pendingCustomer.email, password: DEMO_CUSTOMER_PASSWORD });
    const plan = (await getPackages()).find(({ code }) => code === pending.packageId)!;
    let scheduledDate = addCalendarDays(todayInCairo(), 1);
    for (let offset = 1; offset <= 14 && !plan.pickupWeekdays?.includes(weekdayIndex(scheduledDate)); offset += 1) {
      scheduledDate = addCalendarDays(todayInCairo(), offset + 1);
    }
    const requested = await requestPickup({ scheduledDate, items: [{ wasteType: 'general', estimatedKg: 3 }] });
    expect(requested).toMatchObject({ customerId: pending.customerId, status: 'requested' });

    await login(adminCredentials);
    await cancelAdminSubscription(pending.customerId, { reason: 'Admin cancellation test' });
    await login({ email: pendingCustomer.email, password: DEMO_CUSTOMER_PASSWORD });
    await expect(getCurrentSubscription()).resolves.toMatchObject({ status: 'cancelled' });
    await expect(requestPickup({ scheduledDate, items: [{ wasteType: 'general', estimatedKg: 1 }] }))
      .rejects.toMatchObject({ status: 403, code: 'SUBSCRIPTION_REQUIRED' });
  });

  it('runs extend, package change, expire, reactivate, assign and rejects invalid transitions', async () => {
    await login(adminCredentials);
    const active = mockDb.subscriptions.find(({ status, currentPeriodStart }) => status === 'active' && currentPeriodStart && currentPeriodStart.slice(0, 10) < todayInCairo())!;
    const originalStart = active.currentPeriodStart;
    const originalEnd = active.currentPeriodEnd!;
    const extended = await extendAdminSubscription(active.customerId, { months: 1 });
    expect(mockDb.subscriptionEvents.at(-1)).toMatchObject({ type: 'extended', actorName: 'MedWaste Admin' });
    expect(extended).toMatchObject({ status: 'active', currentPeriodStart: originalStart, currentPeriodEnd: expect.any(String) });
    expect(extended.currentPeriodEnd! > originalEnd).toBe(true);
    const changed = await changeAdminSubscriptionPackage(active.customerId, { packageId: active.packageId === 'basic' ? 'standard' : 'basic' });
    expect(mockDb.subscriptionEvents.at(-1)).toMatchObject({ type: 'package_changed', packageId: changed.packageId });
    expect(changed).toMatchObject({ status: 'active', currentPeriodStart: originalStart, currentPeriodEnd: extended.currentPeriodEnd });

    const expired = await expireAdminSubscription(active.customerId);
    expect(mockDb.subscriptionEvents.at(-1)).toMatchObject({ type: 'expired' });
    expect(expired.status).toBe('expired');
    const expiredExtended = await extendAdminSubscription(active.customerId, { months: 1 });
    expect(expiredExtended.status).toBe('expired');
    const reactivated = await activateSubscriptionApi(active.customerId, { packageId: changed.packageId, startDate: todayInCairo(), endDate: dateAfter(todayInCairo(), 30) });
    expect(mockDb.subscriptionEvents.at(-1)).toMatchObject({ type: 'reactivated' });
    expect(reactivated).toMatchObject({ status: 'active', packageId: changed.packageId });
    const pickupStatuses = mockDb.pickups.map(({ id, status }) => [id, status]);
    await cancelAdminSubscription(active.customerId, { reason: 'Does not cancel pickups' });
    expect(mockDb.subscriptionEvents.at(-1)).toMatchObject({ type: 'cancelled' });
    expect(mockDb.pickups.map(({ id, status }) => [id, status])).toEqual(pickupStatuses);
    await expect(activateSubscriptionApi(active.customerId, { packageId: changed.packageId, startDate: todayInCairo(), endDate: dateAfter(todayInCairo(), 30) }))
      .resolves.toMatchObject({ status: 'active', packageId: changed.packageId });

    const noSubscriptionCustomer = mockDb.customers.find(({ id }) => !mockDb.subscriptions.some((subscription) => subscription.customerId === id))!;
    const assigned = await activateSubscriptionApi(noSubscriptionCustomer.id, { packageId: 'basic', startDate: todayInCairo(), endDate: dateAfter(todayInCairo(), 30) });
    expect(assigned).toMatchObject({ status: 'active', customerId: noSubscriptionCustomer.id, packageId: 'basic' });

    const pending = mockDb.subscriptions.find(({ status }) => status === 'pending')!;
    await expect(extendAdminSubscription(pending.customerId, { months: 1 })).rejects.toMatchObject({ status: 409, code: 'INVALID_TRANSITION' });
  });

  it('keeps customer internal notes behind admin-only APIs and out of customer payloads', async () => {
    const customer = mockDb.customers[0]!;
    await login(adminCredentials);
    const created = await createAdminCustomerNote(customer.id, { text: 'private admin-only customer note' });
    await expect(getAdminCustomerNotes(customer.id)).resolves.toEqual(expect.arrayContaining([expect.objectContaining({ id: created.id, text: 'private admin-only customer note' })]));

    await login({ email: customer.email, password: DEMO_CUSTOMER_PASSWORD });
    await expect(getAdminCustomerNotes(customer.id)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    const payloads = [await getProfile(), await getCurrentSubscription(), await getCustomerPickups(), await getCustomerOrders(), await getCustomerManifests()];
    expect(JSON.stringify(payloads)).not.toContain('private admin-only customer note');
    expect(JSON.stringify(payloads)).not.toContain('customerNotes');
  });

  it('does not activate a subscription from a payment source before checkout is implemented', () => {
    const pending = mockDb.subscriptions.find(({ status }) => status === 'pending')!;
    expect(() => activateSubscriptionRecord(pending.id, 'payment', { packageId: 'basic', startDate: todayInCairo(), endDate: dateAfter(todayInCairo(), 30) }))
      .toThrow('Payment-based subscription changes are reserved for a later phase.');
    expect(mockDb.subscriptions.find(({ id }) => id === pending.id)?.status).toBe('pending');
  });

  it('seeds a live active customer dashboard and validates pickup/order display numbers', async () => {
    await login(activeCustomer);
    const pickups = await import('../lib/api').then(({ getCustomerPickups }) => getCustomerPickups());
    const manifests = await import('../lib/api').then(({ getCustomerManifests }) => getCustomerManifests());
    const orders = await import('../lib/api').then(({ getCustomerOrders }) => getCustomerOrders());
    expect(pickups.filter(({ status }) => status === 'completed').map(({ number }) => number)).toEqual(expect.arrayContaining([
      expect.stringMatching(/^PU-\d{4}-\d{4}$/),
    ]));
    expect(manifests).toHaveLength(3);
    expect(orders).toHaveLength(2);
    expect(orders.map(({ number }) => number)).toEqual(expect.arrayContaining([
      expect.stringMatching(/^ORD-\d{4}-\d{4}$/),
    ]));
  });

  it('runs pickup lifecycle, creates a sequential manifest on collection, and exposes only public manifest data', async () => {
    await login(activeCustomer);
    const customer = mockDb.customers.find(({ email }) => email === activeCustomer.email)!;
    const subscription = mockDb.subscriptions.find(({ customerId }) => customerId === customer.id)!;
    const plan = mockDb.packages.find(({ id }) => id === subscription.packageId)!;
    const scheduledDate = Array.from({ length: 28 }, (_, offset) => addCalendarDays(todayInCairo(), offset + 15))
      .find((date) => plan.pickupWeekdays?.includes(weekdayIndex(date)))!;
    const requested = await requestPickup({
      scheduledDate, items: [{ wasteType: 'infectious', estimatedKg: 2.5 }], note: 'Back entrance',
    });
    expect(requested.status).toBe('requested');
    expect(requested.number).toMatch(/^PU-\d{4}-\d{4}$/);

    await login(adminCredentials);
    const scheduled = await schedulePickup(requested.id, { scheduledDate: requested.scheduledDate });
    expect(scheduled.status).toBe('scheduled');
    const collected = await collectPickup(requested.id, { items: [{ wasteType: 'sharps', actualKg: 2.2 }], collectedBy: 'Collection Clerk' });
    expect(collected.status).toBe('collected');
    const issuedDuringCollection = (await getAdminManifests()).find(({ pickupId }) => pickupId === requested.id);
    expect(issuedDuringCollection).toMatchObject({ totalKg: 2.2, collectedBy: 'Collection Clerk', items: [{ wasteType: 'sharps', actualKg: 2.2 }] });
    const completed = await completePickup(requested.id);
    expect(completed.status).toBe('completed');

    const manifests = await getAdminManifests();
    const manifest = manifests.find(({ pickupId }) => pickupId === requested.id);
    expect(manifest?.manifestNumber).toMatch(/^MW-\d{4}-\d{6}$/);
    expect(manifest?.items[0]?.actualKg).toBe(2.2);
    const publicRecord = await verifyManifest(manifest!.verifyCode);
    expect(publicRecord).toMatchObject({
      manifestNumber: manifest!.manifestNumber,
      totalKg: 2.2,
      facilityName: mockDb.customers.find(({ id }) => id === manifest!.customerId)!.facilityName,
      issuedBy: 'MedWaste',
      items: [{ wasteType: 'sharps', recordedKg: 2.2 }],
    });
    expect(Object.keys(publicRecord).sort()).toEqual(['facilityName', 'issuedAt', 'issuedBy', 'items', 'manifestNumber', 'totalKg']);
    expect(publicRecord).not.toHaveProperty('customerId');
    expect(publicRecord).not.toHaveProperty('verifyCode');
    await login(activeCustomer);
    expect((await getCustomerPickups()).find(({ id }) => id === requested.id)?.status).toBe('completed');
    expect((await getCustomerManifests()).find(({ pickupId }) => pickupId === requested.id)?.manifestNumber).toBe(manifest!.manifestNumber);
  });

  it('lets admins create a confirmed pickup with its own address and exposes it to the customer', async () => {
    await login(adminCredentials);
    const customer = mockDb.customers[0]!;
    const scheduledDate = addCalendarDays(todayInCairo(), 35);
    const created = await createAdminPickup({
      customerId: customer.id, scheduledDate, items: [{ wasteType: 'general', estimatedKg: 8.5 }],
      address: '21 New Street', city: 'Cairo', note: 'Use the side entrance.', confirmed: true,
    });
    expect(created).toMatchObject({ status: 'scheduled', scheduledDate, address: '21 New Street', city: 'Cairo', note: 'Use the side entrance.' });
    expect(created.statusHistory.map(({ to }) => to)).toEqual(['requested', 'scheduled']);
    await login({ email: customer.email, password: DEMO_CUSTOMER_PASSWORD });
    expect((await getCustomerPickups()).find(({ id }) => id === created.id)).toMatchObject({ status: 'scheduled', address: '21 New Street' });
  });

  it('returns server-selected next available dates when the weekly admin pickup limit is reached', async () => {
    await login(adminCredentials);
    const customer = mockDb.customers[0]!;
    const subscription = mockDb.subscriptions.find(({ customerId }) => customerId === customer.id)!;
    const packageInfo = mockDb.packages.find(({ id }) => id === subscription.packageId)!;
    const candidateDate = addCalendarDays(todayInCairo(), 35);
    const weekDate = addCalendarDays(candidateDate, (6 - weekdayIndex(candidateDate) + 7) % 7);
    const input = (scheduledDate: string) => ({
      customerId: customer.id, scheduledDate, items: [{ wasteType: 'general' as const, estimatedKg: 1 }],
      address: customer.address!, city: customer.city!, confirmed: false,
    });
    for (let index = 0; index < packageInfo.pickupsPerWeek; index += 1) {
      await createAdminPickup(input(addCalendarDays(weekDate, index)));
    }
    await expect(createAdminPickup(input(weekDate))).rejects.toMatchObject({
      code: 'PICKUP_LIMIT_REACHED', details: { nextAvailableDates: expect.arrayContaining([expect.any(String)]) },
    });
  });

  it('lets admins confirm and reschedule on any future Cairo date and records named, customer-visible history', async () => {
    await login(adminCredentials);
    const requested = (await getAdminPickups()).find(({ status }) => status === 'requested');
    expect(requested).toBeDefined();
    const plan = (await getPackages()).find(({ code }) => code === requested!.packageId);
    expect(plan).toBeDefined();
    const packageWeekdays = plan!.pickupWeekdays ?? [];
    const scheduledDate = offPlanDate(packageWeekdays);
    expect(packageWeekdays).not.toContain(weekdayIndex(scheduledDate));

    const scheduled = await schedulePickup(requested!.id, { scheduledDate, note: 'Date confirmed with the facility.' });
    expect(scheduled).toMatchObject({ status: 'scheduled', scheduledDate });
    expect(scheduled.statusHistory.at(-1)).toMatchObject({ actorName: 'MedWaste Admin', actorRole: 'admin', note: 'Date confirmed with the facility.' });

    const replacementDate = offPlanDate(packageWeekdays, scheduledDate);
    const rescheduled = await reschedulePickup(scheduled.id, { scheduledDate: replacementDate, reason: 'facility_unavailable', note: 'The facility requested a new date.' });
    expect(rescheduled).toMatchObject({ status: 'scheduled', scheduledDate: replacementDate });
    expect(rescheduled.statusHistory.slice(-2).map(({ to, actorName, reason, note }) => ({ to, actorName, reason, note }))).toEqual([
      { to: 'rescheduled', actorName: 'MedWaste Admin', reason: 'facility_unavailable', note: 'The facility requested a new date.' },
      { to: 'scheduled', actorName: 'MedWaste Admin', reason: 'facility_unavailable', note: 'The facility requested a new date.' },
    ]);

    await expect(adminCancelPickup(rescheduled.id, { reason: 'customer_request', note: 'Cancellation requested by the customer.' }))
      .resolves.toMatchObject({ status: 'cancelled', statusHistory: expect.arrayContaining([expect.objectContaining({ note: 'Cancellation requested by the customer.', actorName: 'MedWaste Admin' })]) });
  });

  it('marks overdue pickups missed, blocks early marking, and keeps internal notes out of customer API results', async () => {
    await login(adminCredentials);
    const pickups = await getAdminPickups();
    const today = todayInCairo();
    const overdue = pickups.find(({ status, scheduledDate }) => status === 'scheduled' && scheduledDate < today);
    const future = pickups.find(({ status, scheduledDate }) => status === 'scheduled' && scheduledDate > today);
    expect(overdue).toBeDefined();
    expect(future).toBeDefined();
    await expect(missPickup(future!.id, { reason: 'customer_unavailable' })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });

    const missed = await missPickup(overdue!.id, { reason: 'customer_unavailable', note: 'The facility was unavailable.' });
    expect(missed.statusHistory.at(-1)).toMatchObject({ to: 'missed', actorName: 'MedWaste Admin', reason: 'customer_unavailable', note: 'The facility was unavailable.' });
    const plan = (await getPackages()).find(({ code }) => code === missed.packageId)!;
    const rescheduled = await reschedulePickup(missed.id, { scheduledDate: offPlanDate(plan.pickupWeekdays ?? []), reason: 'facility_unavailable' });
    expect(rescheduled.status).toBe('scheduled');

    const customerPickup = pickups.find(({ customerId }) => customerId.startsWith('customer-admin-demo-'))!;
    const customer = mockDb.customers.find(({ id }) => id === customerPickup.customerId)!;
    const note = await createAdminPickupNote(customerPickup.id, { text: 'Internal coordination note.' });
    expect(await getAdminPickupNotes(customerPickup.id)).toContainEqual(note);
    setAuthToken(null);
    await login({ email: customer.email, password: DEMO_CUSTOMER_PASSWORD });
    expect(await getCurrentUser()).not.toHaveProperty('pickupNotes');
    const customerPickups = await getCustomerPickups();
    const visiblePickup = customerPickups.find(({ id }) => id === customerPickup.id);
    expect(visiblePickup).toBeDefined();
    expect(visiblePickup).not.toHaveProperty('internalNotes');
    await expect(getAdminPickupNotes(customerPickup.id)).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });

  it('rejects invalid order stock without mutating inventory and accepts available stock', async () => {
    await login(activeCustomer);
    const product = mockDb.products[0]!;
    const stockBefore = product.stock;
    await expect(createOrder({
      items: [{ productId: product.id, quantity: stockBefore + 1 }],
      shippingAddress: '12 Tahrir Street', city: 'Cairo',
    })).rejects.toMatchObject({ status: 409, code: 'VALIDATION_ERROR' });
    expect(mockDb.products[0]?.stock).toBe(stockBefore);

    const order = await createOrder({
      items: [{ productId: product.id, quantity: 1 }],
      shippingAddress: '12 Tahrir Street', city: 'Cairo',
    });
    expect(order.status).toBe('placed');
    expect(order.number).toMatch(/^ORD-\d{4}-\d{4}$/);
    expect(order.totalPiasters).toBe(product.pricePiasters);
    expect(mockDb.products[0]?.stock).toBe(stockBefore - 1);
  });

  it('accepts public inquiries without turning them into payment records', async () => {
    const inquiry = await createInquiry({ name: 'Leila Hassan', email: 'leila@clinic.test', phone: '+201001234567', message: 'Please share pickup details.' });
    expect(inquiry.status).toBe('new');
    expect(inquiry.facility).toBeNull();
    expect(inquiry.phone).toBe('+201001234567');
    expect(inquiry.type).toBe('contact');
    expect(inquiry.subject).toBe('Please share pickup details.');
  });

  it('limits the mock public inquiry endpoint to five messages per client in ten minutes', async () => {
    for (let index = 0; index < 5; index += 1) {
      await createInquiry({ name: 'Leila Hassan', email: 'leila@clinic.test', message: 'Message number ' + index + ' about pickup options.' });
    }
    await expect(createInquiry({ name: 'Leila Hassan', email: 'leila@clinic.test', message: 'A sixth message about pickup options.' }))
      .rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED' });
  });
});
