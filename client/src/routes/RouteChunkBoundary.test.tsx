import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RouteChunkBoundary } from './RouteChunkBoundary';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('RouteChunkBoundary', () => {
  it('shows a reload action when a lazy route fails to load', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function FailedChunk(): never { throw new Error('Chunk request failed'); }
    render(<RouteChunkBoundary><FailedChunk /></RouteChunkBoundary>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'This page could not load' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  });
});
