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
import { todayInCairo } from '../../../lib/admin/pickups';
import { AdminPickupDetailPage } from './PickupDetailPage';
import { AdminPickupManifestsPage } from './PickupManifestsPage';
import { AdminPickupsPage } from './PickupsPage';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  resetMockApi();
  setAuthToken(null);
});

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

function RouterLocation() {
  const location = useLocation();
  return <output data-testid="router-location">{`${location.pathname}${location.search}`}</output>;
}

async function renderAdmin(path: string, width = 1280) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
  const queryClient = createQueryClient();
  const view = render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><ToastProvider><AuthProvider>
    <RouterLocation /><header><h1 className="sr-only">Pickups</h1></header><main><Routes>
      <Route path="/admin/pickups" element={<AdminPickupsPage />} />
      <Route path="/admin/pickups/manifests" element={<AdminPickupManifestsPage />} />
      <Route path="/admin/pickups/:pickupId" element={<AdminPickupDetailPage />} />
    </Routes></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...view, queryClient };
}

describe('admin Pickups hub', () => {
  it('loads requested pickups and keeps filters and the responsive list accessible', async () => {
    const user = userEvent.setup();
    const { container } = await renderAdmin('/admin/pickups');
    expect(await screen.findByRole('heading', { level: 1, name: 'Pickups' })).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Pickup status tabs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Requested/ })).toHaveAttribute('aria-pressed', 'true');
    expect((await axe(container)).violations).toEqual([]);

    await user.click(screen.getByRole('button', { name: /Scheduled/ }));
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('tab=scheduled'));
    expect(screen.getByRole('button', { name: /Scheduled/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([['loading', 'status'], ['empty', 'heading'], ['error', 'alert']] as const)('supports forced %s state accessibly at a narrow viewport', async (state, expectedRole) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderAdmin(`/admin/pickups?state=${state}`, 360);
    if (expectedRole === 'status') expect(screen.getByRole('status', { name: 'Loading pickups' })).toBeInTheDocument();
    if (expectedRole === 'heading') expect(await screen.findByRole('heading', { level: 2, name: 'No pickups yet' })).toBeInTheDocument();
    if (expectedRole === 'alert') expect(await screen.findByRole('alert')).toHaveTextContent('We could not load pickups');
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('shows pickup detail, actor timeline and internal notes, with no action buttons for completed pickups', async () => {
    const completed = mockDb.pickups.find(({ status }) => status === 'completed')!;
    const { container } = await renderAdmin(`/admin/pickups/${completed.id}`, 360);
    expect(await screen.findByRole('heading', { level: 2, name: completed.number })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Status timeline' })).toHaveTextContent('MedWaste Admin');
    expect(screen.getByRole('heading', { name: 'Internal notes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm date' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reschedule' })).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('opens the confirmation date dialog and accepts an off-plan date', async () => {
    const user = userEvent.setup();
    const requested = mockDb.pickups.find(({ status }) => status === 'requested')!;
    const { container } = await renderAdmin(`/admin/pickups/${requested.id}`);
    expect(await screen.findByRole('heading', { level: 2, name: requested.number })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm date' }));
    const dialog = await screen.findByRole('dialog');
    const calendar = within(dialog).getByRole('grid', { name: 'Choose a pickup date' });
    const availableDate = within(calendar).getAllByRole('button').find((button) => button.getAttribute('aria-disabled') === 'false');
    expect(availableDate).toBeDefined();
    await user.click(availableDate!);
    expect((await axe(container)).violations).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Confirm pickup' }));
    await waitFor(() => expect(mockDb.pickups.find(({ id }) => id === requested.id)?.status).toBe('scheduled'));
    expect((mockDb.pickups.find(({ id }) => id === requested.id)?.scheduledDate ?? '') >= todayInCairo()).toBe(true);
  });

  it('shows a not-found state for an unknown pickup id', async () => {
    await renderAdmin('/admin/pickups/unknown-pickup');
    expect(await screen.findByRole('heading', { level: 2, name: 'Pickup not found' })).toBeInTheDocument();
  });

  it('uses cancellation-specific wording for the customer request reason in the timeline', async () => {
    const index = mockDb.pickups.findIndex(({ status }) => status === 'requested');
    const pickup = mockDb.pickups[index]!;
    mockDb.pickups[index] = {
      ...pickup,
      status: 'cancelled',
      statusHistory: [...pickup.statusHistory, {
        id: `${pickup.id}-cancelled`, pickupId: pickup.id, from: 'requested', to: 'cancelled',
        actor: { id: 'user-admin-demo', role: 'admin' }, actorName: 'MedWaste Admin', actorRole: 'admin',
        reason: 'customer_request', note: 'Cancellation requested by the facility.', timestamp: new Date().toISOString(),
      }],
    };
    await renderAdmin(`/admin/pickups/${pickup.id}`);
    expect(await screen.findByText(/Reason: Customer requested cancellation/)).toBeInTheDocument();
    expect(screen.queryByText(/Reason: Customer requested a new date/)).not.toBeInTheDocument();
  });

  it('keeps detail loading, not-found and error states accessible on desktop and mobile', async () => {
    vi.stubEnv('DEV', true);
    for (const [state, width] of [['loading', 360], ['empty', 1280], ['error', 360]] as const) {
      const { container, unmount } = await renderAdmin(`/admin/pickups/pickup-demo-01?state=${state}`, width);
      if (state === 'loading') expect(screen.getByRole('status', { name: 'Loading pickup details' })).toBeInTheDocument();
      if (state === 'empty') expect(await screen.findByRole('heading', { level: 2, name: 'Pickup not found' })).toBeInTheDocument();
      if (state === 'error') expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this pickup');
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });

  it('renders the manifests placeholder with a valid heading hierarchy', async () => {
    const { container } = await renderAdmin('/admin/pickups/manifests');
    expect(await screen.findByRole('heading', { level: 2, name: 'Manifest management is coming in a later phase.' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});
