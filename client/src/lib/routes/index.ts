export type UserRole = 'customer' | 'driver' | 'admin';

export function getDashboardPath(role: UserRole = 'customer'): string {
  switch (role) {
    case 'driver': return '/driver';
    case 'admin': return '/admin/overview';
    case 'customer': return '/app/dashboard';
  }
}
