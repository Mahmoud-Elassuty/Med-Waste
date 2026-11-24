import { useAuth } from './AuthProvider';

/** Compatibility selector for public navigation; identity now comes from the real session. */
export function useCurrentUser() {
  const { user } = useAuth();
  return user ? { id: user.id, role: user.role } : null;
}
