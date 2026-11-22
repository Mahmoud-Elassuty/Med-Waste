import { describe, expect, it } from 'vitest';
import { shouldShowPlaceholderNotes } from './placeholderNotes';

describe('footer placeholder notes visibility', () => {
  it('shows notes in development', () => {
    expect(shouldShowPlaceholderNotes(true)).toBe(true);
  });

  it('hides notes in production', () => {
    expect(shouldShowPlaceholderNotes(false)).toBe(false);
  });
});
