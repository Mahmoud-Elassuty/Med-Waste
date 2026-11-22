import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { packages } from '../../content/packages';
import { PackagesPage } from './Packages';

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

function renderPage(path = '/packages', now = new Date(2026, 1, 1)) {
  const queryClient = createQueryClient();
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[path]}><main><PackagesPage now={now} /></main></MemoryRouter></QueryClientProvider>);
}

async function expectAccessible(container: HTMLElement) {
  expect((await axe(container)).violations).toEqual([]);
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Packages page', () => {
  it('renders the three local plans, popular state, plan links, and a left-aligned reusable breadcrumb', async () => {
    const { container } = renderPage();
    const cards = await screen.findAllByTestId('package-plan-card');
    expect(cards).toHaveLength(3);
    expect(cards.map((card) => card.getAttribute('data-plan-code'))).toEqual(['basic', 'standard', 'premium']);
    expect(within(cards[1]!).getByText('Popular')).toBeInTheDocument();
    expect(screen.getAllByText('Popular')).toHaveLength(1);

    for (const plan of packages) {
      const card = cards.find((candidate) => candidate.getAttribute('data-plan-code') === plan.code)!;
      const subscribeLink = within(card).getByRole('link', { name: 'Subscribe' });
      expect(subscribeLink).toHaveAttribute('href', `/register?plan=${plan.code}`);
      expect(subscribeLink).toHaveClass('hover:-translate-y-0.5', 'hover:shadow-md');
      const selectedDayDots = within(card).getAllByTestId('plan-weekday').filter((dot) => dot.getAttribute('data-selected') === 'true');
      expect(selectedDayDots).toHaveLength(plan.pickupsPerWeek);
      expect(within(card).getAllByTestId('plan-weekday').map((dot) => dot.getAttribute('data-weekday'))).toEqual(['6', '0', '1', '2', '3', '4', '5']);
    }

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(breadcrumb).getByText('Packages')).toHaveAttribute('aria-current', 'page');
    expect(breadcrumb.querySelector('ol')).toHaveClass('justify-start');
    expect(screen.getAllByText('Packages')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose the plan that fits your facility.' })).toBeInTheDocument();
    const customCta = container.querySelector('[data-testid="packages-photo-cta"]');
    expect(customCta?.querySelector('img')).toHaveAttribute('src', '/images/packages-custom-facility.png');
    expect(customCta?.querySelector('img')).toHaveAttribute('loading', 'lazy');
    await expectAccessible(container);
  });

  it('selects a plan requested by the Home card link', async () => {
    renderPage('/packages?plan=basic');
    await screen.findAllByTestId('package-plan-card');
    expect(screen.getByRole('radio', { name: 'Basic' })).toBeChecked();
    expect(screen.getByText('4 pickups')).toBeInTheDocument();
    expect(screen.getByText('Fits your plan · 8 kg to spare')).toBeInTheDocument();
    expect(screen.getAllByText('1,450')).toHaveLength(2);
  });

  it('updates the monthly calendar, included weight, status, and cost when the selected plan and slider change', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByTestId('package-plan-card');
    expect(screen.getByText('8 pickups')).toBeInTheDocument();
    expect(screen.getByText('Fits your plan · 20 kg to spare')).toBeInTheDocument();
    expect(screen.getAllByText('2,800')).toHaveLength(2);

    await user.click(screen.getByRole('radio', { name: 'Basic' }));
    expect(screen.getByText('4 pickups')).toBeInTheDocument();
    expect(screen.getAllByText('40 kg')).toHaveLength(2);
    expect(screen.getByText('Fits your plan · 8 kg to spare')).toBeInTheDocument();
    expect(screen.getAllByText('1,450')).toHaveLength(2);

    fireEvent.change(screen.getByRole('slider', { name: 'Expected waste in kilograms' }), { target: { value: '400' } });
    expect(screen.getByText('Over your plan by 360 kg · overage applies')).toBeInTheDocument();
    expect(screen.getByText('10,450')).toBeInTheDocument();
  });

  it('renders the loading state and passes axe', async () => {
    const { container } = renderPage('/packages?state=loading');
    expect(screen.getByRole('status', { name: 'Loading packages and monthly preview' })).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('[class*="min-h-[560px]"]')).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('renders the empty state and passes axe', async () => {
    const { container } = renderPage('/packages?state=empty');
    expect(await screen.findByText('Plans are not available yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
    await expectAccessible(container);
  });

  it('renders the error state and passes axe', async () => {
    const { container } = renderPage('/packages?state=error');
    expect(screen.getByRole('alert')).toHaveTextContent('We could not load plans. Please try again.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('retries a failed API request and renders the returned plans', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api');
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: packages }) });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load plans. Please try again.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findAllByTestId('package-plan-card')).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows the assistant link only when the feature flag is enabled', async () => {
    const { unmount } = renderPage();
    await screen.findAllByTestId('package-plan-card');
    expect(screen.queryByRole('button', { name: 'Ask the assistant' })).not.toBeInTheDocument();
    unmount();

    vi.stubEnv('VITE_FEATURE_AI', 'true');
    renderPage();
    expect(await screen.findByRole('button', { name: 'Ask the assistant' })).toBeInTheDocument();
  });
});
