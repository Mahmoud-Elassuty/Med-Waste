import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { canRequestPickup, subscriptionSchema, todayInCairo } from '@medwaste/shared';
import { createApp } from '../app.js';
import { adminAuth } from '../auth/supabase.js';
import { getDatabase } from '../db/client.js';

const db = getDatabase();
if (!db) throw new Error('Database is not configured.');
const app = createApp({ requireDatabase: true });
const suffix = randomBytes(8).toString('hex');
const password = `Aa1!${randomBytes(18).toString('hex')}`;
const customerEmail = `b3-customer-${suffix}@example.test`;
const adminEmail = `b3-admin-${suffix}@example.test`;
let customerUserId: string | undefined;
let adminUserId: string | undefined;
try {
  const packages = await request(app).get('/api/packages').expect(200);
  const pkg = packages.body.data.find((item: { isActive: boolean }) => item.isActive);
  if (!pkg) throw new Error('No active package is available. Seed the catalog first.');
  const registered = await request(app).post('/api/auth/register').send({
    facilityName: 'Temporary B3 Check', contactName: 'B3 Customer', email: customerEmail,
    phone: '+201000000000', password,
  }).expect(201);
  customerUserId = registered.body.data.user.id;
  const customerId = registered.body.data.user.customerId as string;
  const customerToken = registered.body.data.token as string;
  const { data: authAdmin, error } = await adminAuth().auth.admin.createUser({ email: adminEmail, password, email_confirm: true });
  if (error || !authAdmin.user) throw new Error('Temporary admin could not be created.');
  adminUserId = authAdmin.user.id;
  await db.user.create({ data: { id: adminUserId, name: 'B3 Admin', email: adminEmail, phone: '+201000000000', role: 'admin' } });
  const login = await request(app).post('/api/auth/login').send({ email: adminEmail, password }).expect(200);
  const adminToken = login.body.data.token as string;
  const authCustomer = { Authorization: `Bearer ${customerToken}` };
  const authAdminHeader = { Authorization: `Bearer ${adminToken}` };
  await request(app).get(`/api/admin/customers/${customerId}`).set(authCustomer).expect(403);
  const chosen = await request(app).post('/api/me/subscription').set(authCustomer).send({ packageId: pkg.id }).expect(201);
  const pending = subscriptionSchema.parse(chosen.body.data);
  if (pending.status !== 'pending' || canRequestPickup(pending)) throw new Error('Pending plan incorrectly allows pickups.');
  const startDate = todayInCairo();
  const end = new Date(`${startDate}T00:00:00.000Z`);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const activated = await request(app).post(`/api/admin/customers/${customerId}/subscription/activate`)
    .set(authAdminHeader).send({ packageId: pkg.id, startDate, endDate: end.toISOString().slice(0, 10) }).expect(200);
  const active = subscriptionSchema.parse(activated.body.data);
  if (active.status !== 'active' || !canRequestPickup(active)) throw new Error('Admin activation did not unlock customer pickup eligibility.');
  const customerView = await request(app).get('/api/me/subscription').set(authCustomer).expect(200);
  if (customerView.body.data.status !== 'active') throw new Error('Customer cannot see the active subscription.');
  await request(app).post(`/api/admin/customers/${customerId}/subscription/activate`).set(authAdminHeader)
    .send({ packageId: pkg.id, startDate, endDate: end.toISOString().slice(0, 10) }).expect(409);
  const extendedEnd = new Date(end); extendedEnd.setUTCMonth(extendedEnd.getUTCMonth() + 1);
  await request(app).post(`/api/admin/customers/${customerId}/subscription/extend`).set(authAdminHeader)
    .send({ endDate: extendedEnd.toISOString().slice(0, 10) }).expect(200);
  await request(app).post(`/api/admin/customers/${customerId}/subscription/cancel`).set(authAdminHeader)
    .send({ reason: 'B3 temporary check' }).expect(200);
  const events = await request(app).get(`/api/admin/customers/${customerId}/subscription/events`).set(authAdminHeader).expect(200);
  if (events.body.data.length !== 3) throw new Error('Subscription audit events are incomplete.');
  await request(app).post(`/api/admin/customers/${customerId}/notes`).set(authAdminHeader)
    .send({ text: 'Temporary B3 check' }).expect(201);
  console.log('B3 check passed: pending request, admin activation, pickup eligibility, extension, cancellation, audit events, notes, and role guard.');
} finally {
  if (customerUserId) {
    const customer = await db.customer.findUnique({ where: { userId: customerUserId } });
    if (customer) {
      await db.$transaction(async (tx) => {
        // Only rows belonging to this disposable account are removed. DDL and locks
        // keep the append-only audit triggers active for every other transaction.
        await tx.$executeRaw`ALTER TABLE public."CustomerNote" DISABLE TRIGGER prevent_audit_change`;
        await tx.$executeRaw`ALTER TABLE public."SubscriptionEvent" DISABLE TRIGGER prevent_audit_change`;
        await tx.customerNote.deleteMany({ where: { customerId: customer.id } });
        await tx.subscriptionEvent.deleteMany({ where: { customerId: customer.id } });
        await tx.subscription.deleteMany({ where: { customerId: customer.id } });
        await tx.customer.delete({ where: { id: customer.id } });
        await tx.$executeRaw`ALTER TABLE public."SubscriptionEvent" ENABLE TRIGGER prevent_audit_change`;
        await tx.$executeRaw`ALTER TABLE public."CustomerNote" ENABLE TRIGGER prevent_audit_change`;
      }, { timeout: 60_000 });
    }
    await db.user.deleteMany({ where: { id: customerUserId } });
    const removed = await adminAuth().auth.admin.deleteUser(customerUserId);
    if (removed.error) process.exitCode = 1;
  }
  if (adminUserId) {
    await db.user.deleteMany({ where: { id: adminUserId } });
    const removed = await adminAuth().auth.admin.deleteUser(adminUserId);
    if (removed.error) process.exitCode = 1;
  }
  await db.$disconnect();
}
