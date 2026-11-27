import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { http, HttpResponse } from 'msw';
import { mockDb } from '../../mocks/db';
import { server } from '../../mocks/server';
import { verifyManifest } from '../../lib/api';
import { VerifyManifestPage, normalizeManifestCode } from './VerifyManifest';

function renderVerify(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/verify" element={<VerifyManifestPage />} />
      <Route path="/verify/:code" element={<VerifyManifestPage />} />
    </Routes>
  </MemoryRouter></QueryClientProvider>);
}

afterEach(cleanup);

describe('Public manifest verification', () => {
  it('normalizes case and spaces without rejecting contract-valid codes', () => {
    expect(normalizeManifestCode('  demo-verify-code- 00000001 ')).toBe('DEMO-VERIFY-CODE-00000001');
    expect(normalizeManifestCode('a-very-long-verify-code')).toBe('A-VERY-LONG-VERIFY-CODE');
  });

  it('automatically checks a deep-linked code and renders only the public record fields', async () => {
    const manifest = mockDb.manifests[0]!;
    const code = manifest.verifyCode.toUpperCase();
    const { container } = renderVerify('/verify/' + encodeURIComponent(code));
    expect(await screen.findByText('These details match our records.')).toBeInTheDocument();
    expect(screen.getByText(manifest.manifestNumber)).toBeInTheDocument();
    expect(screen.getByText(mockDb.customers.find(({ id }) => id === manifest.customerId)!.facilityName)).toBeInTheDocument();
    expect(screen.getByText('Issued by MedWaste.')).toBeInTheDocument();
    expect(container.textContent).not.toContain(mockDb.customers.find(({ id }) => id === manifest.customerId)!.email);
    expect(container.textContent).not.toContain(mockDb.customers.find(({ id }) => id === manifest.customerId)!.phone);
    expect(container.textContent).not.toContain(mockDb.customers.find(({ id }) => id === manifest.customerId)!.address);
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('accepts a code from the empty verify form and reports invalid and unknown codes', async () => {
    const user = userEvent.setup();
    renderVerify('/verify');
    await user.type(screen.getByRole('textbox', { name: 'Manifest code' }), ' demo-verify-code-00000001 ');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('These details match our records.')).toBeInTheDocument();

    cleanup();
    renderVerify('/verify/short-code');
    expect(screen.getByText('Enter a valid code with at least 16 characters.')).toBeInTheDocument();

    cleanup();
    renderVerify('/verify/a-valid-length-but-unknown-code');
    expect(await screen.findByRole('heading', { name: 'Manifest not found' })).toBeInTheDocument();
    expect(screen.getByText('No manifest matches this code. Check the code and try again.')).toBeInTheDocument();
  });

  it('offers retry when the verification endpoint is temporarily unavailable', async () => {
    const manifest = mockDb.manifests[0]!;
    server.use(http.get('/api/manifests/verify/:code', () => HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'Unavailable.' }, { status: 500 })));
    renderVerify('/verify/' + encodeURIComponent(manifest.verifyCode));
    expect(await screen.findByRole('heading', { name: 'We could not check this manifest' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('keeps the typed public manifest response free of internal or personal fields', async () => {
    const manifest = mockDb.manifests[0]!;
    const publicRecord = await verifyManifest(manifest.verifyCode);
    expect(publicRecord).toMatchObject({
      manifestNumber: manifest.manifestNumber,
      facilityName: mockDb.customers.find(({ id }) => id === manifest.customerId)!.facilityName,
      issuedBy: 'MedWaste',
    });
    expect(Object.keys(publicRecord).sort()).toEqual(['facilityName', 'issuedAt', 'issuedBy', 'items', 'manifestNumber', 'totalKg']);
    expect(publicRecord.items[0]).toEqual({ wasteType: manifest.items[0]!.wasteType, recordedKg: manifest.items[0]!.actualKg });
    expect(JSON.stringify(publicRecord)).not.toMatch(/customerId|verifyCode|collectedBy|email|phone|address|notes/i);
  });
});
