import { Router, type Request, type Response } from 'express';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { Manifest as DbManifest, ManifestItem as DbManifestItem } from '@prisma/client';
import { manifestSchema, publicManifestSchema } from '@medwaste/shared';
import { getDatabase } from '../db/client.js';
import { ApiError } from '../middleware/errors.js';
import { env } from '../config/env.js';
import type { Identity } from '../auth/identity.js';

type ManifestRow = DbManifest & { items: DbManifestItem[] };
const include = { items: true };
function database() {
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  return db;
}
const notFound = (): never => { throw new ApiError(404, 'NOT_FOUND', 'Manifest was not found.'); };
const identity = (res: Response) => res.locals.identity as Identity;
const param = (req: Request, name: string) => String(req.params[name] ?? '');

function manifestDto(row: ManifestRow) {
  return manifestSchema.parse({
    id: row.id, manifestNumber: row.manifestNumber, verifyCode: row.verifyCode,
    pickupId: row.pickupId, customerId: row.customerId,
    items: row.items.map((item) => ({ id: item.id, wasteType: item.wasteType, actualKg: item.actualKg.toNumber() })),
    totalKg: row.totalKg.toNumber(), collectedBy: row.collectedBy,
    collectedAt: row.collectedAt.toISOString(), createdAt: row.createdAt.toISOString(),
  });
}
function publicDto(row: ManifestRow) {
  return publicManifestSchema.parse({
    manifestNumber: row.manifestNumber, issuedAt: row.createdAt.toISOString(), facilityName: row.facilityName,
    items: row.items.map((item) => ({ wasteType: item.wasteType, recordedKg: item.actualKg.toNumber() })),
    totalKg: row.totalKg.toNumber(), issuedBy: 'MedWaste',
  });
}
const verifyUrl = (code: string) => `${env.CLIENT_ORIGIN.replace(/\/$/, '')}/verify/${encodeURIComponent(code)}`;

async function sendPdf(row: ManifestRow, res: Response) {
  const qr = await QRCode.toBuffer(verifyUrl(row.verifyCode), { errorCorrectionLevel: 'M', margin: 1, width: 320 });
  const pdf = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `MedWaste Manifest ${row.manifestNumber}` } });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${row.manifestNumber}.pdf"`, 'Cache-Control': 'private, no-store' });
  pdf.on('error', (error) => res.destroy(error));
  pdf.pipe(res);
  pdf.fillColor('#0a2830').fontSize(26).text('MedWaste');
  pdf.fillColor('#477078').fontSize(11).text('DIGITAL COLLECTION MANIFEST');
  pdf.moveDown(2);
  pdf.fillColor('#0a2830').fontSize(18).text(row.manifestNumber);
  pdf.moveDown(1);
  pdf.fontSize(11).text(`Facility: ${row.facilityName}`);
  pdf.text(`Collected: ${row.collectedAt.toISOString()}`);
  pdf.text(`Issued: ${row.createdAt.toISOString()}`);
  if (row.collectedBy) pdf.text(`Collected by: ${row.collectedBy}`);
  pdf.moveDown(1.5).fontSize(13).text('Recorded waste streams');
  pdf.moveDown(0.5);
  for (const item of row.items) pdf.fontSize(11).text(`${item.wasteType}: ${item.actualKg.toString()} kg`);
  pdf.moveDown(1).fontSize(14).text(`Total: ${row.totalKg.toString()} kg`);
  pdf.moveDown(2).fontSize(10).text('Scan to verify this manifest:');
  pdf.image(qr, { fit: [130, 130] });
  pdf.moveDown(0.5).fontSize(9).text(row.verifyCode);
  pdf.end();
}

export function createPublicManifestsRouter() {
  const router = Router();
  router.get('/manifests/verify/:code', async (req, res) => {
    const code = param(req, 'code').trim().replace(/\s+/g, '').toLowerCase();
    if (code.length > 128) notFound();
    const row = await database().manifest.findUnique({ where: { verifyCode: code }, include }) ?? notFound();
    res.json({ data: publicDto(row) });
  });
  router.get('/manifests/verify/:code/qr', async (req, res) => {
    const code = param(req, 'code').trim().replace(/\s+/g, '').toLowerCase();
    if (code.length > 128) notFound();
    if (!await database().manifest.findUnique({ where: { verifyCode: code }, select: { id: true } })) notFound();
    const png = await QRCode.toBuffer(verifyUrl(code), { errorCorrectionLevel: 'M', margin: 1, width: 320 });
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' }).send(png);
  });
  return router;
}

export function createCustomerManifestsRouter() {
  const router = Router();
  router.get('/manifests', async (_req, res) => {
    const customer = await database().customer.findUnique({ where: { userId: identity(res).id } }) ?? notFound();
    const rows = await database().manifest.findMany({ where: { customerId: customer.id }, include, orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(manifestDto) });
  });
  router.get('/manifests/:number/pdf', async (req, res) => {
    const customer = await database().customer.findUnique({ where: { userId: identity(res).id } }) ?? notFound();
    const row = await database().manifest.findFirst({ where: { manifestNumber: param(req, 'number'), customerId: customer.id }, include }) ?? notFound();
    await sendPdf(row, res);
  });
  return router;
}

export function createAdminManifestsRouter() {
  const router = Router();
  router.get('/manifests', async (_req, res) => {
    const rows = await database().manifest.findMany({ include, orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(manifestDto) });
  });
  router.get('/manifests/:number/pdf', async (req, res) => {
    const row = await database().manifest.findUnique({ where: { manifestNumber: param(req, 'number') }, include }) ?? notFound();
    await sendPdf(row, res);
  });
  return router;
}
