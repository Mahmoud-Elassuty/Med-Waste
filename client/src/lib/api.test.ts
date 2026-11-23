import { afterEach, describe, expect, it, vi } from 'vitest';
import { packages } from '../content/packages';
import { products } from '../content/products';
import { wasteTypes } from '../content/wasteTypes';
import { getPackages, getProducts, getWasteTypes } from './api';
import { getDataSource } from '../hooks/dataSource';

describe('public API data source', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('defaults to local and selects the configured data source', () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'local');
    expect(getDataSource()).toBe('local');
    vi.stubEnv('VITE_DATA_SOURCE', 'api');
    expect(getDataSource()).toBe('api');
  });

  it('calls the public endpoints and validates their data payloads', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: packages }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: products.slice(0, 3) }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: wasteTypes }) });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getPackages()).resolves.toHaveLength(3);
    await expect(getProducts({ featured: true, limit: 3 })).resolves.toHaveLength(3);
    await expect(getWasteTypes()).resolves.toHaveLength(6);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      expect.stringMatching(/\/api\/packages$/),
      expect.stringMatching(/\/api\/products\?featured=true&limit=3$/),
      expect.stringMatching(/\/api\/waste-types$/),
    ]);
  });

  it('rejects API data that does not match the DTO schema', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{ sku: 'bad' }] }) }));
    await expect(getProducts()).rejects.toThrow();
  });
});
