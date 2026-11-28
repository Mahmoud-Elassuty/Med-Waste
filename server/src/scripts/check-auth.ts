import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../app.js';
import { adminAuth } from '../auth/supabase.js';
import { getDatabase } from '../db/client.js';

const target = process.argv[2] ?? createApp({ requireDatabase: true });
const db = getDatabase();
if (!db) throw new Error('Database is not configured.');

const email = `b2-check-${randomBytes(8).toString('hex')}@example.test`;
const password = `Aa1!${randomBytes(18).toString('hex')}`;
const newPassword = `Bb2!${randomBytes(18).toString('hex')}`;
let userId: string | undefined;
try {
  const registered = await request(target)
    .post('/api/auth/register')
    .send({
      facilityName: 'Temporary B2 Check',
      contactName: 'B2 Check',
      email,
      phone: '+201000000000',
      password,
    });
  if (registered.status !== 201)
    throw new Error(
      `Registration failed (HTTP ${registered.status}, ${registered.body?.code ?? 'unknown'}).`,
    );
  userId = registered.body.data.user.id;
  const accessToken = registered.body.data.token as string;
  const claims = JSON.parse(
    Buffer.from(accessToken.split('.')[1]!, 'base64url').toString('utf8'),
  ) as { iat: number; exp: number };
  const lifetimeMinutes = Math.round((claims.exp - claims.iat) / 60);
  const cookie = (registered.headers['set-cookie'] as string[] | undefined)?.[0];
  if (!cookie?.includes('HttpOnly') || !cookie.includes('medwaste_refresh='))
    throw new Error('Refresh cookie missing or not HttpOnly.');
  await request(target).get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`).expect(200);
  await request(target)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${accessToken}`)
    .expect(403);
  const refreshed = await request(target).post('/api/auth/refresh').set('Cookie', cookie).expect(200);
  if (!refreshed.body.data.token) throw new Error('Refresh did not return an access token.');
  await request(target)
    .post('/api/auth/change-password')
    .set('Authorization', `Bearer ${refreshed.body.data.token}`)
    .send({ currentPassword: password, newPassword })
    .expect(200);
  const refreshedCookie = Array.isArray(refreshed.headers['set-cookie'])
    ? refreshed.headers['set-cookie'][0]
    : refreshed.headers['set-cookie'];
  if (!refreshedCookie) throw new Error('Rotated refresh cookie missing.');
  await request(target).post('/api/auth/logout').set('Cookie', refreshedCookie).expect(200);
  await request(target).post('/api/auth/refresh').set('Cookie', refreshedCookie).expect(401);
  await request(target).post('/api/auth/login').send({ email, password }).expect(401);
  await request(target).post('/api/auth/login').send({ email, password: newPassword }).expect(200);
  console.log(
    'B2 live auth check: register, me, role guard, refresh, password change, logout and login passed.',
  );
  console.log(`Supabase access-token lifetime: ${lifetimeMinutes} minutes.`);
} finally {
  if (userId) {
    await db.customer.deleteMany({ where: { userId } });
    await db.user.deleteMany({ where: { id: userId } });
    const removed = await adminAuth().auth.admin.deleteUser(userId);
    if (removed.error) {
      console.error('Temporary Supabase Auth user cleanup failed.');
      process.exitCode = 1;
    }
  }
  await db.$disconnect();
}
