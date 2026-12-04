import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../../lib/auth/AuthProvider';
import { getSafeNextPath, getPostAuthPath } from '../../lib/auth/authRedirect';
import { getAuthToken, login, setAuthToken } from '../../lib/api';
import { LoginPage, RegisterPage } from './AuthPages';
import { RequireRole } from '../../routes/AuthGuards';
import { CustomerLayout } from '../../layouts/CustomerLayout';
import { t } from '../../lib/i18n';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const credentials = {
  customer: { email: 'mariam@nileclinic.medwaste.test', password: 'DemoCustomer123!' },
  admin: { email: 'admin@medwaste.test', password: 'DemoAdmin123!' },
};

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{`${pathname}${search}`}</output>;
}

function TestPage({ title }: { title: string }) {
  return <main><h1>{title}</h1></main>;
}

function LogoutPage() {
  const { logout } = useAuth();
  return <main><button type="button" onClick={() => { void logout(); }}>Sign out now</button></main>;
}

function TestRoutes() {
  return <Routes>
    <Route element={<AuthProvider><LocationProbe /><Outlet /></AuthProvider>}>
      <Route path="/" element={<TestPage title="Public home" />} />
      <Route path="/login" element={<main id="main-content"><LoginPage /></main>} />
      <Route path="/register" element={<main id="main-content"><RegisterPage /></main>} />
      <Route path="/app/*" element={<RequireRole role="customer"><TestPage title="Customer dashboard" /></RequireRole>} />
      <Route path="/admin/*" element={<RequireRole role="admin"><TestPage title="Admin dashboard" /></RequireRole>} />
      <Route path="/logout-test" element={<RequireRole role="customer"><LogoutPage /></RequireRole>} />
      <Route path="/actual-app" element={<RequireRole role="customer"><CustomerLayout /></RequireRole>}>
        <Route index element={<TestPage title="Customer dashboard" />} />
        <Route path="*" element={<TestPage title="Customer dashboard" />} />
      </Route>
    </Route>
  </Routes>;
}

function renderAuth(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><TestRoutes /></QueryClientProvider></MemoryRouter>);
  return { ...view, queryClient };
}

function getField(label: string) {
  return screen.getByLabelText(new RegExp(`^${label}`));
}

async function fillRegistration(user: ReturnType<typeof userEvent.setup>, email = 'nour@clinic.test') {
  await user.type(getField(t('authFacilityName')), 'New Clinic');
  await user.type(getField(t('authContactName')), 'Nour Ali');
  await user.type(getField(t('authEmail')), email);
  await user.type(getField(t('authPhone')), '+201234567890');
  await user.type(getField(t('authPassword')), 'ClinicPass123');
  await user.type(getField(t('authConfirmPassword')), 'ClinicPass123');
}

