import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { adminAuth } from '../auth/supabase.js';
import { getDatabase } from '../db/client.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (!email) throw new Error('ADMIN_EMAIL is required.');

const db = getDatabase();
if (!db) throw new Error('Database is not configured.');

try {
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.role !== 'admin') throw new Error('Admin account was not found.');

  const envPath = resolve(process.cwd(), '.env');
  const original = await readFile(envPath, 'utf8');
  if (!/^ADMIN_PASSWORD=/m.test(original))
    throw new Error('ADMIN_PASSWORD is missing from the local server/.env file.');

  const password = randomBytes(24).toString('base64url');
  const updated = original.replace(/^ADMIN_PASSWORD=[^\r\n]*/m, `ADMIN_PASSWORD=${password}`);
  await writeFile(envPath, updated, 'utf8');

  try {
    const result = await adminAuth().auth.admin.updateUserById(user.id, { password });
    if (result.error) throw result.error;
  } catch (error) {
    await writeFile(envPath, original, 'utf8');
    throw error;
  }

  console.log('Admin password reset. The new value is in local server/.env at ADMIN_PASSWORD.');
} finally {
  await db.$disconnect();
}
