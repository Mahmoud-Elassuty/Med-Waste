import { describe, expect, it } from 'vitest';
import { shouldShowPlaceholderNotes } from './placeholderNotes';

describe('footer placeholder notes visibility', () => {
  it('shows notes in development', () => {
    expect(shouldShowPlaceholderNotes(true, undefined, false)).toBe(true);
  });

  it('shows notes when explicitly enabled outside production', () => {
    expect(shouldShowPlaceholderNotes(false, 'true', false)).toBe(true);
  });

  it('hides notes in production, even if the development override is set', () => {
    expect(shouldShowPlaceholderNotes(false, 'true', true)).toBe(false);
    expect(shouldShowPlaceholderNotes(false, undefined, true)).toBe(false);
  });
});
