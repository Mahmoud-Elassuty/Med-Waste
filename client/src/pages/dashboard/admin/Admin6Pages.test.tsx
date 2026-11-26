import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { login, setAuthToken, updateAdminSettings } from '../../../lib/api';
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { resetMockApi } from '../../../mocks/handlers';
import { SubscriptionPage } from '../customer/SubscriptionPage';
import { ProductsPage } from './shop/ProductsPage';
import { CustomerDetailPage } from './CustomerDetailPage';
import { AdminCustomersPage } from './CustomersPage';
import { InquiriesPage } from './InquiriesPage';
import { PackagesPage } from './PackagesPage';
import { AdminSettingsPage } from './SettingsPage';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });
beforeEach(() => { resetMockApi(); setAuthToken(null); });

function LocationHeading() {
  const location = useLocation();
  const page = location.pathname === '/admin/inquiries' ? 'Inquiries'
    : location.pathname === '/admin/packages' ? 'Packages'
      : location.pathname === '/admin/settings' ? 'Settings'
        : location.pathname === '/admin/customers' ? 'Customers'
          : location.pathname === '/app/subscription' ? 'Subscription' : 'Customer';
  return <><output data-testid="location">{`${location.pathname}${location.search}`}</output><h1 className="sr-only">{page}</h1></>;
}

async function renderAdmin(path: string, width = 1280) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: Infinity } } });
  const view = render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><ToastProvider><AuthProvider>
    <LocationHeading /><Routes>
      <Route path="/admin/inquiries" element={<InquiriesPage />} />
      <Route path="/admin/packages" element={<PackagesPage />} />
      <Route path="/admin/settings" element={<AdminSettingsPage />} />
      <Route path="/admin/customers" element={<AdminCustomersPage />} />
      <Route path="/admin/customers/:id" element={<CustomerDetailPage />} />
      <Route path="/admin/shop" element={<ProductsPage />} />
    </Routes>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...view, queryClient };
}

