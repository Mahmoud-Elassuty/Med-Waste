import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { weekdayLabels } from '@medwaste/shared';
import { products } from '../../content/products';
import { packages } from '../../content/packages';
import { cartStore, useCartCount } from '../../lib/cart';
import { formatMoney } from '../../lib/format';
import { queryKeys } from '../../lib/queryKeys';
import { CtaSection, PackagesSection, PartnersSection, ShopSection } from './HomeSections';

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
}

function renderSection(section: ReactNode, queryClient = createQueryClient()) {
  return render(<QueryClientProvider client={queryClient}><MemoryRouter>{section}</MemoryRouter></QueryClientProvider>);
}

function CartCountProbe() {
  return <output data-testid="cart-count">{useCartCount()}</output>;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  cartStore.clear();
});

beforeEach(() => cartStore.clear());

describe('Home packages and shop sections', () => {
  it('renders the centered CTA band with working actions and a decorative watermark', () => {
    renderSection(<CtaSection />);
    expect(screen.getByRole('heading', { level: 2, name: 'Ready to manage your medical waste safely?' })).toBeInTheDocument();
    expect(screen.getByText('Begin with confidence')).toBeInTheDocument();
    expect(screen.getByText('Safe. Simple. Reliable.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: 'View Packages' })).toHaveAttribute('href', '/packages');
    expect(screen.getByRole('link', { name: 'Get Started' })).toHaveClass('min-h-11');
    expect(screen.getByRole('link', { name: 'View Packages' })).toHaveClass('min-h-11');
    expect(screen.getByRole('link', { name: 'Get Started' })).not.toHaveClass('min-h-12');
    expect(screen.getByRole('link', { name: 'View Packages' })).not.toHaveClass('min-h-12');
    expect(document.querySelector('#cta svg[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('renders no Partners section when the approved list is empty', () => {
    const { container } = render(<PartnersSection partners={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders only approved partner names or logos with optional links', () => {
    render(<PartnersSection partners={[
      { name: 'Approved Clinic', logoUrl: '/partners/approved.svg', url: 'https://example.test', approved: true },
    ]} />);
    expect(screen.getByRole('region', { name: 'Trusted by healthcare facilities' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Approved Clinic' })).toHaveAttribute('src', '/partners/approved.svg');
    expect(screen.getByRole('link', { name: 'Approved Clinic' })).toHaveAttribute('href', 'https://example.test');
  });

  it('renders three local plans, exactly one popular chip, and Saturday-first evenly selected days', async () => {
    renderSection(<PackagesSection />);
    const cards = await screen.findAllByTestId('package-card');
    expect(cards).toHaveLength(3);
    expect(screen.getAllByText('Popular')).toHaveLength(1);
    expect(cards[1]).toHaveClass('hover:-translate-y-1', 'hover:shadow-xl');

    const labels = weekdayLabels();
    for (const card of cards) {
      const planCode = card.getAttribute('data-plan-code');
      const plan = packages.find(({ code }) => code === planCode);
      expect(plan).toBeDefined();
      expect(card).toHaveAttribute('href', `/packages?plan=${plan?.code}`);
      const renderedPrice = within(card).getByText(/EGP\s+[\d,]+\.\d{2}/);
      expect(renderedPrice.textContent?.replace(/\u00a0/g, ' ')).toBe(formatMoney(plan!.priceMonthly).replace(/\u00a0/g, ' '));

      const weekdayRow = within(card).getByTestId('package-weekday-row');
      expect(within(weekdayRow).getAllByTestId('package-weekday-label').map((label) => label.textContent)).toEqual(labels);
      expect(within(weekdayRow).getAllByTestId('package-day-dot').filter((dot) => dot.getAttribute('data-selected') === 'true')).toHaveLength(plan!.pickupsPerWeek);
    }
    expect(screen.getByRole('link', { name: 'Larger facility? Ask for a custom plan' })).toHaveAttribute('href', '/contact?topic=custom');
  });

  it('shows a package error, retries the failed request, and renders the response', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api');
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: packages }) });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderSection(<PackagesSection />);

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the subscription plans.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('link', { name: 'Choose Basic plan' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows a shop error, retries the failed request, and renders the response', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api');
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: products.slice(0, 3) }) });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderSection(<ShopSection />);

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the featured supplies.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findAllByTestId('product-card')).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('adds a product to the shared cart, announces Added, and resets after 1.5 seconds', async () => {
    renderSection(<><ShopSection /><CartCountProbe /></>);
    const cards = await screen.findAllByTestId('product-card');
    expect(cards).toHaveLength(3);
    const firstCard = cards[0]!;
    vi.useFakeTimers();

    fireEvent.click(within(firstCard).getByRole('button', { name: 'Add to cart' }));
    expect(within(firstCard).getByRole('button', { name: 'Added' })).toBeInTheDocument();
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent('Added');
    expect(screen.getByTestId('cart-count')).toHaveTextContent('1');

    act(() => { vi.advanceTimersByTime(1500); });
    expect(within(firstCard).getByRole('button', { name: 'Add to cart' })).toBeInTheDocument();
  });

  it('uses the mapped product photos in 4:3 frames on Home', async () => {
    renderSection(<ShopSection />);
    const cards = await screen.findAllByTestId('product-card');

    expect(cards).toHaveLength(3);
    cards.forEach((card, index) => {
      const image = within(card).getByRole('img', { name: products[index]!.name });
      expect(image).toHaveAttribute('src', products[index]!.images[0]);
      expect(image.parentElement).toHaveClass('aspect-[4/3]');
    });
  });

  it('disables add-to-cart when stock is zero', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(queryKeys.public.products.featured(3), [{ ...products[0]!, stock: 0 }]);
    renderSection(<ShopSection />, queryClient);
    const card = await screen.findByTestId('product-card');
    expect(within(card).getByRole('button', { name: 'Out of stock' })).toBeDisabled();
  });

  it('passes vitest-axe on the Packages and Shop sections', async () => {
    const queryClient = createQueryClient();
    const { container, rerender } = render(<QueryClientProvider client={queryClient}><MemoryRouter><PackagesSection /></MemoryRouter></QueryClientProvider>);
    await screen.findAllByTestId('package-card');
    expect((await axe(container)).violations).toEqual([]);

    rerender(<QueryClientProvider client={queryClient}><MemoryRouter><ShopSection /></MemoryRouter></QueryClientProvider>);
    await screen.findAllByTestId('product-card');
    expect((await axe(container)).violations).toEqual([]);
  });
});
