import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import type { Pickup } from '@medwaste/shared';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { login } from '../../../lib/api';
import { DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { PickupsPage } from './PickupsPage';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

function RouterLocation() {
  const location = useLocation();
  return <output data-testid="router-location">{`${location.pathname}${location.search}`}</output>;
}

async function renderPickups({ query = '', width = 1280, extraPickups = 0 }: { query?: string; width?: number; extraPickups?: number } = {}) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
  const customer = mockDb.customers[0]!;
  const source = mockDb.pickups.find(({ customerId }) => customerId === customer.id)!;
  for (let index = 0; index < extraPickups; index += 1) {
    const createdAt = new Date(Date.UTC(2025, 0, index + 1)).toISOString();
    const id = `pickup-test-${index}`;
    const clone: Pickup = {
      ...structuredClone(source), id, number: `PU-2025-${String(index + 20).padStart(4, '0')}`, status: 'requested',
      scheduledDate: '2026-12-07', items: [{ id: `${id}-item`, wasteType: 'general', estimatedKg: 2 }],
      statusHistory: [{ ...source.statusHistory[0]!, id: `${id}-history`, pickupId: id, timestamp: createdAt }],
      createdAt, updatedAt: createdAt,
    };
    mockDb.pickups.push(clone);
  }
  const client = createQueryClient();
  const result = render(<MemoryRouter initialEntries={[`/app/pickups${query}`]}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
    <RouterLocation /><header><h1 className="sr-only">Pickups</h1></header><main><PickupsPage /></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...result, client };
}

describe('customer Pickups page', () => {
  it('loads the list, synchronizes filters/search/page to the URL, and opens pickup details', async () => {
    const user = userEvent.setup();
    await renderPickups({ extraPickups: 9 });
    expect(await screen.findByRole('heading', { level: 1, name: 'Pickups' })).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Filter pickups' })).toBeInTheDocument();
    expect(screen.getByText('Showing 1–8 of 15')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request Pickup' })).toHaveAttribute('href', '/app/pickups/new');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('page=2'));
    expect(screen.getByText('Showing 9–15 of 15')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(screen.getByTestId('router-location')).not.toHaveTextContent('page=2'));
    await user.click(screen.getByRole('button', { name: /Active/ }));
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('tab=active'));
    await user.type(screen.getByRole('searchbox', { name: 'Search pickups' }), 'PU-2025-0028');
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('q=PU-2025-0028'));
    expect((await screen.findAllByText('PU-2025-0028')).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole('link', { name: /Open details for/ })[0]!);
    expect(screen.getByTestId('router-location')).toHaveTextContent('/app/pickups/');
  });

  it('canonicalizes invalid query values and reports no matching results', async () => {
    const user = userEvent.setup();
    await renderPickups({ query: '?tab=made-up&page=-5&q=%20%20' });
    await screen.findByRole('heading', { level: 1, name: 'Pickups' });
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('/app/pickups'));
    await user.type(screen.getByRole('searchbox', { name: 'Search pickups' }), 'no-such-pickup');
    expect(await screen.findByRole('heading', { level: 2, name: 'No pickups match these filters' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Clear filters' }).length).toBeGreaterThan(0);
  });

  it('shows the empty pickup state and remains accessible on desktop and mobile', async () => {
    for (const width of [1280, 360]) {
      vi.stubEnv('DEV', true);
      const { container, unmount } = await renderPickups({ query: '?state=empty', width });
      expect(await screen.findByRole('heading', { level: 2, name: 'No pickups yet' })).toBeInTheDocument();
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });

  it.each([['loading', 'status'], ['error', 'alert']] as const)('supports the forced %s state at desktop and mobile widths', async (state, role) => {
    vi.stubEnv('DEV', true);
    for (const width of [1280, 360]) {
      const { container, unmount } = await renderPickups({ query: `?state=${state}`, width });
      if (role === 'status') expect(screen.getByRole('status', { name: 'Loading pickup history' })).toBeInTheDocument();
      else expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your pickups');
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });
});
