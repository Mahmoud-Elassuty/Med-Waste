import { describe, expect, it } from 'vitest';
import { shouldShowPlaceholderNotes } from './placeholderNotes';

describe('footer placeholder notes visibility', () => {
  it('shows notes in development', () => {
    expect(shouldShowPlaceholderNotes(true)).toBe(true);
  });

  it('shows notes when explicitly enabled by Vite env', () => {
    expect(shouldShowPlaceholderNotes(false, 'true')).toBe(true);
  });

  it('hides notes in production unless explicitly enabled', () => {
    expect(shouldShowPlaceholderNotes(false)).toBe(false);
    expect(shouldShowPlaceholderNotes(false, 'false')).toBe(false);
  });
});
