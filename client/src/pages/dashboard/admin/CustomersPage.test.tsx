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
import { AdminCustomersPage } from './CustomersPage';
import { CustomerDetailPage } from './CustomerDetailPage';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
beforeEach(() => { resetMockApi(); setAuthToken(null); });

function QueryLocation() {
  const location = useLocation();
  return <output data-testid="router-location">{`${location.pathname}${location.search}`}</output>;
}

async function renderAdmin(path: string, width = 1280) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const view = render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><ToastProvider><AuthProvider>
    <QueryLocation /><h1 className="sr-only">Admin dashboard</h1><Routes>
      <Route path="/admin/customers" element={<AdminCustomersPage />} />
      <Route path="/admin/customers/:id" element={<CustomerDetailPage />} />
      <Route path="/admin/pickups" element={<h2>Pickups</h2>} />
      <Route path="/admin/pickups/:id" element={<h2>Pickup detail</h2>} />
      <Route path="/admin/shop" element={<h2>Shop orders</h2>} />
      <Route path="/admin/inquiries" element={<h2>Inquiries</h2>} />
    </Routes>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...view, queryClient };
}

function customerForStatus(status: 'pending' | 'active' | 'expired' | 'cancelled') {
  const subscription = mockDb.subscriptions.find((entry) => entry.status === status)!;
  return { customer: mockDb.customers.find(({ id }) => id === subscription.customerId)!, subscription };
}

