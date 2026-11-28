import { z } from 'zod';
import { getDatabase } from '../db/client.js';
import { adminAuth } from '../auth/supabase.js';

const input = z
  .object({
    email: z
      .string()
      .email()
      .transform((value) => value.toLowerCase()),
    password: z.string().min(12),
    name: z.string().trim().min(1),
    phone: z.string().trim().min(5),
  })
  .parse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    name: process.env.ADMIN_NAME,
    phone: process.env.ADMIN_PHONE,
  });

const db = getDatabase();
if (!db) throw new Error('Database is not configured.');
if (await db.user.findUnique({ where: { email: input.email } }))
  throw new Error('This email already has a MedWaste account.');
const created = await adminAuth().auth.admin.createUser({
  email: input.email,
  password: input.password,
  email_confirm: true,
});
if (created.error || !created.data.user)
  throw new Error('Could not create admin account in Supabase Auth.');
try {
  await db.user.create({
    data: {
      id: created.data.user.id,
      email: input.email,
      name: input.name,
      phone: input.phone,
      role: 'admin',
    },
  });
  console.log('Admin account created.');
} catch (error) {
  await adminAuth().auth.admin.deleteUser(created.data.user.id);
  throw error;
} finally {
  await db.$disconnect();
}
