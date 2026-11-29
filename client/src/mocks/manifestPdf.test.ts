import { describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { downloadManifestPdf, getAuthToken, login } from '../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from './db';

describe('manifest PDF download', () => {
  it('returns a readable PDF for its customer and triggers a named download', async () => {
    const session = await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    const manifest = mockDb.manifests.find(({ customerId }) => customerId === session.user.customerId);
    expect(manifest).toBeDefined();
    const url = `/api/me/manifests/${manifest!.manifestNumber}/pdf`;
    const response = await fetch(url, { headers: { Authorization: `Bearer ${getAuthToken()}` } });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/pdf');
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('%PDF');
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toContain(manifest!.manifestNumber);

    const createObjectURL = vi.fn(() => 'blob:medwaste-test');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      await downloadManifestPdf(manifest!.manifestNumber, 'customer');
      expect(createObjectURL).toHaveBeenCalledOnce();
      expect(click).toHaveBeenCalledOnce();
    } finally {
      delete (URL as { createObjectURL?: typeof URL.createObjectURL }).createObjectURL;
      delete (URL as { revokeObjectURL?: typeof URL.revokeObjectURL }).revokeObjectURL;
      click.mockRestore();
    }
  });

  it('keeps the customer PDF private and permits an administrator download', async () => {
    const customer = await login({ email: 'salma@gizalab.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    const manifest = mockDb.manifests.find(({ customerId }) => customerId !== customer.user.customerId)!;
    await fetch(`/api/me/manifests/${manifest.manifestNumber}/pdf`, {
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    }).then((response) => expect(response.status).toBe(404));
    await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
    const response = await fetch(`/api/admin/manifests/${manifest.manifestNumber}/pdf`, {
      headers: { Authorization: `Bearer ${getAuthToken()}` },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/pdf');
  });
});
