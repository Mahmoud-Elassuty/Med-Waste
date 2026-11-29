import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import request from 'supertest';
import { todayInCairo, pickupSchema } from '@medwaste/shared';
import { createApp } from '../app.js';
import { adminAuth } from '../auth/supabase.js';
import { getDatabase } from '../db/client.js';

const db = getDatabase();
if (!db) throw new Error('Database is not configured.');
const app = createApp({ requireDatabase: true });
const suffix = randomBytes(8).toString('hex');
const password = `Aa1!${randomBytes(18).toString('hex')}`;
const customerEmail = `b5-customer-${suffix}@example.test`;
const adminEmail = `b5-admin-${suffix}@example.test`;
let customerUserId: string | undefined;
let adminUserId: string | undefined;
function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
function nextAllowed(date: string, weekdays: number[]) {
  for (let offset = 1; offset <= 21; offset += 1) {
    const candidate = addDays(date, offset);
    if (weekdays.includes(new Date(`${candidate}T00:00:00.000Z`).getUTCDay())) return candidate;
  }
  throw new Error('No future package pickup day found.');
}
try {
  const packages = await request(app).get('/api/packages').expect(200);
  const pkg = packages.body.data.find((item: { pickupsPerWeek: number; isActive: boolean }) => item.pickupsPerWeek === 1 && item.isActive);
  if (!pkg) throw new Error('An active one-pickup package is required for this check.');
  const registered = await request(app).post('/api/auth/register').send({
    facilityName: 'Temporary B4 Check', contactName: 'B4 Customer', email: customerEmail,
    phone: '+201000000000', password,
  }).expect(201);
  customerUserId = registered.body.data.user.id;
  const customerId = registered.body.data.user.customerId as string;
  const customerToken = registered.body.data.token as string;
  const customerAuth = { Authorization: `Bearer ${customerToken}` };
  const { data: authAdmin, error } = await adminAuth().auth.admin.createUser({ email: adminEmail, password, email_confirm: true });
  if (error || !authAdmin.user) throw new Error('Temporary admin could not be created.');
  adminUserId = authAdmin.user.id;
  await db.user.create({ data: { id: adminUserId, name: 'B4 Admin', email: adminEmail, phone: '+201000000000', role: 'admin' } });
  const login = await request(app).post('/api/auth/login').send({ email: adminEmail, password }).expect(200);
  const adminAuthHeader = { Authorization: `Bearer ${login.body.data.token as string}` };
  await request(app).patch('/api/me/profile').set(customerAuth).send({ address: 'Temporary Clinic', city: 'Cairo' }).expect(200);
  await request(app).post('/api/me/subscription').set(customerAuth).send({ packageId: pkg.id }).expect(201);
  const today = todayInCairo();
  const endDate = addDays(today, 35);
  const scheduledDate = nextAllowed(today, pkg.pickupWeekdays);
  const input = { scheduledDate, items: [{ wasteType: 'sharps', estimatedKg: 2 }] };
  await request(app).post('/api/me/pickups').set(customerAuth).send(input).expect(403);
  await request(app).post(`/api/admin/customers/${customerId}/subscription/activate`).set(adminAuthHeader)
    .send({ packageId: pkg.id, startDate: today, endDate }).expect(200);
  const responses = await Promise.all([
    request(app).post('/api/me/pickups').set(customerAuth).send(input),
    request(app).post('/api/me/pickups').set(customerAuth).send(input),
  ]);
  const statuses = responses.map((response) => response.status).sort();
  if (statuses[0] !== 201 || statuses[1] !== 409 || responses.find((response) => response.status === 409)?.body.code !== 'PICKUP_LIMIT_REACHED')
    throw new Error(`Concurrent weekly limit failed (${statuses.join(', ')}).`);
  const created = pickupSchema.parse(responses.find((response) => response.status === 201)?.body.data);
  await request(app).get(`/api/me/pickups/${created.id}`).set(adminAuthHeader).expect(403);
  await request(app).post(`/api/admin/pickups/${created.id}/schedule`).set(adminAuthHeader)
    .send({ scheduledDate }).expect(200);
  const nextWeek = addDays(scheduledDate, 7);
  const rescheduled = await request(app).post(`/api/admin/pickups/${created.id}/reschedule`).set(adminAuthHeader)
    .send({ scheduledDate: nextWeek, reason: 'Temporary B4 check' }).expect(200);
  if (rescheduled.body.data.status !== 'scheduled' || rescheduled.body.data.scheduledDate !== nextWeek)
    throw new Error('Admin reschedule did not persist.');
  const cancelled = await request(app).post(`/api/me/pickups/${created.id}/cancel`).set(customerAuth).send({}).expect(200);
  if (cancelled.body.data.status !== 'cancelled') throw new Error('Customer cancellation did not persist.');
  const adminCreated = await request(app).post('/api/admin/pickups').set(adminAuthHeader).send({
    customerId, scheduledDate: today, items: [{ wasteType: 'infectious', estimatedKg: 3 }],
    address: 'Temporary Clinic', city: 'Cairo', confirmed: true,
  }).expect(201);
  const confirmed = pickupSchema.parse(adminCreated.body.data);
  if (confirmed.status !== 'scheduled') throw new Error('Admin confirmed pickup was not scheduled.');
  const missed = await request(app).post(`/api/admin/pickups/${confirmed.id}/miss`).set(adminAuthHeader)
    .send({ reason: 'customer_unavailable' }).expect(200);
  if (missed.body.data.status !== 'missed') throw new Error('Missed pickup did not persist.');
  await request(app).post(`/api/admin/pickups/${confirmed.id}/reschedule`).set(adminAuthHeader)
    .send({ scheduledDate: addDays(scheduledDate, 14), reason: 'B5 check' }).expect(200);
  const collection = await request(app).post(`/api/admin/pickups/${confirmed.id}/collect`).set(adminAuthHeader)
    .send({ items: [{ wasteType: 'infectious', actualKg: 4.25 }], collectedBy: 'B5 Collector' }).expect(200);
  if (collection.body.data.status !== 'collected' || collection.body.data.items[0].actualKg !== 4.25)
    throw new Error('Collection weights were not persisted.');
  await request(app).post(`/api/admin/pickups/${confirmed.id}/collect`).set(adminAuthHeader)
    .send({ items: [{ wasteType: 'infectious', actualKg: 4.25 }] }).expect(409);
  const manifests = await request(app).get('/api/me/manifests').set(customerAuth).expect(200);
  const manifest = manifests.body.data.find((item: { pickupId: string }) => item.pickupId === confirmed.id);
  if (!manifest || manifest.totalKg !== 4.25 || manifest.items[0].actualKg !== 4.25) throw new Error('Manifest weight mismatch.');
  await request(app).get('/api/admin/manifests').set(customerAuth).expect(403);
  const verified = await request(app).get(`/api/manifests/verify/${manifest.verifyCode}`).expect(200);
  if (verified.body.data.manifestNumber !== manifest.manifestNumber || verified.body.data.totalKg !== 4.25
    || 'customerId' in verified.body.data || 'verifyCode' in verified.body.data
    || 'phone' in verified.body.data || 'email' in verified.body.data || 'address' in verified.body.data)
    throw new Error('Public verification projection is incorrect.');
  await request(app).get(`/api/manifests/verify/${manifest.verifyCode}/qr`).expect(200).expect('Content-Type', /image\/png/);
  const pdf = await request(app).get(`/api/me/manifests/${manifest.manifestNumber}/pdf`).set(customerAuth).expect(200).expect('Content-Type', /application\/pdf/);
  if (!pdf.body || !Buffer.isBuffer(pdf.body) || pdf.body.subarray(0, 4).toString() !== '%PDF') throw new Error('PDF response is invalid.');
  if (process.env.MANIFEST_PDF_PREVIEW_PATH) await writeFile(process.env.MANIFEST_PDF_PREVIEW_PATH, pdf.body);
  await request(app).post(`/api/admin/pickups/${confirmed.id}/complete`).set(adminAuthHeader).send({}).expect(200);
  console.log('B5 check passed: atomic collection, weights, duplicate rejection, private PDF, QR, public minimal verification, completion, and role guard.');
} finally {
  if (customerUserId) {
    const customer = await db.customer.findUnique({ where: { userId: customerUserId }, select: { id: true } });
    if (customer) {
      await db.$transaction(async (tx) => {
        // Only this disposable account is removed. The audit triggers are disabled
        // inside a locked transaction and restored before commit.
        await tx.$executeRaw`ALTER TABLE public."PickupStatusHistory" DISABLE TRIGGER prevent_audit_change`;
        await tx.$executeRaw`ALTER TABLE public."SubscriptionEvent" DISABLE TRIGGER prevent_audit_change`;
        await tx.manifestItem.deleteMany({ where: { manifest: { customerId: customer.id } } });
        await tx.manifest.deleteMany({ where: { customerId: customer.id } });
        await tx.pickupStatusHistory.deleteMany({ where: { pickup: { customerId: customer.id } } });
        await tx.pickupItem.deleteMany({ where: { pickup: { customerId: customer.id } } });
        await tx.pickup.deleteMany({ where: { customerId: customer.id } });
        await tx.subscriptionEvent.deleteMany({ where: { customerId: customer.id } });
        await tx.subscription.deleteMany({ where: { customerId: customer.id } });
        await tx.customer.delete({ where: { id: customer.id } });
        await tx.$executeRaw`ALTER TABLE public."SubscriptionEvent" ENABLE TRIGGER prevent_audit_change`;
        await tx.$executeRaw`ALTER TABLE public."PickupStatusHistory" ENABLE TRIGGER prevent_audit_change`;
      }, { timeout: 60_000 });
    }
    await db.user.deleteMany({ where: { id: customerUserId } });
    if ((await adminAuth().auth.admin.deleteUser(customerUserId)).error) {
      console.error('Temporary customer Auth cleanup failed.');
      process.exitCode = 1;
    }
  }
  if (adminUserId) {
    await db.user.deleteMany({ where: { id: adminUserId } });
    if ((await adminAuth().auth.admin.deleteUser(adminUserId)).error) {
      console.error('Temporary admin Auth cleanup failed.');
      process.exitCode = 1;
    }
  }
  await db.$disconnect();
}
