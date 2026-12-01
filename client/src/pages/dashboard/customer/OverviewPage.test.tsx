import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { http, HttpResponse } from 'msw';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { getAuthToken, login } from '../../../lib/api';
import { DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { server } from '../../../mocks/server';
import { CustomerLayout } from '../../../layouts/CustomerLayout';
import { RequireRole } from '../../../routes/AuthGuards';
import { OverviewPage } from './OverviewPage';
import { usageForPeriod } from '../../../lib/customer/logic';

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

async function renderOverview({ email = 'mariam@nileclinic.medwaste.test', query = '', width = 1280 }: { email?: string; query?: string; width?: number } = {}) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email, password: DEMO_CUSTOMER_PASSWORD });
  const client = createQueryClient();
  const result = render(<MemoryRouter initialEntries={[`/app${query}`]}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
    <header><h1 className="sr-only">Overview</h1></header><main><OverviewPage /></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...result, client };
}

describe('customer Overview', () => {
  it('renders the active plan, actual monthly weight, upcoming pickup, recent history, and latest verifiable manifest', async () => {
    await renderOverview();
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Overview' })).not.toBeInTheDocument();
    expect(await screen.findByText('Nile Family Clinic · Cairo')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Monthly subscription usage' })).toHaveAttribute('aria-valuemax', '100');
    const subscription = mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-1')!;
    const currentUsage = usageForPeriod(mockDb.pickups.filter(({ customerId }) => customerId === subscription.customerId), subscription);
    expect(screen.getByRole('progressbar', { name: 'Monthly subscription usage' })).toHaveAttribute('aria-valuenow', String(currentUsage));
    expect(screen.getByRole('link', { name: 'Request Pickup' })).toHaveAttribute('href', '/app/pickups/new');
    expect(screen.getAllByText('Next pickup').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 2, name: 'Recent pickups' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Latest manifest' })).toBeInTheDocument();
    const latestManifestCard = screen.getByRole('region', { name: 'Latest manifest' });
    expect(within(latestManifestCard).getByRole('link', { name: 'Verify' })).toHaveAttribute('href', expect.stringMatching(/^\/verify\//));
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
    expect(screen.getAllByRole('row')).toHaveLength(6);
  });

  it('shows an activation checklist only for a customer with no pickup history', async () => {
    await renderOverview({ email: 'salma@gizalab.medwaste.test' });
    expect(await screen.findByRole('heading', { level: 2, name: 'A few steps to get started' })).toBeInTheDocument();
    const checklist = screen.getByRole('list', { name: 'Activation checklist' });
    expect(within(checklist).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: 'Request Pickup' }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    expect(screen.getAllByText('Active subscription required').length).toBeGreaterThan(0);
    expect(mockDb.pickups.some(({ customerId }) => customerId === 'customer-demo-3')).toBe(false);
  });

  it.each([
    ['active', 'mariam@nileclinic.medwaste.test', 'Active'],
    ['pending', 'omar@gardencity.medwaste.test', 'Pending'],
    ['none', 'salma@gizalab.medwaste.test', null],
    ['expired', 'karim@maadicare.medwaste.test', 'Expired'],
    ['cancelled', 'yasmin@imbabaclinic.medwaste.test', 'Cancelled'],
  ] as const)('renders the %s subscription state accessibly at desktop and mobile widths', async (_state, email, badge) => {
    for (const width of [1280, 360]) {
      const { container, unmount } = await renderOverview({ email, width });
      await screen.findByRole('heading', { level: 1, name: 'Overview' });
      if (badge) expect((await screen.findAllByText(badge)).length).toBeGreaterThan(0);
      if (_state === 'active') expect(screen.getByRole('link', { name: 'Request Pickup' })).toHaveAttribute('href', '/app/pickups/new');
      else {
        expect(screen.getAllByRole('button', { name: 'Request Pickup' }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
        expect(screen.getAllByText('Active subscription required').length).toBeGreaterThan(0);
      }
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });

  it.each([
    ['loading', 'status'],
    ['empty', 'heading'],
    ['error', 'alert'],
  ] as const)('renders the forced %s state at desktop and mobile widths', async (state, role) => {
    vi.stubEnv('DEV', true);
    for (const width of [1280, 360]) {
      const { container, unmount } = await renderOverview({ query: `?state=${state}`, width });
      if (role === 'status') expect(screen.getByRole('status', { name: 'Loading customer overview' })).toBeInTheDocument();
      if (role === 'heading') expect(await screen.findByRole('heading', { level: 2, name: 'Your overview is ready when activity is available' })).toBeInTheDocument();
      if (role === 'alert') expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your overview');
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });

  it('shows the contact name once in the sidebar account card without a duplicate topbar label', async () => {
    await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    const client = createQueryClient();
    render(<MemoryRouter initialEntries={['/app']}><QueryClientProvider client={client}><ToastProvider><AuthProvider><CustomerLayout /></AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
    await screen.findByText('Mariam Khaled');
    const account = await screen.findByRole('region', { name: 'Account' });
    expect(within(account).getByText('Mariam Khaled')).toBeInTheDocument();
    expect(screen.getAllByText('Mariam Khaled')).toHaveLength(1);
  });

  it('clears an expired API session and redirects the protected customer route to login with its return path', async () => {
    await login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD });
    server.use(http.get('/api/me/profile', () => HttpResponse.json({ code: 'UNAUTHORIZED', message: 'Session expired.' }, { status: 401 })));
    const client = createQueryClient();
    render(<MemoryRouter initialEntries={['/app?section=service']}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
      <RouterLocation /><RequireRole role="customer"><CustomerLayout /><OverviewPage /></RequireRole>
    </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('/login?next=%2Fapp%3Fsection%3Dservice'));
    expect(getAuthToken()).toBeNull();
  });

  it('supports the development-only subscription override without mutating the seeded API subscription', async () => {
    vi.stubEnv('DEV', true);
    await renderOverview({ query: '?sub=none' });
    expect(await screen.findByText('Choose a plan to start requesting pickups')).toBeInTheDocument();
    expect(mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-1')?.status).toBe('active');
    expect(screen.getAllByRole('button', { name: 'Request Pickup' }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });
});
