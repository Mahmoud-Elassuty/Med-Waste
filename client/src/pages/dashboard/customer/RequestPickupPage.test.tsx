import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { http, HttpResponse } from 'msw';
import { countPickupsInWeek } from '@medwaste/shared';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { login } from '../../../lib/api';
import { queryKeys } from '../../../lib/queryKeys';
import { DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { server } from '../../../mocks/server';
import { RequestPickupPage } from './RequestPickupPage';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

async function renderRequest({ email = 'mariam@nileclinic.medwaste.test', query = '', width = 1280 }: { email?: string; query?: string; width?: number } = {}) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email, password: DEMO_CUSTOMER_PASSWORD });
  const client = createQueryClient();
  const router = createMemoryRouter([{
    element: <AuthProvider><Outlet /></AuthProvider>,
    children: [
      { path: '/app/pickups/new', element: <><header><h1 className="sr-only">Request Pickup</h1></header><main><RequestPickupPage /></main></> },
      { path: '/app/pickups', element: <main><h1>Pickup list</h1></main> },
    ],
  }], { initialEntries: [`/app/pickups/new${query}`] });
  const result = render(<QueryClientProvider client={client}><ToastProvider><RouterProvider router={router} /></ToastProvider></QueryClientProvider>);
  const forced = new URLSearchParams(query).get('state');
  if (forced === 'loading') await screen.findByRole('status', { name: 'Loading pickup request form' });
  else if (forced === 'empty') await screen.findByRole('heading', { level: 2, name: 'No pickup dates available' });
  else if (forced === 'error') await screen.findByRole('alert');
  else await screen.findByRole('grid', { name: 'Choose a collection date' });
  return { ...result, client, router };
}

function firstAvailableDateButton(): HTMLButtonElement {
  const button = screen.getAllByRole('button').find((candidate) => candidate.getAttribute('aria-label')?.includes('Available for pickup'));
  if (!(button instanceof HTMLButtonElement)) throw new Error('No future plan date is available in the displayed calendar.');
  return button;
}

function isoDateFromButton(button: HTMLButtonElement): string {
  const dateLabel = button.getAttribute('aria-label')?.split('. ')[0];
  if (!dateLabel) throw new Error('Calendar date button has no date label.');
  const [day, month, year] = dateLabel.split(' ');
  return new Date(`${month} ${day}, ${year} UTC`).toISOString().slice(0, 10);
}

async function selectFirstAvailableDate(user: ReturnType<typeof userEvent.setup>): Promise<string> {
  const button = firstAvailableDateButton();
  const date = isoDateFromButton(button);
  await user.click(button);
  expect(button).toHaveAttribute('aria-pressed', 'true');
  return date;
}

async function chooseInfectiousStream(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('checkbox', { name: 'Infectious' }));
  const weight = screen.getByRole('spinbutton', { name: 'Estimated weight · Infectious' });
  await user.clear(weight);
  await user.type(weight, '5.5');
}

