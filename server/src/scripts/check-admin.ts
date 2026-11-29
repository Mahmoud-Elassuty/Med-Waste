import request from 'supertest';
import { createApp } from '../app.js';

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password)
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required for this check.');

const app = process.argv[2] ?? createApp({ requireDatabase: true });
const login = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
const token = login.body?.data?.token as string | undefined;
if (!token || login.body?.data?.user?.role !== 'admin')
  throw new Error('Admin session was not returned.');
const me = await request(app)
  .get('/api/auth/me')
  .set('Authorization', `Bearer ${token}`)
  .expect(200);
if (me.body?.data?.role !== 'admin') throw new Error('Admin identity was not returned.');
await request(app).get('/api/me/profile').set('Authorization', `Bearer ${token}`).expect(403);
const cookie = Array.isArray(login.headers['set-cookie'])
  ? login.headers['set-cookie'][0]
  : login.headers['set-cookie'];
if (!cookie) throw new Error('Admin refresh cookie missing.');
await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(200);
await request(app).post('/api/auth/refresh').set('Cookie', cookie).expect(401);
console.log('B2 admin check: login, identity, customer-route denial and logout passed.');
