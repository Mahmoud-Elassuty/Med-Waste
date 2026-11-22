import { describe, expect, it } from 'vitest';
import { site } from './site';

describe('site contact placeholders', () => {
  it('keeps contact details unmistakably synthetic until approved values are supplied', () => {
    expect(site.phone).toMatch(/^\+20 000 000 0000$/);
    expect(site.email).toMatch(/^hello@example\.com$/);
  });
});
