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
  it('omits video and poster when reduced motion is preferred', () => {
    mockMotionPreference(true);
    const { container, getByTestId } = render(<HeroSection />);

    expect(container.querySelector('video')).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid="hero-poster"]')).not.toBeInTheDocument();
    expect(getByTestId('hero-gradient-fallback')).toBeInTheDocument();
  });

  it('falls back to the ink gradient when hero media fails', () => {
    mockMotionPreference(false);
    const playMock = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { getByTestId, queryByTestId } = render(<HeroSection />);
    const video = getByTestId('hero-video');

    expect(playMock).toHaveBeenCalledTimes(1);
    expect(video).toHaveAttribute('autoplay');
    expect(video).toHaveAttribute('loop');
    expect(video).toHaveProperty('muted', true);
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('preload', 'auto');
    expect(video).not.toHaveAttribute('poster');
    expect(queryByTestId('hero-poster')).not.toBeInTheDocument();
    fireEvent.error(video);

    expect(queryByTestId('hero-video')).not.toBeInTheDocument();
    expect(getByTestId('hero-gradient-fallback')).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
    playMock.mockRestore();
    consoleError.mockRestore();
  });

  it('scrolls each hero action to its matching section and is instant for reduced motion', () => {
    mockMotionPreference(false);
    const ids = ['packages', 'shop', 'waste-guide'];
    const targets = ids.map((id) => <section key={id} id={id} />);
    const { rerender } = render(<><HeroSection />{targets}</>);
    const buttons = ['Packages', 'Shop', 'Waste Guide'];
    const scrollMocks = ids.map((id) => {
      const target = document.getElementById(id)!;
      target.scrollIntoView = vi.fn();
      return target.scrollIntoView as ReturnType<typeof vi.fn>;
    });

    buttons.forEach((label) => fireEvent.click(screen.getByRole('button', { name: label })));
    scrollMocks.forEach((scrollIntoView) => expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' }));

    mockMotionPreference(true);
    rerender(<><HeroSection />{targets}</>);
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
