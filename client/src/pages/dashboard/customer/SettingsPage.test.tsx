import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../../../components/ui/Toast';
import { AuthProvider } from '../../../lib/auth/AuthProvider';
import { getCurrentUser, login, setAuthToken } from '../../../lib/api';
import { DEMO_CUSTOMER_PASSWORD, mockDb } from '../../../mocks/db';
import { SettingsPage } from './SettingsPage';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

async function renderSettings({ email = 'mariam@nileclinic.medwaste.test', query = '', width = 1280 }: { email?: string; query?: string; width?: number } = {}) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  await login({ email, password: DEMO_CUSTOMER_PASSWORD });
  const client = createQueryClient();
  const result = render(<MemoryRouter initialEntries={[`/app/settings${query}`]}><QueryClientProvider client={client}><ToastProvider><AuthProvider>
    <header><h1 className="sr-only">Settings</h1></header><main><Routes><Route path="/app/settings" element={<SettingsPage />} /></Routes></main>
  </AuthProvider></ToastProvider></QueryClientProvider></MemoryRouter>);
  return { ...result, client };
}

describe('customer Settings page', () => {
  it('shows the facility summary and keeps Save changes disabled until the profile is dirty', async () => {
    await renderSettings();
    expect(await screen.findByRole('heading', { level: 2, name: 'Facility profile' })).toBeInTheDocument();
    expect(screen.getByText('Nile Family Clinic')).toBeInTheDocument();
    expect(screen.getByText('Standard')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View plan' })).toHaveAttribute('href', '/app/subscription');
    expect(screen.queryByText(/verified|license/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Facility name' }), ' Updated');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });

  it('saves facility profile changes with the existing profile contract and announces success', async () => {
    const user = userEvent.setup();
    await renderSettings();
    await user.clear(await screen.findByRole('textbox', { name: 'Facility name' }));
    await user.type(screen.getByRole('textbox', { name: 'Facility name' }), 'Nile Clinic Updated');
    await user.clear(screen.getByRole('textbox', { name: 'Phone number' }));
    await user.type(screen.getByRole('textbox', { name: 'Phone number' }), '+201111222333');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Facility profile updated.')).toBeInTheDocument();
    await waitFor(() => expect(mockDb.customers[0]).toMatchObject({ facilityName: 'Nile Clinic Updated', phone: '+201111222333' }));
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('shows shared-schema field errors with described controls and focuses the error summary', async () => {
    const user = userEvent.setup();
    const { container } = await renderSettings();
    const phone = await screen.findByRole('textbox', { name: 'Phone number' });
    const email = screen.getByRole('textbox', { name: 'Email address' });
    await user.clear(phone);
    await user.type(phone, '1');
    await user.clear(email);
    await user.type(email, 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    const summary = await screen.findByRole('alert', { name: 'Please review the highlighted fields.' });
    await waitFor(() => expect(summary).toHaveFocus());
    expect(summary).toHaveTextContent('Enter a phone number between 5 and 32 characters.');
    expect(summary).toHaveTextContent('Enter a valid email address.');
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(phone).toHaveAttribute('aria-describedby', expect.stringContaining('error'));
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('shows shared password validation errors before sending a request', async () => {
    const user = userEvent.setup();
    const { container } = await renderSettings();
    await screen.findByRole('textbox', { name: 'Facility name' });
    await user.type(document.querySelector('input[name="currentPassword"]')!, DEMO_CUSTOMER_PASSWORD);
    await user.type(document.querySelector('input[name="newPassword"]')!, 'short');
    await user.type(document.querySelector('input[name="confirmPassword"]')!, 'short');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    const summary = await screen.findByRole('alert', { name: 'Please review the highlighted fields.' });
    expect(summary).toHaveTextContent('Use at least 8 characters.');
    expect(document.querySelector('input[name="newPassword"]')).toHaveAttribute('aria-invalid', 'true');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('updates the mock password, preserves the session, and supports accessible show/hide toggles', async () => {
    const user = userEvent.setup();
    await renderSettings();
    const showButtons = await screen.findAllByRole('button', { name: 'Show password' });
    expect(showButtons).toHaveLength(3);
    await user.click(showButtons[0]!);
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.querySelector('input[name="currentPassword"]')).toHaveAttribute('type', 'text');

    await user.type(document.querySelector('input[name="currentPassword"]')!, DEMO_CUSTOMER_PASSWORD);
    await user.type(document.querySelector('input[name="newPassword"]')!, 'UpdatedDemo123!');
    await user.type(document.querySelector('input[name="confirmPassword"]')!, 'UpdatedDemo123!');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByText('Password updated.')).toBeInTheDocument();
    await expect(getCurrentUser()).resolves.toMatchObject({ email: 'mariam@nileclinic.medwaste.test' });

    setAuthToken(null);
    await expect(login({ email: 'mariam@nileclinic.medwaste.test', password: 'UpdatedDemo123!' })).resolves.toMatchObject({ user: { role: 'customer' } });
    setAuthToken(null);
    await expect(login({ email: 'mariam@nileclinic.medwaste.test', password: DEMO_CUSTOMER_PASSWORD })).rejects.toMatchObject({ status: 401 });
  });

  it('rejects an incorrect current password without logging the customer out', async () => {
    const user = userEvent.setup();
    await renderSettings();
    await screen.findByRole('textbox', { name: 'Facility name' });
    await user.type(document.querySelector('input[name="currentPassword"]')!, 'incorrect');
    await user.type(document.querySelector('input[name="newPassword"]')!, 'NewPassword123!');
    await user.type(document.querySelector('input[name="confirmPassword"]')!, 'NewPassword123!');
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    const summary = await screen.findByRole('alert', { name: 'Please review the highlighted fields.' });
    expect(summary).toHaveTextContent('The current password is incorrect.');
    await expect(getCurrentUser()).resolves.toMatchObject({ email: 'mariam@nileclinic.medwaste.test' });
    expect(mockDb.credentials.get('mariam@nileclinic.medwaste.test')?.password).toBe(DEMO_CUSTOMER_PASSWORD);
  });

  it.each([360, 1280])('supports accessible forced loading, empty, and error states at %ipx', async (width) => {
    vi.stubEnv('DEV', true);
    const loading = await renderSettings({ query: '?state=loading', width });
    expect(screen.getByRole('status', { name: 'Loading your settings' })).toBeInTheDocument();
    expect((await axe(loading.container)).violations).toEqual([]);
    loading.unmount();
    const empty = await renderSettings({ query: '?state=empty', width });
    expect(await screen.findByRole('heading', { level: 2, name: 'Facility profile unavailable' })).toBeInTheDocument();
    expect((await axe(empty.container)).violations).toEqual([]);
    empty.unmount();
    const error = await renderSettings({ query: '?state=error', width });
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your settings');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect((await axe(error.container)).violations).toEqual([]);
  });

  it.each([360, 390, 768, 1024, 1280, 1536])('keeps Settings accessible at %ipx', async (width) => {
    const { container } = await renderSettings({ width });
    expect(await screen.findByRole('heading', { level: 2, name: 'Facility profile' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Phone number' })).toHaveAttribute('autocomplete', 'tel');
    expect(document.querySelector('input[name="currentPassword"]')).toHaveAttribute('autocomplete', 'current-password');
    expect(document.querySelector('input[name="newPassword"]')).toHaveAttribute('autocomplete', 'new-password');
    expect((await axe(container)).violations).toEqual([]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });
});
