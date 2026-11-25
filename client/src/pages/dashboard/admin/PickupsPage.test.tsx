import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { getCustomerManifests, getCustomerPickups, login, setAuthToken } from '../../../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { resetMockApi } from '../../../mocks/handlers';
import { addCalendarDays } from '../../../lib/calendar';
import { todayInCairo } from '../../../lib/admin/pickups';
import { formatCustomerDate } from '../../../lib/customer/format';
import { AdminPickupDetailPage } from './PickupDetailPage';
import { AdminPickupManifestsPage } from './PickupManifestsPage';
import { PickupManifestModalRoute } from './PickupManifestModalRoute';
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
      <Route path="/admin/pickups/manifests" element={<AdminPickupManifestsPage />}>
        <Route path=":number" element={<PickupManifestModalRoute />} />
      </Route>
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

  it('applies an exact calendar date from the overview link through the pickup list URL', async () => {
    const selected = mockDb.pickups[0]!;
    const excluded = mockDb.pickups.find(({ scheduledDate }) => scheduledDate !== selected.scheduledDate)!;
    const { container } = await renderAdmin(`/admin/pickups?tab=all&on=${selected.scheduledDate}`, 390);
    await waitFor(() => expect(screen.getAllByRole('link', { name: new RegExp(selected.number) }).length).toBeGreaterThan(0));
    expect(screen.queryByRole('link', { name: new RegExp(excluded.number) })).not.toBeInTheDocument();
    expect(screen.getByTestId('router-location')).toHaveTextContent(`tab=all&on=${selected.scheduledDate}`);
    expect((await axe(container)).violations).toEqual([]);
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

  it('lists manifests and opens a route-based detail modal that preserves filters', async () => {
    const user = userEvent.setup();
    const { container } = await renderAdmin('/admin/pickups/manifests');
    await user.selectOptions(await screen.findByLabelText('Issued'), 'all');
    const manifest = mockDb.manifests.slice().sort((left, right) => right.collectedAt.localeCompare(left.collectedAt) || right.manifestNumber.localeCompare(left.manifestNumber))[0]!;
    expect(await screen.findByRole('link', { name: 'Manifests' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByLabelText('Search by manifest number or verification code')).toBeInTheDocument();
    expect((await screen.findAllByText(manifest.manifestNumber)).length).toBeGreaterThan(0);
    const manifestLink = [...container.querySelectorAll<HTMLAnchorElement>('a')].find((link) => link.textContent?.includes(manifest.manifestNumber));
    expect(manifestLink).toBeDefined();
    await user.click(manifestLink!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: manifest.manifestNumber })).toBeInTheDocument();
    expect(screen.getByTestId('router-location')).toHaveTextContent(`/admin/pickups/manifests/${manifest.manifestNumber}?range=all`);
    expect((await axe(container)).violations).toEqual([]);
  });

  it('shows a not-found state for an unknown manifest route', async () => {
    await renderAdmin('/admin/pickups/manifests/MW-UNKNOWN');
    expect(await screen.findByRole('heading', { level: 3, name: 'Manifest not found' })).toBeInTheDocument();
  });

  it.each([['loading', 'status'], ['empty', 'heading'], ['error', 'alert']] as const)('supports forced manifest %s state at a narrow viewport', async (state, expectedRole) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderAdmin(`/admin/pickups/manifests?state=${state}`, 360);
    if (expectedRole === 'status') expect(await screen.findByRole('status', { name: 'Loading manifests' })).toBeInTheDocument();
    if (expectedRole === 'heading') expect(await screen.findByRole('heading', { level: 2, name: 'No manifests yet' })).toBeInTheDocument();
    if (expectedRole === 'alert') expect(await screen.findByRole('alert')).toHaveTextContent('We could not load manifests');
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('paginates 12 manifests and reports search results from the URL filters', async () => {
    const user = userEvent.setup();
    await renderAdmin('/admin/pickups/manifests?range=all');
    await screen.findByLabelText('Search by manifest number or verification code');
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('range=all&page=2'));
    await user.type(screen.getByLabelText('Search by manifest number or verification code'), 'no-such-manifest');
    expect(await screen.findByRole('heading', { level: 2, name: 'No manifests match your search' })).toBeInTheDocument();
  });

  it('creates a pickup, records collection and exposes its completed pickup and manifest to the customer', async () => {
    const user = userEvent.setup();
    const customer = mockDb.customers[0]!;
    const date = addCalendarDays(todayInCairo(), 35);
    const dateLabel = formatCustomerDate(date);
    const expectedMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00.000Z`));
    const { container } = await renderAdmin('/admin/pickups', 360);

    await user.click(await screen.findByRole('button', { name: 'Create pickup' }));
    const createDialog = await screen.findByRole('dialog');
    await user.type(within(createDialog).getByRole('combobox', { name: 'Customer facility' }), customer.facilityName);
    await user.click(await within(createDialog).findByRole('option', { name: new RegExp(customer.facilityName) }));
    await user.click(within(createDialog).getByRole('button', { name: 'Create pickup' }));
    expect(await within(createDialog).findByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(within(createDialog).getByRole('alert')).toHaveFocus();
    while (!within(createDialog).queryByRole('heading', { name: expectedMonth })) {
      await user.click(within(createDialog).getByRole('button', { name: 'Next month' }));
    }
    const calendar = within(createDialog).getByRole('grid', { name: 'Collection day' });
    await user.click(within(calendar).getByRole('button', { name: new RegExp(dateLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }));
    await user.click(within(createDialog).getByRole('checkbox', { name: 'General' }));
    await user.type(within(createDialog).getByLabelText('Estimated kilograms for General'), '7');
    await user.click(within(createDialog).getByRole('checkbox', { name: 'Infectious' }));
    await user.type(within(createDialog).getByLabelText('Estimated kilograms for Infectious'), '2');
    await user.clear(within(createDialog).getByLabelText('Collection address'));
    await user.type(within(createDialog).getByLabelText('Collection address'), '21 Test Street');
    await user.clear(within(createDialog).getByLabelText('City'));
    await user.type(within(createDialog).getByLabelText('City'), 'Cairo');
    expect(within(createDialog).getByRole('checkbox', { name: /Create as already confirmed/ })).toBeChecked();
    await user.click(within(createDialog).getByRole('button', { name: 'Create pickup' }));

    const pickupLink = await screen.findByRole('link', { name: /View pickup PU-/ });
    await user.click(pickupLink);
    const pickup = await waitFor(() => {
      const created = mockDb.pickups.find(({ customerId: owner, scheduledDate }) => owner === customer.id && scheduledDate === date && scheduledDate >= date);
      expect(created).toBeDefined();
      return created!;
    });
    expect(pickup.status).toBe('scheduled');
    expect(pickup.address).toBe('21 Test Street');
    expect(pickup.statusHistory.map(({ to }) => to)).toEqual(['requested', 'scheduled']);
    await user.click(await screen.findByRole('button', { name: 'Record collection' }));
    const collectionDialog = await screen.findByRole('dialog');
    await user.click(within(collectionDialog).getByRole('button', { name: 'Record and issue manifest' }));
    expect(await within(collectionDialog).findByRole('alert')).toHaveTextContent('Fix the highlighted collection weights');
    expect(within(collectionDialog).getByRole('alert')).toHaveFocus();
    await user.type(within(collectionDialog).getByLabelText('Collected by'), 'Mariam Khaled');
    await user.type(within(collectionDialog).getByLabelText('Actual kilograms for General'), '6.5');
    await user.click(within(collectionDialog).getByRole('button', { name: 'Remove stream Infectious' }));
    await user.selectOptions(within(collectionDialog).getByLabelText('Choose a waste stream'), 'sharps');
    await user.click(within(collectionDialog).getByRole('button', { name: 'Add stream' }));
    await user.type(within(collectionDialog).getByLabelText('Actual kilograms for Sharps'), '3');
    await user.click(within(collectionDialog).getByRole('button', { name: 'Record and issue manifest' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Collection recorded' })).toBeInTheDocument();
    const createdManifest = mockDb.manifests.find(({ pickupId }) => pickupId === pickup.id)!;
    expect(mockDb.pickups.find(({ id }) => id === pickup.id)?.status).toBe('completed');
    expect(createdManifest).toMatchObject({ totalKg: 9.5, collectedBy: 'Mariam Khaled', items: expect.arrayContaining([
      expect.objectContaining({ wasteType: 'general', actualKg: 6.5 }),
      expect.objectContaining({ wasteType: 'sharps', actualKg: 3 }),
    ]) });
    expect(createdManifest.items.some(({ wasteType }) => wasteType === 'infectious')).toBe(false);
    await user.click(screen.getByRole('button', { name: 'View manifest' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: createdManifest.manifestNumber })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);

    await login({ email: customer.email, password: DEMO_CUSTOMER_PASSWORD });
    const customerPickups = await getCustomerPickups();
    const customerManifests = await getCustomerManifests();
    expect(customerPickups.find(({ id }) => id === pickup.id)?.status).toBe('completed');
    expect(customerManifests.find(({ pickupId }) => pickupId === pickup.id)?.manifestNumber).toBe(createdManifest.manifestNumber);
  }, 30000);
});
