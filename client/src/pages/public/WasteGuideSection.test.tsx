import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode, RefObject } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { motionValue } from 'motion/react';
import { wasteTypes } from '../../content/wasteTypes';
import { WasteGuideCardStack, cardMotion, getCardScrollTarget, progressToCardPosition } from './WasteGuideSection';
import WasteGuideSection from './WasteGuideSection';

function renderWithRouter(ui: ReactNode) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

function renderWasteGuide() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter><WasteGuideSection /></MemoryRouter></QueryClientProvider>);
}

function mockMedia({ width = 1280, height = 800, reduced = false }: { width?: number; height?: number; reduced?: boolean } = {}) {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    matches: query.includes('prefers-reduced-motion: reduce') ? reduced : query.includes('no-preference') ? width >= 768 && height >= 640 && !reduced : false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
}

function createWrapperRef() {
  const element = document.createElement('div');
  Object.defineProperty(element, 'offsetHeight', { value: 1200 });
  element.getBoundingClientRect = () => ({
    x: 0, y: 400, top: 400, right: 1200, bottom: 1600, left: 0, width: 1200, height: 1200,
    toJSON: () => ({}),
  });
  return { current: element } as RefObject<HTMLDivElement | null>;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Waste Guide scroll stack', () => {
  it('maps card distance continuously with monotonic transitions and exact anchor values', () => {
    expect(cardMotion(-1)).toEqual({ translateY: -48, scale: 0.97, opacity: 0 });
    expect(cardMotion(0)).toEqual({ translateY: -0, scale: 1, opacity: 1 });
    expect(cardMotion(1)).toEqual({ translateY: -14, scale: 0.96, opacity: 1 });
    expect(cardMotion(3)).toEqual({ translateY: -42, scale: 0.88, opacity: 1 });

    const beforeLeaving = cardMotion(-1.0001);
    const atLeaving = cardMotion(-1);
    const afterLeaving = cardMotion(-0.9999);
    expect(Math.abs(beforeLeaving.translateY - atLeaving.translateY)).toBeLessThan(0.01);
    expect(Math.abs(afterLeaving.translateY - atLeaving.translateY)).toBeLessThan(0.01);
    expect(Math.abs(cardMotion(-0.0001).translateY - cardMotion(0).translateY)).toBeLessThan(0.01);
    expect(Math.abs(cardMotion(3.0001).opacity - cardMotion(3).opacity)).toBeLessThan(0.001);

    const leaving = [-1, -0.75, -0.5, -0.25, 0].map(cardMotion);
    expect(leaving.map(({ translateY }) => translateY)).toEqual([...leaving.map(({ translateY }) => translateY)].sort((a, b) => a - b));
    expect(leaving.map(({ scale }) => scale)).toEqual([...leaving.map(({ scale }) => scale)].sort((a, b) => a - b));
    expect(leaving.map(({ opacity }) => opacity)).toEqual([...leaving.map(({ opacity }) => opacity)].sort((a, b) => a - b));
    const behind = [0, 1, 2, 3, 3.5, 4].map(cardMotion);
    expect(behind.map(({ translateY }) => translateY)).toEqual([...behind.map(({ translateY }) => translateY)].sort((a, b) => b - a));
    expect(behind.map(({ scale }) => scale)).toEqual([...behind.map(({ scale }) => scale)].sort((a, b) => b - a));
    expect(behind.map(({ opacity }) => opacity)).toEqual([1, 1, 1, 1, 0.5, 0]);
  });

  it('maps progress through the requested endpoint holds', () => {
    expect(progressToCardPosition(0, 6)).toBe(0);
    expect(progressToCardPosition(0.04, 6)).toBe(0);
    expect(progressToCardPosition(0.48, 6)).toBe(2.5);
    expect(progressToCardPosition(0.92, 6)).toBe(5);
    expect(progressToCardPosition(1, 6)).toBe(5);
    expect(progressToCardPosition(0.5, 1)).toBe(0);
  });

  it('updates the rounded counter and debounced live announcement', () => {
    vi.useFakeTimers();
    const position = motionValue(0);
    renderWithRouter(<WasteGuideCardStack wasteTypes={wasteTypes} position={position} wrapperRef={createWrapperRef()} inView={false} reducedMotion={false} />);
    expect(screen.getByTestId('waste-guide-counter')).toHaveTextContent('01 / 06');

    act(() => { position.set(2.4); });
    expect(screen.getByTestId('waste-guide-counter')).toHaveTextContent('03 / 06');
    expect(screen.getByTestId('waste-guide-active-name')).toHaveTextContent('Pathological waste');
    expect(screen.getByTestId('waste-guide-live-region')).toHaveTextContent('');
    act(() => { vi.advanceTimersByTime(350); });
    expect(screen.getByTestId('waste-guide-live-region')).toHaveTextContent('Card 3 of 6: Pathological waste');

    act(() => { position.set(4.6); });
    expect(screen.getByTestId('waste-guide-counter')).toHaveTextContent('06 / 06');
    act(() => { vi.advanceTimersByTime(350); });
    expect(screen.getByTestId('waste-guide-live-region')).toHaveTextContent('Card 6 of 6: General waste');
  });

  it('scrolls to the requested card target from the previous and next controls', () => {
    const position = motionValue(0);
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    vi.stubGlobal('innerHeight', 768);
    vi.stubGlobal('scrollY', 100);
    renderWithRouter(<WasteGuideCardStack wasteTypes={wasteTypes} position={position} wrapperRef={createWrapperRef()} inView={false} reducedMotion={false} />);

    expect(screen.getByRole('button', { name: 'Previous waste card' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next waste card' }));
    expect(scrollTo).toHaveBeenCalledWith({ top: getCardScrollTarget(500, 1200, 768, 1, 6), behavior: 'smooth' });
    expect(getCardScrollTarget(500, 1200, 768, 0, 6)).toBe(500 + (1200 - 768) * 0.04);
    expect(getCardScrollTarget(500, 1200, 768, 5, 6)).toBe(500 + (1200 - 768) * 0.92);
  });

  it('keeps links on the front card focusable and makes the other cards inert', async () => {
    const position = motionValue(0);
    const { container } = renderWithRouter(<WasteGuideCardStack wasteTypes={wasteTypes} position={position} wrapperRef={createWrapperRef()} inView={false} reducedMotion={false} />);
    const cards = screen.getAllByTestId('waste-guide-card');
    expect(cards[0]).toHaveAttribute('aria-hidden', 'false');
    expect(cards[0]).not.toHaveAttribute('inert');
    expect(cards.slice(1).every((card) => card.getAttribute('aria-hidden') === 'true' && card.hasAttribute('inert'))).toBe(true);
    expect((await axe(container)).violations).toEqual([]);
  });

  it('labels the chemical stream for special handling', () => {
    renderWithRouter(<WasteGuideCardStack wasteTypes={wasteTypes} position={motionValue(4)} wrapperRef={createWrapperRef()} inView={false} reducedMotion={false} />);
    expect(screen.getAllByText('Special handling')).toHaveLength(1);
  });

  it.each([
    ['narrow', { width: 600, height: 800, reduced: false }],
    ['short', { width: 1280, height: 600, reduced: false }],
    ['reduced motion', { width: 1280, height: 800, reduced: true }],
  ])('renders the vertical list for %s viewports/preferences', async (_label, media) => {
    mockMedia(media);
    const { container } = renderWasteGuide();
    expect(await screen.findAllByRole('heading', { level: 3 })).toHaveLength(6);
    expect(screen.getByTestId('waste-guide-list')).toBeInTheDocument();
    expect(screen.queryByTestId('waste-guide-stack')).not.toBeInTheDocument();
    if (media.reduced) expect(container.querySelectorAll('[style*="transform"]')).toHaveLength(0);
  });
});
