import { Outlet } from 'react-router-dom';
import { AuthProvider } from '../lib/auth/AuthProvider';

/** Gives every route access to the session while keeping navigation inside the router. */
export function AuthProviderRoute() {
  return <AuthProvider><Outlet /></AuthProvider>;
}
