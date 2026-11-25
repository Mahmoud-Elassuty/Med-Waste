import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { login } from '../../../lib/api';
import { DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { PickupDetailPage } from './PickupDetailPage';

afterEach(cleanup);

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

async function renderDetail(id: string, width = 1280, query = '') {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
  const client = createQueryClient();
  const result = render(<MemoryRouter initialEntries={[`/app/pickups/${id}${query}`]}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
    <header><h1 className="sr-only">Pickups</h1></header><main><Routes><Route path="/app/pickups/:pickupId" element={<PickupDetailPage />} /></Routes></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...result, client };
}

describe('customer Pickup detail', () => {
  it('shows the lifecycle, item weights, manifest verification, and profile collection point', async () => {
    const index = mockDb.pickups.findIndex(({ id }) => id === 'pickup-demo-01');
    const pickup = mockDb.pickups[index]!;
    mockDb.pickups[index] = { ...pickup, items: pickup.items.map((item, itemIndex) => itemIndex === 0 ? { ...item, actualKg: 10 } : item) };
    const { container } = await renderDetail('pickup-demo-01');
    expect(await screen.findByRole('heading', { level: 2, name: /PU-/ })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Status timeline' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Verify record' })).toHaveAttribute('href', expect.stringMatching(/^\/verify\//));
    expect(screen.getByText('Nile Family Clinic')).toBeInTheDocument();
    expect(screen.getByText('Collected by Collection Clerk')).toBeInTheDocument();
    expect(screen.getAllByText('Actual weight').length).toBeGreaterThan(0);
    expect(screen.getByText('+2 kg vs. estimated')).toBeInTheDocument();
    expect(screen.queryByText(/driver|time window/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel pickup' })).toBeDisabled();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('does not show a collector when the manifest has no collectedBy value', async () => {
    await renderDetail('pickup-demo-02');
    expect(await screen.findByRole('heading', { name: /PU-/ })).toBeInTheDocument();
    expect(screen.queryByText(/Collected by/)).not.toBeInTheDocument();
  });

  it('confirms cancellation only for requested or scheduled pickups', async () => {
    const user = userEvent.setup();
    const requested = mockDb.pickups.find(({ id }) => id === 'pickup-demo-05')!;
    await renderDetail(requested.id);
    const cancelButton = await screen.findByRole('button', { name: 'Cancel pickup' });
    expect(cancelButton).toBeEnabled();
    await user.click(cancelButton);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Cancel this pickup?' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Confirm cancellation' }));
    await waitFor(() => expect(mockDb.pickups.find(({ id }) => id === requested.id)?.status).toBe('cancelled'));
    expect(screen.getAllByText('Cancelled').length).toBeGreaterThan(0);
  });

  it('shows a not-found state for an unknown pickup and does not expose cancellation for a terminal state', async () => {
    const missing = await renderDetail('pickup-does-not-exist');
    expect(await screen.findByRole('heading', { level: 2, name: 'Pickup not found' })).toBeInTheDocument();
    missing.unmount();

    await renderDetail('pickup-demo-06');
    expect(await screen.findByRole('button', { name: 'Cancel pickup' })).toBeDisabled();
    expect(screen.getByText(/can’t be cancelled/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Collection record' })).not.toBeInTheDocument();
  });

  it('remains accessible at a narrow viewport', async () => {
    const { container } = await renderDetail('pickup-demo-01', 360);
    await screen.findByRole('heading', { level: 1, name: 'Pickups' });
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it.each([360, 1280])('keeps forced detail loading, empty, and error states accessible at %ipx', async (width) => {
    vi.stubEnv('DEV', true);
    const loading = await renderDetail('pickup-demo-01', width, '?state=loading');
    expect(screen.getByRole('status', { name: 'Loading pickup details' })).toBeInTheDocument();
    expect((await axe(loading.container)).violations).toEqual([]);
    loading.unmount();

    const empty = await renderDetail('pickup-demo-01', width, '?state=empty');
    expect(await screen.findByRole('heading', { level: 2, name: 'Pickup not found' })).toBeInTheDocument();
    expect((await axe(empty.container)).violations).toEqual([]);
    empty.unmount();

    const error = await renderDetail('pickup-demo-01', width, '?state=error');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this pickup');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect((await axe(error.container)).violations).toEqual([]);
  });
});