describe('admin Customers hub', () => {
  it.each([360, 390, 768, 1024, 1280, 1536])('shows 42 facilities, real table/card semantics and detail links at %ipx', async (width) => {
    const user = userEvent.setup();
    const { container } = await renderAdmin('/admin/customers', width);
    expect(await screen.findByRole('heading', { level: 2, name: 'Customers' })).toBeInTheDocument();
    expect(await screen.findByText('Showing 1-10 of 42 facilities')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Customers' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Alexandria Family Clinic/ })[0]).toHaveAttribute('href', expect.stringMatching(/^\/admin\/customers\//));
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('page=2'));
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

  it.each([360, 390, 768, 1024, 1280, 1536])('keeps the customer detail render within the viewport at %ipx', async (width) => {
    const { customer } = customerForStatus('active');
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, width);
    expect(await screen.findByRole('heading', { level: 2, name: customer.facilityName })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

  it('syncs status, search, quick pills, pagination and invalid URL filters', async () => {
    const user = userEvent.setup();
    await renderAdmin('/admin/customers?status=unknown&package=invalid&pill=broken&page=-1&q=NoSuchFacility', 1280);
    expect(await screen.findByRole('heading', { level: 2, name: 'No customers match your filters' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Clear' })[0]!);
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('/admin/customers'));
    await user.click(screen.getAllByRole('button', { name: /Pending activation/ })[0]!);
    await waitFor(() => expect(screen.getByTestId('router-location')).toHaveTextContent('pill=pending'));
    expect(screen.getAllByRole('button', { name: /Pending activation/ })[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('link', { name: /Garden City Medical Center/ }).length).toBeGreaterThan(0);
  });

  it.each([['loading', 'status'], ['empty', 'heading'], ['error', 'alert']] as const)('renders the forced %s list state on mobile', async (state, expectedRole) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderAdmin(`/admin/customers?state=${state}`, 360);
    if (expectedRole === 'status') expect(await screen.findByRole('status', { name: 'Customers' })).toBeInTheDocument();
    if (expectedRole === 'heading') expect(await screen.findByRole('heading', { level: 2, name: 'No customers yet' })).toBeInTheDocument();
    if (expectedRole === 'alert') expect(await screen.findByRole('alert')).toHaveTextContent('We could not load customers');
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it.each(['pending', 'active', 'expired', 'cancelled'] as const)('shows the correct %s subscription actions and stays accessible', async (status) => {
    const { customer } = customerForStatus(status);
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 390);
    expect(await screen.findByRole('heading', { level: 2, name: customer.facilityName })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Subscription management' })).toBeInTheDocument();
    if (status === 'pending') expect(screen.getByRole('button', { name: 'Activate plan' })).toBeInTheDocument();
    if (status === 'active') {
      expect(screen.getByRole('button', { name: 'Extend period' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Change package' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel subscription' })).toBeInTheDocument();
    }
    if (status === 'expired' || status === 'cancelled') expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });

  it('shows no-subscription and over-limit detail variants', async () => {
    const noSubCustomer = mockDb.customers.find(({ id }) => !mockDb.subscriptions.some((subscription) => subscription.customerId === id))!;
    const { container, unmount } = await renderAdmin(`/admin/customers/${noSubCustomer.id}`, 360);
    expect(await screen.findByText('The customer has not requested a plan yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign a plan' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    unmount();

    const overLimit = mockDb.customers.find(({ facilityName }) => facilityName === 'Alexandria Family Clinic')!;
    const overView = await renderAdmin(`/admin/customers/${overLimit.id}`, 1280);
    expect(await screen.findByText(/Over by .*about .* overage/)).toBeInTheDocument();
    expect((await axe(overView.container)).violations).toEqual([]);
  });

  it('matches customer inquiries by email without regard to case and links the request to Inquiries', async () => {
    const customer = mockDb.customers[0]!;
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 1280);
    expect(await screen.findByRole('link', { name: 'Plan change request' })).toHaveAttribute('href', '/admin/inquiries');
    expect(screen.getByText('Plan change')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('activates a pending request from its requested package and announces computed dates', async () => {
    const user = userEvent.setup();
    const { customer, subscription } = customerForStatus('pending');
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 390);
    await user.click(await screen.findByRole('button', { name: 'Activate plan' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Activate plan' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Package')).toHaveValue(subscription.packageId);
    expect(within(dialog).getByRole('status')).toHaveTextContent('Computed end date');
    expect((await axe(container)).violations).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Activate plan' }));
    await waitFor(() => expect(mockDb.subscriptions.find(({ id }) => id === subscription.id)?.status).toBe('active'));
  });

  it.each(['expired', 'cancelled'] as const)('opens the reactivation dialog for %s subscriptions', async (status) => {
    const user = userEvent.setup();
    const { customer } = customerForStatus(status);
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 390);
    await user.click(await screen.findByRole('button', { name: 'Reactivate' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Reactivate subscription' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('opens the assignment dialog for a customer without a subscription', async () => {
    const user = userEvent.setup();
    const customer = mockDb.customers.find(({ id }) => !mockDb.subscriptions.some((subscription) => subscription.customerId === id))!;
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 390);
    await user.click(await screen.findByRole('button', { name: 'Assign a plan' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Assign a plan' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('opens the edit drawer, validates shared fields, reports duplicate email and disables save until dirty', async () => {
    const user = userEvent.setup();
    const customer = mockDb.customers[0]!;
    const otherCustomer = mockDb.customers.find(({ id }) => id !== customer.id)!;
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 390);
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    const drawer = await screen.findByRole('dialog');
    const save = within(drawer).getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    const phone = within(drawer).getByLabelText('Phone');
    await user.clear(phone);
    await user.type(phone, '123');
    expect(save).toBeEnabled();
    await user.click(save);
    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Please correct the highlighted fields.');
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    const email = within(drawer).getByLabelText('Email');
    await user.clear(phone);
    await user.type(phone, customer.phone);
    await user.clear(email);
    await user.type(email, otherCustomer.email);
    await user.click(save);
    expect(await within(drawer).findByText('An account with this email already exists.')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('shows NotFound for an unknown customer and supports forced error/loading variants', async () => {
    const notFound = await renderAdmin('/admin/customers/unknown-customer');
    expect(await screen.findByRole('heading', { level: 2, name: 'Customer not found' })).toBeInTheDocument();
    expect((await axe(notFound.container)).violations).toEqual([]);
    notFound.unmount();

    vi.stubEnv('DEV', true);
    for (const [state, expected] of [['loading', 'Loading customer details'], ['error', 'We could not load this customer']] as const) {
      const view = await renderAdmin(`/admin/customers/${mockDb.customers[0]!.id}?state=${state}`, 360);
      if (state === 'loading') expect(await screen.findByRole('status', { name: expected })).toBeInTheDocument();
      else expect(await screen.findByRole('alert')).toHaveTextContent(expected);
      expect((await axe(view.container)).violations).toEqual([]);
      view.unmount();
    }
  });

  it.each(['extend', 'change', 'cancel'] as const)('opens the %s subscription dialog accessibly', async (action) => {
    const user = userEvent.setup();
    const { customer } = customerForStatus('active');
    const labels = { extend: 'Extend period', change: 'Change package', cancel: 'Cancel subscription' } as const;
    const { container } = await renderAdmin(`/admin/customers/${customer.id}`, 360);
    await user.click(await screen.findByRole('button', { name: labels[action] }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});
