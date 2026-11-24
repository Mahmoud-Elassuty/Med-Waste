import type { UserRole } from '../routes';
import { getDashboardPath } from '../routes';

const redirectOrigin = 'https://medwaste.invalid';

/** Accept only root-relative URLs that resolve back to this app's origin. */
export function getSafeNextPath(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  try {
    const target = new URL(value, redirectOrigin);
    if (target.origin !== redirectOrigin) return null;
    if (target.pathname === '/login' || target.pathname === '/register') return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

export function getPostAuthPath(role: UserRole, search: string): string {
  const params = new URLSearchParams(search);
  const next = getSafeNextPath(params.get('next'));
  if (next) return next;
  const plan = params.get('plan');
  if (role === 'customer' && plan) return `/app/subscription?${new URLSearchParams({ plan }).toString()}`;
  return getDashboardPath(role);
}

export function getPreservedAuthSearch(search: string): string {
  const current = new URLSearchParams(search);
  const preserved = new URLSearchParams();
  for (const key of ['plan', 'next']) {
    const value = current.get(key);
    if (value) preserved.set(key, value);
  }
  const query = preserved.toString();
  return query ? `?${query}` : '';
}
