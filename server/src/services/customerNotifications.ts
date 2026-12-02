import type { CustomerNotification } from '@prisma/client';
import { getDatabase } from '../db/client.js';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errors.js';

type Notice = {
  customerId: string;
  authorId: string;
  authorName: string;
  text: string;
  subject: string;
  path?: string;
};

function database() {
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  return db;
}

function emailConfigured() {
  return Boolean(env.BREVO_API_KEY && env.NOTIFICATION_FROM_EMAIL);
}

async function sendEmail(email: string, name: string, notice: Notice) {
  const link = new URL(notice.path ?? '/app', env.CLIENT_ORIGIN).toString();
  const arabic = /[\u0600-\u06ff]/.test(notice.text);
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'content-type': 'application/json',
      'api-key': env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: { email: env.NOTIFICATION_FROM_EMAIL, name: env.NOTIFICATION_FROM_NAME },
      to: [{ email, name }],
      subject: `MedWaste | ${notice.subject}`,
      textContent: arabic
        ? `مرحبًا ${name}،\n\n${notice.text}\n\nتابع حسابك على MedWaste: ${link}\n\nMedWaste`
        : `Hello ${name},\n\n${notice.text}\n\nView your MedWaste account: ${link}\n\nMedWaste`,
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Brevo returned ${response.status}`);
}

export async function createCustomerNotification(notice: Notice): Promise<CustomerNotification> {
  const db = database();
  const customer = await db.customer.findUnique({ where: { id: notice.customerId }, select: { email: true, contactName: true } });
  if (!customer) throw new ApiError(404, 'NOT_FOUND', 'Customer was not found.');
  const row = await db.customerNotification.create({ data: {
    customerId: notice.customerId, authorId: notice.authorId, authorName: notice.authorName,
    text: notice.text, emailStatus: emailConfigured() ? 'pending' : 'disabled',
  } });
  if (!emailConfigured()) return row;
  let emailStatus: 'sent' | 'failed' = 'sent';
  try { await sendEmail(customer.email, customer.contactName, notice); }
  catch (error) {
    emailStatus = 'failed';
    console.error('Customer notification email failed', { notificationId: row.id, error: error instanceof Error ? error.message : 'Unknown error' });
  }
  try {
    return await db.customerNotification.update({ where: { id: row.id },
      data: { emailStatus, ...(emailStatus === 'sent' ? { emailSentAt: new Date() } : {}) } });
  } catch (error) {
    console.error('Could not save customer email status', { notificationId: row.id, error: error instanceof Error ? error.message : 'Unknown error' });
    return row;
  }
}

export async function createCustomerNotificationSafely(notice: Notice) {
  try { await createCustomerNotification(notice); }
  catch (error) {
    console.error('Could not create customer notification', { customerId: notice.customerId, error: error instanceof Error ? error.message : 'Unknown error' });
  }
}
