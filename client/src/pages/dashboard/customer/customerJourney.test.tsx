import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, useLocation, useRoutes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { CustomerLayout } from '../../../layouts/CustomerLayout';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { RequireRole } from '../../../routes/AuthGuards';
import { createDashboardChildRoutes } from '../../../routes/dashboardRoutes';
import { DashboardPage } from '../DashboardPage';
import { LoginPage } from '../../public/AuthPages';
import { CheckoutPage } from '../../public/Checkout';
import { OverviewPage } from './OverviewPage';
import { SubscriptionPage } from './SubscriptionPage';
import { PickupsPage } from './PickupsPage';
import { RequestPickupPage } from './RequestPickupPage';
import { PickupDetailPage } from './PickupDetailPage';
import { mockDb } from '../../../mocks/db';

vi.mock('react-router-dom', async (importOriginal) => {
  const router = await importOriginal<typeof import('react-router-dom')>();
  return { ...router, useBlocker: () => ({ state: 'unblocked', reset: () => undefined, proceed: () => undefined }) };
});

afterEach(cleanup);

function TestHome() {
  return <main><h1>Test sign-in step</h1><Link to="/login?next=%2Fapp%2Fpickups%2Fnew">Continue to login</Link></main>;
}

function IntegrationRoutes() {
  const route = useRoutes([
      { path: '/', element: <TestHome /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/checkout', element: <CheckoutPage /> },
      {
        path: '/app',
        element: <RequireRole role="customer"><CustomerLayout /></RequireRole>,
        children: createDashboardChildRoutes('customer', <DashboardPage />, {
          overview: <OverviewPage />,
          subscription: <SubscriptionPage />,
          pickups: <PickupsPage />,
          pickupDetail: <PickupDetailPage />,
          requestPickup: <RequestPickupPage />,
        }),
      },
  ]);
  const location = useLocation();
  return <><output data-testid="integration-location">{`${location.pathname}${location.search}`}</output>{route}</>;
}

function firstAvailableDateButton(): HTMLButtonElement {
  const button = screen.getAllByRole('button').find((candidate) => candidate.getAttribute('aria-label')?.includes('Available for pickup'));
  if (!(button instanceof HTMLButtonElement)) throw new Error('No plan date is available in the calendar.');
  return button;
}

async function login(email: string, password: string, user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByRole('textbox', { name: 'Email address' }), email);
  await user.type(document.querySelector('input[name="password"]')!, password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
  await waitFor(() => expect(screen.getByTestId('integration-location')).not.toHaveTextContent('/login'), { timeout: 5_000 });
}

describe('customer dashboard journey', () => {
  it('requests a plan, logs in as an active customer, requests a pickup, then cancels it from the detail page', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
    const { container } = render(<MemoryRouter initialEntries={['/login?next=%2Fapp%2Fsubscription']}><QueryClientProvider client={queryClient}><ToastProvider><AuthProvider><IntegrationRoutes /></AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);

    // Demo checkout records a pending plan request; manual activation remains an admin step.
    await login('salma@gizalab.medwaste.test', 'DemoCustomer123!', user);
    expect(await screen.findByRole('heading', { level: 2, name: 'Choose a plan for your facility' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Request Standard' }));
    expect(await screen.findByRole('heading', { name: 'Confirm your subscription' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Name on card'), 'Salma Hassan');
    await user.type(screen.getByLabelText('Card number'), '4242424242424242');
    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '12/35');
    await user.type(screen.getByLabelText('CVC'), '123');
    await user.click(screen.getByRole('button', { name: 'Simulate payment and request activation' }));
    expect(await screen.findByText('Demo payment confirmed. Your plan is pending manual activation within 24 hours.')).toBeInTheDocument();
    await waitFor(() => expect(mockDb.subscriptions.find(({ customerId }) => customerId === 'customer-demo-3')?.status).toBe('pending'));

    await user.click(await screen.findByRole('link', { name: 'View subscription' }));
    await screen.findByRole('button', { name: 'Sign out' });
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.click(await screen.findByRole('link', { name: 'Continue to login' }));

    // The active account can submit the pickup. The new request remains in the requested state.
    await login('mariam@nileclinic.medwaste.test', 'DemoCustomer123!', user);
    expect(await screen.findByRole('grid', { name: 'Choose a collection date' })).toBeInTheDocument();
    await user.click(firstAvailableDateButton());
    await user.click(screen.getByRole('checkbox', { name: 'Infectious' }));
    const weight = screen.getByRole('spinbutton', { name: 'Estimated weight · Infectious' });
    await user.clear(weight);
    await user.type(weight, '5.5');
    await user.click(screen.getByRole('button', { name: 'Submit request' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Pickup requested' })).toBeInTheDocument();
    const requested = mockDb.pickups.find(({ customerId, status, items }) => customerId === 'customer-demo-1' && status === 'requested' && items.some(({ estimatedKg }) => estimatedKg === 5.5));
    expect(requested).toMatchObject({ status: 'requested', items: [{ wasteType: 'infectious', estimatedKg: 5.5 }] });

    await user.click(screen.getByRole('link', { name: 'Pickups' }));
    expect((await screen.findAllByText(requested!.number)).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole('link', { name: `Open details for ${requested!.number}` })[0]!);
    expect(await screen.findByRole('heading', { level: 2, name: new RegExp(requested!.number) })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel pickup' }));
    const cancelDialog = screen.getByRole('dialog');
    await user.click(within(cancelDialog).getByRole('button', { name: 'Confirm cancellation' }));
    await waitFor(() => expect(mockDb.pickups.find(({ id }) => id === requested!.id)?.status).toBe('cancelled'));
    expect(screen.getAllByText('Cancelled').length).toBeGreaterThan(0);
    expect((await axe(container)).violations).toEqual([]);
  }, 25_000);
});
