import { afterEach, describe, expect, it } from 'vitest';
import { getAuthToken, setAuthToken } from './api';

describe('access-token storage', () => {
  afterEach(() => setAuthToken(null));

  it('keeps the access token in memory and never writes it to localStorage', () => {
    localStorage.clear();
    setAuthToken('test-token');
    expect(getAuthToken()).toBe('test-token');
    expect(localStorage.length).toBe(0);
    setAuthToken(null);
    expect(getAuthToken()).toBeNull();
  });
});
