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
import { SubscriptionPage } from './SubscriptionPage';
import { CheckoutPage } from '../../public/Checkout';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

async function renderSubscription({ email = 'mariam@nileclinic.medwaste.test', query = '', width = 1280 }: { email?: string; query?: string; width?: number } = {}) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email, password: DEMO_CUSTOMER_PASSWORD });
  const client = createQueryClient();
  const result = render(<MemoryRouter initialEntries={[`/app/subscription${query}`]}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
    <Routes>
      <Route path="/app/subscription" element={<><header><h1 className="sr-only">Subscription</h1></header><main><SubscriptionPage /></main></>} />
      <Route path="/checkout" element={<CheckoutPage />} />
    </Routes>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...result, client };
}

describe('customer Subscription', () => {
  it('shows active subscription terms and plan data from the API catalog', async () => {
    await renderSubscription();
    expect(await screen.findByRole('heading', { level: 1, name: 'Subscription' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Subscription' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3, name: 'Standard' })).toHaveLength(1);
    expect(screen.getAllByText('Active')).toHaveLength(2);
    expect(screen.getByText('Subscription period')).toBeInTheDocument();
    expect(screen.getAllByText('Included weight')).toHaveLength(4);
    expect(screen.getAllByText('Overage rate')).toHaveLength(4);
    expect(screen.getAllByRole('group', { name: /Pickup days/ })).toHaveLength(4);
    expect(screen.queryByText(/invoice|billing cycle|total paid/i)).not.toBeInTheDocument();
  });

  it('routes a new plan through demo checkout, then shows the pending activation state', async () => {
    const user = userEvent.setup();
    await renderSubscription({ email: 'salma@gizalab.medwaste.test' });
    await user.click(await screen.findByRole('button', { name: 'Request Standard' }));
    expect(await screen.findByRole('heading', { name: 'Confirm your subscription' })).toBeInTheDocument();
    expect(mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-3')).toBeUndefined();
    await user.type(screen.getByLabelText('Name on card'), 'Salma Hassan');
    await user.type(screen.getByLabelText('Card number'), '4242424242424242');
    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '12/35');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Simulate payment and request activation' }));
    expect(await screen.findByText('Demo payment confirmed. Your plan is pending manual activation within 24 hours.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Pending')).toBeInTheDocument());
    expect(mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-3')).toMatchObject({ status: 'pending', packageId: 'standard' });
    expect(screen.getByRole('button', { name: 'Change requested plan' })).toBeDisabled();
  });

  it('sends an active plan-change inquiry only after confirmation', async () => {
    const user = userEvent.setup();
    await renderSubscription();
    const before = mockDb.inquiries.length;
    await user.click(await screen.findByRole('button', { name: 'Request Premium' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading')).toHaveTextContent('Request plan: Premium');
    expect(mockDb.inquiries).toHaveLength(before);
    await user.click(within(dialog).getByRole('button', { name: 'Confirm request' }));
    expect(await screen.findByText('Plan change request sent to our team.')).toBeInTheDocument();
    expect(mockDb.inquiries).toHaveLength(before + 1);
    expect(mockDb.inquiries.at(-1)?.message).toContain('Plan change request: Premium');
    expect(mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-1')?.status).toBe('active');
  });

  it('opens and highlights the package handoff without submitting it', async () => {
    const inquiriesBefore = mockDb.inquiries.length;
    await renderSubscription({ query: '?plan=basic' });
    expect(await screen.findByRole('dialog')).toHaveTextContent('Request plan: Basic');
    await waitFor(() => expect(document.querySelector('[data-plan-card="basic"]')).toHaveAttribute('data-plan-highlighted', 'true'));
    expect(mockDb.inquiries).toHaveLength(inquiriesBefore);
    expect(mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-1')?.packageId).toBe('standard');
  });

  it.each([
    ['active', 'mariam@nileclinic.medwaste.test', 'Active'],
    ['pending', 'omar@gardencity.medwaste.test', 'Pending'],
    ['none', 'salma@gizalab.medwaste.test', null],
    ['expired', 'karim@maadicare.medwaste.test', 'Expired'],
    ['cancelled', 'yasmin@imbabaclinic.medwaste.test', 'Cancelled'],
  ] as const)('renders the %s subscription variant accessibly at desktop and mobile widths', async (_state, email, statusLabel) => {
    for (const width of [1280, 360]) {
      const { container, unmount } = await renderSubscription({ email, width });
      await screen.findByRole('heading', { level: 2, name: 'Choose a plan for your facility' });
      if (statusLabel) expect(screen.getAllByText(statusLabel).length).toBeGreaterThan(0);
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
      const { container, unmount } = await renderSubscription({ query: `?state=${state}`, width });
      if (role === 'status') expect(screen.getByRole('status', { name: 'Loading subscription plans and request' })).toBeInTheDocument();
      if (role === 'heading') expect(await screen.findByRole('heading', { level: 2, name: 'Plans are not available yet' })).toBeInTheDocument();
      if (role === 'alert') expect(await screen.findByRole('alert')).toHaveTextContent('We could not load subscription details');
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });
});