describe('customer Request Pickup page', () => {
  it('requests a pickup after saving missing collection point details and shows the requested result', async () => {
    const user = userEvent.setup();
    const profile = mockDb.customers[0]!;
    profile.address = null;
    profile.city = null;
    const existingCount = mockDb.pickups.filter(({ customerId }) => customerId === profile.id).length;
    await renderRequest();
    expect(await screen.findByRole('heading', { level: 1, name: 'Request Pickup' })).toBeInTheDocument();
    const selectedDate = await selectFirstAvailableDate(user);
    await chooseInfectiousStream(user);
    await user.type(screen.getByRole('textbox', { name: 'Address' }), '55 Nile Street');
    await user.type(screen.getByRole('textbox', { name: 'City' }), 'Cairo');
    await user.type(screen.getByRole('textbox', { name: 'Handover notes' }), 'Use the service entrance');
    await user.click(screen.getByRole('button', { name: 'Submit request' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Pickup requested' })).toBeInTheDocument();
    expect(await screen.findByText('Requested')).toBeInTheDocument();
    expect(mockDb.customers.find(({ id }) => id === profile.id)).toMatchObject({ address: '55 Nile Street', city: 'Cairo' });
    expect(mockDb.pickups.filter(({ customerId }) => customerId === profile.id)).toHaveLength(existingCount + 1);
    expect(mockDb.pickups.at(-1)).toMatchObject({ scheduledDate: selectedDate, status: 'requested', note: 'Use the service entrance', items: [{ wasteType: 'infectious', estimatedKg: 5.5 }] });
  });

  it('shows the active-subscription gate and disables the request form for a pending plan', async () => {
    await renderRequest({ email: 'omar@gardencity.medwaste.test' });
    expect(await screen.findByRole('alert')).toHaveTextContent('An active subscription is required before you can request a pickup.');
    expect(screen.getByRole('link', { name: 'View subscription' })).toHaveAttribute('href', '/app/subscription');
    expect(screen.getByRole('button', { name: /Submit request/ })).toBeDisabled();
    const calendar = screen.getByRole('grid', { name: 'Choose a collection date' });
    const dayButtons = within(calendar).getAllByRole('gridcell').map((cell) => within(cell).queryByRole('button')).filter((button): button is HTMLButtonElement => button instanceof HTMLButtonElement);
    expect(dayButtons.length).toBeGreaterThan(0);
    expect(dayButtons.every((button) => button.getAttribute('aria-disabled') === 'true')).toBe(true);
  });

  it('maps an API date validation error to the calendar field and focuses the error summary', async () => {
    const user = userEvent.setup();
    server.use(http.post('/api/me/pickups', () => HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'The selected date is no longer available.', details: { field: 'scheduledDate' } }, { status: 400 })));
    await renderRequest();
    await selectFirstAvailableDate(user);
    await chooseInfectiousStream(user);
    await user.click(screen.getByRole('button', { name: 'Submit request' }));
    const errorSummary = await screen.findByRole('alert');
    await waitFor(() => expect(errorSummary).toHaveFocus());
    expect(errorSummary).toHaveTextContent('This day is not included in your plan.');
    const calendar = screen.getByRole('grid', { name: 'Choose a collection date' });
    expect(calendar).toHaveAttribute('aria-invalid', 'true');
    expect(calendar).toHaveAttribute('aria-describedby', 'pickup-date-error');
  });

  it('focuses the form error summary and blocks in-app navigation until the user chooses', async () => {
    const user = userEvent.setup();
    await renderRequest();
    await screen.findByRole('heading', { level: 1, name: 'Request Pickup' });
    await user.click(screen.getByRole('button', { name: 'Submit request' }));
    const errorSummary = await screen.findByRole('alert');
    await waitFor(() => expect(errorSummary).toHaveFocus());
    expect(errorSummary).toHaveTextContent(/choose a collection date|select at least one waste stream/i);

    await user.click(screen.getByRole('textbox', { name: 'Handover notes' }));
    await user.type(screen.getByRole('textbox', { name: 'Handover notes' }), 'Do not leave at reception');
    await user.click(screen.getByRole('link', { name: 'Cancel pickup' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Your pickup request has not been submitted.');
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Request Pickup' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps a request accessible at mobile width and exposes a keyboard-operable calendar', async () => {
    const { container } = await renderRequest({ width: 360 });
    const firstDate = firstAvailableDateButton();
    expect(firstDate).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('grid', { name: 'Choose a collection date' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  it('shows alternate plan dates when the API reports that the weekly pickup limit was reached', async () => {
    const user = userEvent.setup();
    const { client } = await renderRequest();
    await screen.findByRole('heading', { level: 1, name: 'Request Pickup' });
    const selectedDate = await selectFirstAvailableDate(user);
    await chooseInfectiousStream(user);
    const customer = mockDb.customers[0]!;
    const pickups = mockDb.pickups.filter(({ customerId }) => customerId === customer.id);
    const used = countPickupsInWeek(pickups, customer.id, selectedDate);
    for (let index = used; index < 2; index += 1) {
      const source = pickups[0]!;
      const id = `pickup-limit-race-${index}`;
      mockDb.pickups.push({ ...structuredClone(source), id, number: `PU-RACE-${index}`, status: 'scheduled', scheduledDate: selectedDate, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    client.setQueryData(queryKeys.me.pickups, mockDb.pickups.filter(({ customerId }) => customerId === customer.id));
    await user.click(screen.getByRole('button', { name: 'Submit request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Weekly pickup limit reached');
    expect(screen.getByText('Choose one of these next available plan dates:')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it.each([['loading', 'status'], ['empty', 'heading'], ['error', 'alert']] as const)('supports the forced %s form state at desktop and mobile widths', async (state, role) => {
    vi.stubEnv('DEV', true);
    for (const width of [1280, 360]) {
      const { container, unmount } = await renderRequest({ query: `?state=${state}`, width });
      if (role === 'status') expect(screen.getByRole('status', { name: 'Loading pickup request form' })).toBeInTheDocument();
      else if (role === 'heading') expect(screen.getByRole('heading', { level: 2, name: 'No pickup dates available' })).toBeInTheDocument();
      else expect(screen.getByRole('alert')).toHaveTextContent('We could not load the pickup request form');
      expect((await axe(container)).violations).toEqual([]);
      unmount();
    }
  });
});