describe('admin Inquiries screen', () => {
  it('normalizes filters, opens the overview-linked inquiry, supports customer actions and stores private notes', async () => {
    const user = userEvent.setup();
    const { container } = await renderAdmin('/admin/inquiries?tab=invalid&type=invalid&page=-1&id=inquiry-demo-3', 360);
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByRole('heading', { level: 2, name: 'Mariam Khaled' })).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: 'Open customer' })).toHaveAttribute('href', `/admin/customers/${mockDb.customers[0]!.id}`);
    expect(within(drawer).getByRole('link', { name: 'Reply by email' })).toHaveAttribute('href', expect.stringContaining('subject=Re%3A%20Plan%20change%20request'));
    expect(within(drawer).getByRole('link', { name: 'Open customer to change package' })).toHaveAttribute('href', expect.stringContaining('?dialog=change'));
    await user.type(within(drawer).getByLabelText('Add an internal note'), 'Call during clinic hours.');
    await user.click(within(drawer).getByRole('button', { name: 'Save note' }));
    await waitFor(() => expect(mockDb.inquiryNotes).toHaveLength(1));
    expect(mockDb.inquiryNotes[0]).toMatchObject({ inquiryId: 'inquiry-demo-3', text: 'Call during clinic hours.' });
    expect((await axe(container)).violations).toEqual([]);
    await user.click(within(drawer).getByRole('button', { name: 'Mark as handled' }));
    await waitFor(() => expect(mockDb.inquiries.find(({ id }) => id === 'inquiry-demo-3')?.status).toBe('handled'));
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('opens the customer package-change dialog from a matched inquiry', async () => {
    const user = userEvent.setup();
    await renderAdmin('/admin/inquiries?id=inquiry-demo-3', 1280);
    await user.click(await screen.findByRole('link', { name: 'Open customer to change package' }));
    expect(await screen.findByRole('dialog', { name: 'Change package' })).toBeInTheDocument();
  });

  it('syncs inquiry tabs and filters in the URL and has an accessible desktop table', async () => {
    const user = userEvent.setup();
    const { container } = await renderAdmin('/admin/inquiries?tab=handled', 1280);
    expect(await screen.findByRole('table', { name: 'Inquiries' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Handled/ })).toHaveAttribute('aria-current', 'page');
    await user.selectOptions(screen.getByLabelText('Filter by inquiry type'), 'renewal');
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('type=renewal'));
    await user.type(screen.getByRole('searchbox', { name: 'Search sender, facility, subject, or message' }), 'no match');
    expect(await screen.findByRole('heading', { name: /No inquiries match these filters/ })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it.each(['loading', 'empty', 'error'] as const)('renders the forced %s state accessibly on mobile', async (state) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderAdmin(`/admin/inquiries?state=${state}`, 390);
    if (state === 'loading') expect(await screen.findByRole('status', { name: 'Loading inquiries' })).toBeInTheDocument();
    if (state === 'empty') expect(await screen.findByRole('heading', { name: 'No messages yet' })).toBeInTheDocument();
    if (state === 'error') expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });

  it.each([360, 1280])('keeps the inquiry drawer accessible at %ipx', async (width) => {
    const { container } = await renderAdmin('/admin/inquiries?id=inquiry-demo-1', width);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});

describe('admin Packages screen', () => {
  it('shows all plans and subscriber counts; validates pickup days and confirms changed prices', async () => {
    const user = userEvent.setup();
    const { container } = await renderAdmin('/admin/packages', 1280);
    expect(await screen.findByRole('heading', { name: 'Basic' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Standard' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Premium' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'View customers' })[0]).toHaveAttribute('href', expect.stringContaining('package=basic&status=active'));
    await user.click(screen.getAllByRole('button', { name: 'Edit plan' })[1]!);
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText(/Changes apply to all/)).toBeInTheDocument();
    await user.clear(within(drawer).getByLabelText('Pickups per week'));
    await user.type(within(drawer).getByLabelText('Pickups per week'), '1');
    await user.click(within(drawer).getByRole('button', { name: 'Save plan' }));
    expect(await within(drawer).findAllByText('Select exactly 1 days')).toHaveLength(2);
    expect(document.activeElement).toHaveAttribute('role', 'alert');
    await user.clear(within(drawer).getByLabelText('Pickups per week'));
    await user.type(within(drawer).getByLabelText('Pickups per week'), '2');
    await user.clear(within(drawer).getByLabelText('Price per month (EGP)'));
    await user.type(within(drawer).getByLabelText('Price per month (EGP)'), '2900');
    await user.click(within(drawer).getByRole('button', { name: 'Save plan' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Confirm price change' });
    expect(await within(confirmation).findAllByText('Price changes are shown to all subscribers immediately. Save changes?')).toHaveLength(2);
    expect((await axe(container)).violations).toEqual([]);
    await user.click(within(confirmation).getByRole('button', { name: 'Save plan' }));
    await waitFor(() => expect(mockDb.packages.find(({ code }) => code === 'standard')?.priceMonthlyPiasters).toBe(290000));
  });

  it.each(['loading', 'error'] as const)('renders the forced %s state accessibly on mobile', async (state) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderAdmin(`/admin/packages?state=${state}`, 360);
    if (state === 'loading') expect(await screen.findByRole('status', { name: 'Loading packages' })).toBeInTheDocument();
    if (state === 'error') expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('keeps the edit drawer accessible on mobile and applies the configured stock threshold in Shop', async () => {
    vi.stubEnv('DEV', true);
    const user = userEvent.setup();
    const { container, unmount } = await renderAdmin('/admin/packages', 360);
    await user.click((await screen.findAllByRole('button', { name: 'Edit plan' }))[0]!);
    expect(await screen.findByRole('dialog', { name: 'Edit Basic plan' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    unmount();

    await updateAdminSettings({ lowStockThreshold: 3, renewalWindowDays: 7 });
    const productsPage = await renderAdmin('/admin/shop?filter=low-stock', 390);
    const expected = mockDb.products.filter(({ isActive, stock }) => isActive && stock <= 3).length;
    expect(await screen.findByRole('button', { name: `Low stock (${expected})` })).toBeInTheDocument();
    expect((await axe(productsPage.container)).violations).toEqual([]);
  });
});

describe('admin Settings screen', () => {
  it.each(['loading', 'error'] as const)('renders the forced %s state accessibly on mobile', async (state) => {
    vi.stubEnv('DEV', true);
    const { container } = await renderAdmin(`/admin/settings?state=${state}`, 360);
    if (state === 'loading') expect(await screen.findByRole('status', { name: 'Loading settings' })).toBeInTheDocument();
    if (state === 'error') expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('saves dirty account and operations settings, validates bounds and supports password visibility', async () => {
    const user = userEvent.setup();
    const { container, unmount } = await renderAdmin('/admin/settings', 390);
    expect(await screen.findByLabelText('Email')).toHaveValue(DEMO_ADMIN_EMAIL);
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    const accountButton = screen.getByRole('button', { name: 'Save changes' });
    expect(accountButton).toBeDisabled();
    await user.clear(screen.getByLabelText('Admin display name'));
    await user.type(screen.getByLabelText('Admin display name'), 'MedWaste Operations');
    await user.click(accountButton);
    await waitFor(() => expect(mockDb.users.find(({ role }) => role === 'admin')?.name).toBe('MedWaste Operations'));
    expect(await screen.findByText('Account changes saved.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Low stock threshold'));
    await user.type(screen.getByLabelText('Low stock threshold'), '1001');
    await user.click(screen.getByRole('button', { name: 'Save operations settings' }));
    expect(await screen.findAllByText('Enter a whole number from 0 to 1,000.')).toHaveLength(2);
    await user.clear(screen.getByLabelText('Low stock threshold'));
    await user.type(screen.getByLabelText('Low stock threshold'), '3');
    await user.clear(screen.getByLabelText('Renewal reminder window (days)'));
    await user.type(screen.getByLabelText('Renewal reminder window (days)'), '14');
    await user.click(screen.getByRole('button', { name: 'Save operations settings' }));
    await waitFor(() => expect(mockDb.settings).toMatchObject({ lowStockThreshold: 3, renewalWindowDays: 14 }));
    expect(await screen.findByText('Settings saved')).toBeInTheDocument();
    const passwordToggle = screen.getAllByRole('button', { name: 'Show password' })[0]!;
    await user.click(passwordToggle);
    expect(screen.getByLabelText(/^Current password/)).toHaveAttribute('type', 'text');
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    unmount();

    const activeSubscriptions = mockDb.subscriptions.filter(({ status }) => status === 'active');
    const withinWindowEnd = new Date(); withinWindowEnd.setUTCDate(withinWindowEnd.getUTCDate() + 10);
    const beyondWindowEnd = new Date(); beyondWindowEnd.setUTCDate(beyondWindowEnd.getUTCDate() + 30);
    activeSubscriptions.forEach((subscription, index) => { subscription.currentPeriodEnd = (index === 0 ? withinWindowEnd : beyondWindowEnd).toISOString(); });
    await renderAdmin('/admin/customers?pill=renewing', 1280);
    const renewingPill = await screen.findByRole('button', { name: /Renewing within 14 days/ });
    expect(renewingPill).toHaveTextContent('1');
    expect(renewingPill).toHaveAttribute('aria-pressed', 'true');
  });

  it('maps password errors and accepts a valid password update', async () => {
    const user = userEvent.setup();
    await renderAdmin('/admin/settings', 390);
    expect(await screen.findByLabelText('Admin display name')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Current password/), 'wrong-password');
    await user.type(screen.getByLabelText(/^New password/), 'NewAdminPass123!');
    await user.type(screen.getByLabelText(/^Confirm new password/), 'NewAdminPass123!');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findAllByText('The current password is incorrect.')).toHaveLength(2);
    await user.clear(screen.getByLabelText(/^Current password/));
    await user.type(screen.getByLabelText(/^Current password/), DEMO_ADMIN_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Password updated.')).toBeInTheDocument();
  });

  it('uses the saved renewal window for the customer renewal action', async () => {
    await login({ email: DEMO_ADMIN_EMAIL, password: DEMO_ADMIN_PASSWORD });
    await updateAdminSettings({ lowStockThreshold: 10, renewalWindowDays: 14 });
    const customer = mockDb.customers.find(({ email }) => email.startsWith('mariam@'))!;
    const subscription = mockDb.subscriptions.find(({ customerId, status }) => customerId === customer.id && status === 'active')!;
    const end = new Date(); end.setUTCDate(end.getUTCDate() + 10);
    subscription.currentPeriodEnd = end.toISOString();
    setAuthToken(null);
    await login({ email: customer.email, password: DEMO_CUSTOMER_PASSWORD });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    render(<MemoryRouter initialEntries={['/app/subscription']}><QueryClientProvider client={queryClient}><ToastProvider><AuthProvider>
      <h1 className="sr-only">Subscription</h1><Routes><Route path="/app/subscription" element={<SubscriptionPage />} /></Routes>
    </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Request renewal' })).toBeInTheDocument();
  });
});
