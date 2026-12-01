import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '../components/ui/Skeleton';
import { DashboardLoading } from '../components/ui/DashboardLoading';
import { useAuth } from '../lib/auth/AuthProvider';
import { getDashboardPath, type UserRole } from '../lib/routes';
import { t } from '../lib/i18n';

function AuthLoading({ dashboard = false }: { dashboard?: boolean }) {
  if (dashboard) return <DashboardLoading />;
  return <div role="status" aria-label={t('authLoading')} className="grid min-h-[50vh] place-items-center bg-white-50 p-6"><div className="grid w-full max-w-lg gap-4 rounded-2xl border border-mist-100 bg-white p-8 shadow-sm"><Skeleton shape="text" className="h-7 w-1/3" /><Skeleton shape="text" className="w-full" /><Skeleton className="h-12 w-full" /></div></div>;
}

export function RequireRole({ role, children }: { role: UserRole; children?: ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <AuthLoading dashboard />;
  if (!user) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?${new URLSearchParams({ next }).toString()}`} replace />;
  }
  if (user.role !== role) return <Navigate to={getDashboardPath(user.role)} replace />;
  return children ?? <Outlet />;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { status, user, postAuthRedirect } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <AuthLoading />;
  if (user && !(location.pathname === '/login' && postAuthRedirect)) return <Navigate to={postAuthRedirect ?? getDashboardPath(user.role)} replace />;
  return children;
}
