import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../app.js';
import { adminAuth } from '../auth/supabase.js';
import { getDatabase } from '../db/client.js';

const db = getDatabase();
if (!db) throw new Error('Database is not configured.');
const app = createApp({ requireDatabase: true });
const suffix = randomBytes(5).toString('hex');
const email = `b6-admin-${suffix}@example.test`;
const password = `Aa1!${randomBytes(18).toString('hex')}`;
const sku = `B6-${suffix.toUpperCase()}`;
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/tAAAAABJRU5ErkJggg==';
let adminId: string | undefined;
let productId: string | undefined;
let imageUrl: string | undefined;
try {
  const created = await adminAuth().auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw new Error('Temporary administrator could not be created.');
  adminId = created.data.user.id;
  await db.user.create({ data: { id: adminId, name: 'B6 Check', email, phone: '+201000000000', role: 'admin' } });
  const login = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  const auth = { Authorization: `Bearer ${login.body.data.token as string}` };
  await request(app).get('/api/admin/products').expect(401);
  const product = await request(app).post('/api/admin/products').set(auth).send({
    sku, slug: sku.toLowerCase(), name: 'B6 Test Container', category: 'containers', wasteTypes: ['sharps'],
    pricePiasters: 12500, stock: 1, images: [png], isActive: true, isFeatured: false,
  }).expect(201);
  productId = product.body.data.id;
  imageUrl = product.body.data.images[0];
  if (!imageUrl?.includes('/storage/v1/object/public/product-images/')) throw new Error('Image was not stored in Supabase Storage.');
  const catalog = await request(app).get('/api/products').expect(200);
  if (!catalog.body.data.some((entry: { sku: string }) => entry.sku === sku)) throw new Error('Public catalog is missing the product.');
  const input = { items: [{ productId: sku, quantity: 1 }], shippingAddress: 'B6 temporary address', city: 'Cairo',
    guestContact: { name: 'B6 Guest', facility: 'B6 Clinic', email: 'b6-guest@example.test', phone: '+201000000000' } };
  const attempts = await Promise.all([
    request(app).post('/api/guest/orders').send(input),
    request(app).post('/api/guest/orders').send(input),
  ]);
  const statuses = attempts.map((result) => result.status).sort();
  if (statuses[0] !== 201 || statuses[1] !== 409) throw new Error(`Atomic stock check failed: ${statuses.join(', ')}`);
  const placed = attempts.find((result) => result.status === 201)!.body.data;
  if (placed.totalPiasters !== 12500 || placed.status !== 'placed' || placed.guestContact.email !== input.guestContact.email)
    throw new Error('Guest order snapshot is incorrect.');
  const cancelled = await request(app).post(`/api/admin/orders/${placed.id}/cancel`).set(auth).send({ note: 'B6 check' }).expect(200);
  if (cancelled.body.data.status !== 'cancelled' || cancelled.body.data.statusHistory.length !== 2)
    throw new Error('Cancellation or audit history is incorrect.');
  await request(app).post(`/api/admin/orders/${placed.id}/cancel`).set(auth).send({}).expect(409);
  if ((await db.product.findUniqueOrThrow({ where: { id: productId } })).stock !== 1) throw new Error('Cancellation did not restore stock.');
  console.log('B6 check passed: image upload, public catalog, guest checkout, atomic stock, cancellation, and history.');
} finally {
  if (productId) {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`ALTER TABLE public."OrderStatusHistory" DISABLE TRIGGER prevent_audit_change`;
      const orders = await tx.order.findMany({ where: { items: { some: { productId } } }, select: { id: true } });
      const ids = orders.map((order) => order.id);
      await tx.orderStatusHistory.deleteMany({ where: { orderId: { in: ids } } });
      await tx.orderItem.deleteMany({ where: { orderId: { in: ids } } });
      await tx.order.deleteMany({ where: { id: { in: ids } } });
      await tx.product.delete({ where: { id: productId } });
      await tx.$executeRaw`ALTER TABLE public."OrderStatusHistory" ENABLE TRIGGER prevent_audit_change`;
    }, { timeout: 30_000 });
  }
  if (imageUrl) {
    const path = imageUrl.split('/product-images/')[1];
    if (path) await adminAuth().storage.from('product-images').remove([path]);
  }
  if (adminId) {
    await db.user.deleteMany({ where: { id: adminId } });
    if ((await adminAuth().auth.admin.deleteUser(adminId)).error) {
      console.error('Temporary administrator cleanup failed.');
      process.exitCode = 1;
    }
  }
  await db.$disconnect();
}
