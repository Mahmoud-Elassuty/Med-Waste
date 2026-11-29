import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../app.js';
import { adminAuth } from '../auth/supabase.js';
import { getDatabase } from '../db/client.js';

const db = getDatabase();
if (!db) throw new Error('Database is not configured.');
const app = createApp({ requireDatabase: true });
const marker = randomBytes(6).toString('hex');
const email = `b7-admin-${marker}@example.test`;
const password = `Aa1!${randomBytes(18).toString('hex')}`;
let adminId: string | undefined;
let inquiryId: string | undefined;
async function cleanup(inquiryIds: string[], adminIds: string[]) {
  await db!.$transaction(async (tx) => {
    await tx.$executeRaw`ALTER TABLE public."InquiryNote" DISABLE TRIGGER prevent_audit_change`;
    await tx.inquiryNote.deleteMany({ where: { inquiryId: { in: inquiryIds } } });
    await tx.inquiry.deleteMany({ where: { id: { in: inquiryIds } } });
    await tx.user.deleteMany({ where: { id: { in: adminIds } } });
    await tx.$executeRaw`ALTER TABLE public."InquiryNote" ENABLE TRIGGER prevent_audit_change`;
  });
  for (const id of adminIds) {
    if ((await adminAuth().auth.admin.deleteUser(id)).error) throw new Error('Temporary administrator cleanup failed.');
  }
}
try {
  const staleInquiries = await db.inquiry.findMany({ where: { name: 'B7 Check', email: { startsWith: 'b7-' } }, select: { id: true } });
  const staleAdmins = await db.user.findMany({ where: { name: 'B7 Check', email: { startsWith: 'b7-admin-' } }, select: { id: true } });
  if (staleInquiries.length || staleAdmins.length) await cleanup(staleInquiries.map(({ id }) => id), staleAdmins.map(({ id }) => id));
  const created = await adminAuth().auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw new Error('Temporary administrator could not be created.');
  adminId = created.data.user.id;
  await db.user.create({ data: { id: adminId, name: 'B7 Check', email, phone: '+201000000000', role: 'admin' } });
  const login = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
  const auth = { Authorization: `Bearer ${login.body.data.token as string}` };
  await request(app).get('/api/admin/inquiries').expect(401);
  const sent = await request(app).post('/api/inquiries').send({ name: 'B7 Check', facility: 'B7 Clinic',
    email: `b7-${marker}@example.test`, subject: 'Pickup question', message: 'Please tell me about pickups.' }).expect(201);
  inquiryId = sent.body.data.id;
  if (!await db.inquiry.findUnique({ where: { id: inquiryId } })) throw new Error('Contact inquiry was not saved.');
  const inbox = await request(app).get('/api/admin/inquiries').set(auth).expect(200);
  if (!inbox.body.data.some((entry: { id: string }) => entry.id === inquiryId)) throw new Error('Admin inbox is missing the contact inquiry.');
  const overview = await request(app).get('/api/admin/overview').set(auth).expect(200);
  if (!overview.body.data.queues.newInquiries.rows.some((entry: { inquiryId: string }) => entry.inquiryId === inquiryId))
    throw new Error('Admin overview is missing the new inquiry.');
  const note = await request(app).post(`/api/admin/inquiries/${inquiryId}/notes`).set(auth).send({ text: 'B7 check note' }).expect(201);
  if (note.body.data.inquiryId !== inquiryId) throw new Error('Inquiry note was not saved.');
  const handled = await request(app).patch(`/api/admin/inquiries/${inquiryId}`).set(auth).send({ status: 'handled' }).expect(200);
  if (!handled.body.data.handledAt || handled.body.data.status !== 'handled') throw new Error('Inquiry was not marked handled.');
  const honey = await request(app).post('/api/inquiries').send({ name: 'B7 Honey',
    email: `honey-${marker}@example.test`, message: 'Ignore this message.', website: 'https://spam.example' }).expect(201);
  if (await db.inquiry.findUnique({ where: { id: honey.body.data.id } })) throw new Error('Honeypot message was saved.');
  console.log('B7 check passed: public Contact, protected admin inbox, overview, note, status, and honeypot.');
} finally {
  if (inquiryId || adminId) await cleanup(inquiryId ? [inquiryId] : [], adminId ? [adminId] : []);
  await db.$disconnect();
}
