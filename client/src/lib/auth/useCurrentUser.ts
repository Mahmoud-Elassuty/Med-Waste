import type { UserRole } from '../routes';

export interface CurrentUser {
  id: string;
  role: UserRole;
}

// TODO(phase-4): real auth
export function useCurrentUser(): CurrentUser | null {
  if (!import.meta.env.DEV) return null;
  const role = import.meta.env.VITE_DEV_ROLE;
  if (role !== 'customer' && role !== 'driver' && role !== 'admin') return null;
  return { id: `dev-${role}`, role };
}