describe('authentication forms', () => {
  beforeEach(() => { setAuthToken(null); });

  it('shows a localized message after Google sign-in is rate limited', async () => {
    renderAuth('/login?google_error=rate_limited');
    expect(await screen.findByRole('alert')).toHaveTextContent(t('authGoogleRateLimited'));
  });

  it('registers a customer and carries the selected plan through to subscription', async () => {
    const user = userEvent.setup();
    renderAuth('/register?plan=standard');
    await screen.findByRole('heading', { level: 1, name: t('authRegisterTitle') });
    await fillRegistration(user);
    await user.click(screen.getByRole('button', { name: t('authRegisterAction') }));
    expect(await screen.findByRole('heading', { name: 'Customer dashboard' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/app/subscription?plan=standard');
    expect(getAuthToken()).toBeTruthy();
  });

  it('shows a duplicate email inline and in the focused error summary', async () => {
    const user = userEvent.setup();
    renderAuth('/register');
    await screen.findByRole('heading', { level: 1, name: t('authRegisterTitle') });
    await fillRegistration(user, credentials.customer.email);
    await user.click(screen.getByRole('button', { name: t('authRegisterAction') }));
    expect(await screen.findAllByText(t('authDuplicateEmail'))).not.toHaveLength(0);
    expect(getField(t('authEmail'))).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveFocus();
  });

  it('shows inline schema errors and focuses the error summary on invalid registration', async () => {
    const user = userEvent.setup();
    renderAuth('/register');
    await screen.findByRole('heading', { level: 1, name: t('authRegisterTitle') });
    await user.click(screen.getByRole('button', { name: t('authRegisterAction') }));
    expect(await screen.findAllByText(t('authErrorRequired'))).not.toHaveLength(0);
    expect(getField(t('authFacilityName'))).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveFocus();
  });

  it('preserves plan and safe next parameters when switching between register and login', async () => {
    const user = userEvent.setup();
    renderAuth('/register?plan=basic&next=%2Fapp%2Fpickups');
    await screen.findByRole('heading', { level: 1, name: t('authRegisterTitle') });
    await user.click(screen.getByRole('link', { name: t('authAlreadyAccount') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('authLoginTitle') })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login?plan=basic&next=%2Fapp%2Fpickups');
  });

  it('logs in and safely routes to the supplied same-origin next path', async () => {
    const user = userEvent.setup();
    renderAuth('/login?next=%2Fapp%2Fsettings');
    await screen.findByRole('heading', { level: 1, name: t('authLoginTitle') });
    await user.type(getField(t('authEmail')), credentials.customer.email);
    await user.type(getField(t('authPassword')), credentials.customer.password);
    await user.click(screen.getByRole('button', { name: t('authLoginAction') }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/app/settings'), { timeout: 2_000 });
  });

  it('keeps a selected plan through login and sends the customer to subscription', async () => {
    const user = userEvent.setup();
    renderAuth('/login?plan=premium');
    await screen.findByRole('heading', { level: 1, name: t('authLoginTitle') });
    await user.type(getField(t('authEmail')), credentials.customer.email);
    await user.type(getField(t('authPassword')), credentials.customer.password);
    await user.click(screen.getByRole('button', { name: t('authLoginAction') }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/app/subscription?plan=premium'), { timeout: 2_000 });
  });

  it('rejects external next URLs after successful login and gives a generic credential error on failure', async () => {
    const user = userEvent.setup();
    renderAuth('/login?next=https%3A%2F%2Fevil.example');
    await screen.findByRole('heading', { level: 1, name: t('authLoginTitle') });
    await user.type(getField(t('authEmail')), credentials.customer.email);
    await user.type(getField(t('authPassword')), credentials.customer.password);
    await user.click(screen.getByRole('button', { name: t('authLoginAction') }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/), { timeout: 2_000 });

    cleanup();
    localStorage.clear();
    setAuthToken(null);
    renderAuth('/login');
    await screen.findByRole('heading', { level: 1, name: t('authLoginTitle') });
    await user.type(getField(t('authEmail')), 'unknown@clinic.test');
    await user.type(getField(t('authPassword')), 'wrong-password');
    await user.click(screen.getByRole('button', { name: t('authLoginAction') }));
    expect(await screen.findByText(t('authIncorrectCredentials'))).toBeInTheDocument();
  });

  it('passes axe for login and registration pages', async () => {
    for (const [path, title] of [['/login', t('authLoginTitle')], ['/register', t('authRegisterTitle')]] as const) {
      cleanup();
      setAuthToken(null);
      const { container } = renderAuth(path);
      await screen.findByRole('heading', { level: 1, name: title });
      expect((await axe(container)).violations).toEqual([]);
    }
  });
});

describe('authentication guards and session', () => {
  beforeEach(() => { setAuthToken(null); });

  const guardCases = [
    { role: 'anonymous', path: '/app', expected: '/login?next=%2Fapp' },
    { role: 'customer', path: '/app', expected: '/app' },
    { role: 'admin', path: '/app', expected: '/admin' },
    { role: 'anonymous', path: '/admin', expected: '/login?next=%2Fadmin' },
    { role: 'customer', path: '/admin', expected: '/app' },
    { role: 'admin', path: '/admin', expected: '/admin' },
    { role: 'anonymous', path: '/login', expected: '/login' },
    { role: 'customer', path: '/login', expected: '/app' },
    { role: 'admin', path: '/login', expected: '/admin' },
  ] as const;

  it.each(guardCases)('guard matrix: $role visiting $path goes to $expected', async ({ role, path, expected }) => {
    if (role !== 'anonymous') await login(credentials[role]);
    renderAuth(path);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(expected));
    if (path === '/login' && role === 'anonymous') expect(await screen.findByRole('heading', { level: 1, name: t('authLoginTitle') })).toBeInTheDocument();
  });

  it('logs out, clears the token and query cache, and navigates to public home', async () => {
    const user = userEvent.setup();
    await login(credentials.customer);
    const { queryClient } = renderAuth('/logout-test');
    queryClient.setQueryData(['private', 'test'], { value: 1 });
    await user.click(await screen.findByRole('button', { name: 'Sign out now' }));
    expect(await screen.findByRole('heading', { name: 'Public home' })).toBeInTheDocument();
    expect(getAuthToken()).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it('shows the customer contact name in the sidebar account card and signs out from there', async () => {
    const user = userEvent.setup();
    await login(credentials.customer);
    renderAuth('/actual-app');
    await screen.findByText('Mariam Khaled');
    const account = await screen.findByRole('region', { name: t('authAccountMenu') });
    expect(within(account).getByText('Mariam Khaled')).toBeInTheDocument();
    expect(screen.getAllByText('Mariam Khaled')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: t('authSignOut') }));
    expect(await screen.findByRole('heading', { name: 'Public home' })).toBeInTheDocument();
    expect(getAuthToken()).toBeNull();
  });

  it('keeps an in-memory session when localStorage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('blocked'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new DOMException('blocked'); });
    setAuthToken('memory-only-token');
    expect(getAuthToken()).toBe('memory-only-token');
    setAuthToken(null);
    expect(getAuthToken()).toBeNull();
  });

  it('accepts only safe root-relative next paths', () => {
    expect(getSafeNextPath('/app/pickups?from=login#today')).toBe('/app/pickups?from=login#today');
    expect(getSafeNextPath('https://evil.example')).toBeNull();
    expect(getSafeNextPath('//evil.example')).toBeNull();
    expect(getSafeNextPath('/\\evil.example')).toBeNull();
    expect(getSafeNextPath('/login')).toBeNull();
    expect(getPostAuthPath('customer', '?plan=basic&next=%2F%2Fevil.example')).toBe('/app/subscription?plan=basic');
  });
});
