import {
  packageDTOArraySchema,
  productPublicDTOArraySchema,
  wasteTypeDTOArraySchema,
  type PackageDTO,
  type ProductPublicDTO,
  type WasteTypeDTO,
} from '@medwaste/shared';

const API_BASE = `${import.meta.env.VITE_API_ORIGIN?.replace(/\/$/, '') ?? ''}/api/v1`;

export interface ApiErrorBody { error: { code: string; message: string; fields?: Record<string, string[]> } }
export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly fields?: Record<string, string[]>) { super(message); this.name = 'ApiError'; }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, { ...init, headers, credentials: 'include' });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as ApiErrorBody | null)?.error;
    throw new ApiError(response.status, error?.code ?? 'REQUEST_FAILED', error?.message ?? response.statusText, error?.fields);
  }
  return body as T;
}

function unwrapData(body: unknown): unknown {
  if (body && typeof body === 'object' && 'data' in body) return body.data;
  return body;
}

export async function getPackages(): Promise<PackageDTO[]> {
  return packageDTOArraySchema.parse(unwrapData(await api<unknown>('/packages')));
}

export interface GetProductsOptions { featured?: boolean; limit?: number }
export async function getProducts(options: GetProductsOptions = {}): Promise<ProductPublicDTO[]> {
  const params = new URLSearchParams();
  if (options.featured !== undefined) params.set('featured', String(options.featured));
  if (options.limit !== undefined) params.set('limit', String(options.limit));
  const queryString = params.toString();
  const query = queryString ? `?${queryString}` : '';
  return productPublicDTOArraySchema.parse(unwrapData(await api<unknown>(`/products${query}`)));
}

export async function getWasteTypes(): Promise<WasteTypeDTO[]> {
  return wasteTypeDTOArraySchema.parse(unwrapData(await api<unknown>('/waste-types')));
}
