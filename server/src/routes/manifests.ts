import { Router, type Request, type Response } from 'express';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { Manifest as DbManifest, ManifestItem as DbManifestItem } from '@prisma/client';
import { manifestLogoPngBase64, manifestSchema, publicManifestSchema } from '@medwaste/shared';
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

export function manifestDto(row: ManifestRow) {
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
  const pdf = new PDFDocument({ size: 'A4', margin: 0, info: { Title: `MedWaste Manifest ${row.manifestNumber}`, Author: 'MedWaste' } });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${row.manifestNumber}.pdf"`, 'Cache-Control': 'private, no-store' });
  pdf.on('error', (error) => res.destroy(error));
  pdf.pipe(res);
  const ink = '#0a2830';
  const teal = '#15554f';
  const yellow = '#f7c72c';
  const muted = '#5d777a';
  const line = '#d8e5e5';
  const short = (value: string, limit = 57) => value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
  const date = (value: Date) => value.toISOString().replace('T', '  ').slice(0, 19) + ' UTC';
  const field = (label: string, value: string, x: number, y: number, width = 210) => {
    pdf.fillColor(muted).font('Helvetica-Bold').fontSize(8).text(label.toUpperCase(), x, y, { width });
    pdf.fillColor(ink).font('Helvetica').fontSize(11).text(short(value, 38), x, y + 17, { width });
  };

  pdf.rect(0, 0, 595.28, 148).fill(ink);
  pdf.rect(0, 148, 595.28, 5).fill(yellow);
  pdf.circle(72, 64, 29).fill('#ffffff');
  pdf.image(Buffer.from(manifestLogoPngBase64, 'base64'), 47, 39, { width: 50, height: 50 });
  pdf.fillColor('#ffffff').font('Helvetica-Bold').fontSize(25).text('MedWaste', 112, 43);
  pdf.fillColor(yellow).font('Helvetica-Bold').fontSize(9).text('DIGITAL COLLECTION MANIFEST', 113, 79, { characterSpacing: 1.5 });
  pdf.fillColor('#d5e5e5').font('Helvetica').fontSize(10).text('Every pickup, traced.', 113, 101);
  pdf.roundedRect(42, 177, 511, 55, 10).fill('#eef6f4');
  pdf.fillColor(muted).font('Helvetica-Bold').fontSize(8).text('MANIFEST NUMBER', 60, 190, { characterSpacing: 1 });
  pdf.fillColor(ink).font('Helvetica-Bold').fontSize(21).text(row.manifestNumber, 60, 205);
  pdf.fillColor(teal).font('Helvetica-Bold').fontSize(10).text('ISSUED RECORD', 427, 206, { width: 108, align: 'right' });

  field('Facility', row.facilityName, 60, 256, 280);
  field('Collected by', row.collectedBy || 'MedWaste collection team', 348, 256, 195);
  field('Collected at', date(row.collectedAt), 60, 309, 280);
  field('Issued at', date(row.createdAt), 348, 309, 195);

  pdf.fillColor(ink).font('Helvetica-Bold').fontSize(15).text('Recorded waste streams', 42, 374);
  pdf.roundedRect(42, 407, 511, 31, 6).fill(teal);
  pdf.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9).text('WASTE STREAM', 57, 417);
  pdf.text('ACTUAL WEIGHT', 408, 417, { width: 129, align: 'right' });
  let y = 438;
  for (const [index, item] of row.items.entries()) {
    if (index % 2 === 0) pdf.rect(42, y, 511, 24).fill('#f4f8f7');
    pdf.fillColor(ink).font('Helvetica').fontSize(10).text(short(item.wasteType, 45), 57, y + 6, { width: 320 });
    pdf.font('Helvetica-Bold').text(`${item.actualKg.toString()} kg`, 408, y + 6, { width: 129, align: 'right' });
    y += 24;
  }
  pdf.moveTo(42, y).lineTo(553, y).strokeColor(line).lineWidth(1).stroke();
  const totalY = Math.max(y + 10, 560);
  pdf.roundedRect(350, totalY, 203, 49, 8).fill(yellow);
  pdf.fillColor(ink).font('Helvetica-Bold').fontSize(8).text('TOTAL RECORDED', 365, totalY + 9);
  pdf.fontSize(19).text(`${row.totalKg.toString()} kg`, 365, totalY + 22);

  const verificationY = Math.max(totalY + 60, 650);
  pdf.roundedRect(42, verificationY, 511, 111, 10).fill('#eef6f4');
  pdf.image(qr, 53, verificationY + 10, { width: 90, height: 90 });
  pdf.fillColor(ink).font('Helvetica-Bold').fontSize(12).text('Verify this record', 160, verificationY + 19);
  pdf.fillColor(muted).font('Helvetica').fontSize(9).text('Scan the QR code to check the public manifest details.', 160, verificationY + 39, { width: 230 });
  pdf.fillColor(teal).font('Helvetica-Bold').fontSize(8).text(short(row.verifyCode, 48), 160, verificationY + 74, { width: 235 });
  pdf.circle(486, verificationY + 55, 39).lineWidth(2).strokeColor(teal).stroke();
  pdf.circle(486, verificationY + 55, 34).lineWidth(0.6).strokeColor(teal).stroke();
  pdf.fillColor(teal).font('Helvetica-Bold').fontSize(9).text('MEDWASTE', 448, verificationY + 43, { width: 76, align: 'center' });
  pdf.font('Helvetica').fontSize(6).text('DIGITAL RECORD', 449, verificationY + 58, { width: 74, align: 'center' });
  pdf.moveTo(42, 800).lineTo(553, 800).strokeColor(line).stroke();
  pdf.fillColor(muted).font('Helvetica').fontSize(8).text('MedWaste  |  Digital collection manifest', 42, 811);
  pdf.text(`Page 1 of 1`, 483, 811, { width: 70, align: 'right' });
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
