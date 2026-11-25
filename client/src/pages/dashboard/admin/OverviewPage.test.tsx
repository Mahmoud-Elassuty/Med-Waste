import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { login, setAuthToken } from '../../../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, mockDb } from '../../../mocks/db';
import { resetMockApi } from '../../../mocks/handlers';
import { OverviewPage } from './OverviewPage';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
beforeEach(() => { resetMockApi(); setAuthToken(null); });

function LocationOutput() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

async function renderOverview(path = '/admin/overview', width = 1280) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: Infinity } } });
  const view = render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><ToastProvider><AuthProvider>
    <LocationOutput /><main id="main-content"><h1>Overview</h1><Routes>
      <Route path="/admin/overview" element={<OverviewPage />} />
      <Route path="/admin/pickups/*" element={<h2>Pickups</h2>} />
      <Route path="/admin/customers/*" element={<h2>Customers</h2>} />
      <Route path="/admin/inquiries" element={<h2>Inquiries</h2>} />
      <Route path="/admin/shop/*" element={<h2>Shop</h2>} />
    </Routes></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...view, queryClient };
}

describe('admin daily overview', () => {
  it.each([360, 390, 768, 1024, 1280, 1536])('renders the busy work queues, accessible links, and internal week scroller at %ipx', async (width) => {
    const { container } = await renderOverview('/admin/overview?scenario=busy', width);
    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(await screen.findByText(/Daily operations queue/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Pickups today: 5/ })).toHaveAttribute('href', '/admin/pickups?tab=all&date=today');
    expect(screen.getByRole('link', { name: /Awaiting confirmation: 8/ })).toHaveAttribute('href', '/admin/pickups?tab=requested');
    expect(screen.getByRole('link', { name: /Low stock: 2/ })).toHaveAttribute('href', '/admin/shop?filter=low-stock');
    expect(screen.getByRole('link', { name: 'View schedule' })).toHaveAttribute('href', '/admin/pickups?tab=scheduled&date=week');
    expect(screen.getByRole('heading', { level: 2, name: 'Requested pickups' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Pending subscriptions' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'New inquiries' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Open shop orders' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Confirm date for/ }).length).toBeGreaterThan(0);
    expect(screen.getByTestId('overview-week-scroll').className).toContain('overflow-x-auto');
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

  it.each([360, 390, 768, 1024, 1280, 1536])('derives the quiet day by clearing each queue at %ipx', async (width) => {
    const { container } = await renderOverview('/admin/overview?scenario=quiet', width);
    expect(await screen.findByText(/All queues are clear/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Nothing waiting for confirmation' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'No pending subscriptions' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'No unread inquiries' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'No open shop orders' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

  it('opens the existing confirm and activate dialogs and refreshes the model after success', async () => {
    const user = userEvent.setup();
    const { container } = await renderOverview();
    expect(await screen.findByText('8', { selector: 'p' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /Confirm date for/ })[0]!);
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Confirm pickup date/ })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Confirm pickup' }));
    await waitFor(() => expect(mockDb.pickups.filter(({ status }) => status === 'requested')).toHaveLength(7));
    await waitFor(() => expect(screen.getByRole('link', { name: /Awaiting confirmation: 7/ })).toBeInTheDocument());
    expect(await screen.findByText('Pickup date confirmed.')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Activate subscription for/ })[0]!);
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Activate plan' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Activate plan' }));
    await waitFor(() => expect(mockDb.subscriptions.filter(({ status }) => status === 'pending')).toHaveLength(2));
    await waitFor(() => expect(screen.getByRole('link', { name: /Active subscriptions:/ })).toHaveTextContent('2 pending activation'));
    expect((await axe(container)).violations).toEqual([]);
  });

  it('supports exact-date links and refresh without a page-level horizontal scroller', async () => {
    const user = userEvent.setup();
    const { container } = await renderOverview('/admin/overview', 390);
    const todayColumn = await screen.findByRole('link', { name: /today.*5 pickups/i });
    expect(todayColumn.getAttribute('href')).toMatch(/^\/admin\/pickups\?tab=all&on=\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByRole('button', { name: 'Refresh overview' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Refresh overview' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Recent activity' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });

  it.each([360, 390, 768, 1024, 1280, 1536])('renders accessible forced loading and error states at %ipx', async (width) => {
    vi.stubEnv('DEV', true);
    const loading = await renderOverview('/admin/overview?state=loading', width);
    expect(await screen.findByRole('status', { name: 'Loading admin overview' })).toBeInTheDocument();
    expect((await axe(loading.container)).violations).toEqual([]);
    cleanup();
    const error = await renderOverview('/admin/overview?state=error', width);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load overview');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect((await axe(error.container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });
});
