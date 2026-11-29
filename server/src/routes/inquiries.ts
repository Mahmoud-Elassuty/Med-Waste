import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { Inquiry, InquiryNote } from '@prisma/client';
import {
  createInquiryInputSchema, createInquiryNoteInputSchema, inquiryArraySchema,
  inquiryNoteArraySchema, inquiryNoteSchema, inquirySchema, inquiryStatusInputSchema,
} from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import type { Identity } from '../auth/identity.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';

const db = () => getDatabase() ?? (() => { throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); })();
const actor = (res: Response) => res.locals.identity as Identity;
const param = (req: Request) => String(req.params.id ?? '');
const missing = (): never => { throw new ApiError(404, 'NOT_FOUND', 'Inquiry was not found.'); };
const publicInput = createInquiryInputSchema.extend({ website: z.string().max(200).optional() });

export function inquiryDto(row: Inquiry) {
  return inquirySchema.parse({ ...row, facility: row.facility, phone: row.phone,
    subject: row.subject ?? undefined, handledAt: row.handledAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
}
function noteDto(row: InquiryNote) {
  return inquiryNoteSchema.parse({ ...row, createdAt: row.createdAt.toISOString() });
}

export function createPublicInquiriesRouter() {
  const router = Router();
  router.post('/inquiries', rateLimit({ windowMs: 10 * 60 * 1000, limit: 5,
    standardHeaders: 'draft-8', legacyHeaders: false,
    message: { code: 'RATE_LIMITED', message: 'Too many messages. Please try again in a few minutes.' },
  }), validateBody(publicInput), async (req, res) => {
    const { website, ...input } = req.body as z.infer<typeof publicInput>;
    const subject = input.subject ?? input.message.split(/\r?\n/)[0]?.slice(0, 200) ?? 'General inquiry';
    const data = { ...input, facility: input.facility ?? null, phone: input.phone ?? null,
      subject, type: input.type ?? 'contact' as const };
    if (website?.trim()) {
      const now = new Date().toISOString();
      res.status(201).json({ data: inquirySchema.parse({ id: randomUUID(), ...data, status: 'new',
        handledBy: null, handledAt: null, handledByName: null, createdAt: now, updatedAt: now }) });
      return;
    }
    const row = await db().inquiry.create({ data });
    res.status(201).json({ data: inquiryDto(row) });
  });
  return router;
}

export function createAdminInquiriesRouter() {
  const router = Router();
  router.get('/inquiries', async (_req, res) => {
    const rows = await db().inquiry.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ data: inquiryArraySchema.parse(rows.map(inquiryDto)) });
  });
  router.patch('/inquiries/:id', validateBody(inquiryStatusInputSchema), async (req, res) => {
    const id = param(req);
    const current = await db().inquiry.findUnique({ where: { id } }) ?? missing();
    const status = req.body.status as 'new' | 'handled';
    const identity = actor(res);
    const row = await db().inquiry.update({ where: { id: current.id }, data: {
      status, handledBy: status === 'handled' ? identity.id : null,
      handledByName: status === 'handled' ? identity.user.name : null,
      handledAt: status === 'handled' ? new Date() : null,
    } });
    res.json({ data: inquiryDto(row) });
  });
  router.get('/inquiries/:id/notes', async (req, res) => {
    const inquiryId = param(req);
    if (!await db().inquiry.findUnique({ where: { id: inquiryId }, select: { id: true } })) missing();
    const rows = await db().inquiryNote.findMany({ where: { inquiryId }, orderBy: { createdAt: 'desc' } });
    res.json({ data: inquiryNoteArraySchema.parse(rows.map(noteDto)) });
  });
  router.post('/inquiries/:id/notes', validateBody(createInquiryNoteInputSchema), async (req, res) => {
    const inquiryId = param(req);
    if (!await db().inquiry.findUnique({ where: { id: inquiryId }, select: { id: true } })) missing();
    const identity = actor(res);
    const row = await db().inquiryNote.create({ data: { inquiryId, text: req.body.text,
      authorId: identity.id, authorName: identity.user.name } });
    res.status(201).json({ data: noteDto(row) });
  });
  return router;
}
