import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AiLauncher, HeroSection } from './HeroSection';
import { HomePage } from './Home';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function mockMotionPreference(matches: boolean) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
}

function renderHomePage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>);
}

describe('Home hero', () => {
  it('uses the poster without autoplay video when reduced motion is preferred', () => {
    mockMotionPreference(true);
    const { container, getByTestId } = render(<HeroSection />);

    expect(container.querySelector('video')).not.toBeInTheDocument();
    expect(getByTestId('hero-poster')).toHaveAttribute('loading', 'eager');
  });

  it('falls back to the ink gradient when hero media fails', () => {
    mockMotionPreference(false);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { getByTestId, queryByTestId } = render(<HeroSection />);

    fireEvent.error(getByTestId('hero-poster'));
    fireEvent.error(getByTestId('hero-video'));

    expect(queryByTestId('hero-poster')).not.toBeInTheDocument();
    expect(queryByTestId('hero-video')).not.toBeInTheDocument();
    expect(getByTestId('hero-gradient-fallback')).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('scrolls each hero action to its matching section and is instant for reduced motion', () => {
    mockMotionPreference(false);
    const { rerender } = renderHomePage();
    const ids = ['packages', 'shop', 'waste-guide'];
    const buttons = ['Packages', 'Shop', 'Waste Guide'];
    const scrollMocks = ids.map((id) => {
      const target = document.getElementById(id)!;
      target.scrollIntoView = vi.fn();
      return target.scrollIntoView as ReturnType<typeof vi.fn>;
    });

    buttons.forEach((label) => fireEvent.click(screen.getByRole('button', { name: label })));
    scrollMocks.forEach((scrollIntoView) => expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' }));

    mockMotionPreference(true);
    rerender(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><HomePage /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Packages' }));
    expect(scrollMocks[0]).toHaveBeenLastCalledWith({ behavior: 'instant', block: 'start' });
  });

  it('shows exactly one page h1', () => {
    mockMotionPreference(true);
    renderHomePage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'MedWaste' })).toBeInTheDocument();
  });

  it('keeps the AI launcher off by default and renders it when enabled', () => {
    vi.stubEnv('VITE_FEATURE_AI', '');
    const { queryByRole, unmount } = render(<AiLauncher />);
    expect(queryByRole('button', { name: 'Open AI assistant' })).not.toBeInTheDocument();

    unmount();
    vi.stubEnv('VITE_FEATURE_AI', 'true');
    render(<AiLauncher />);
    expect(screen.getByRole('button', { name: 'Open AI assistant' })).toBeInTheDocument();
  });
});
