export type UserRole = 'customer' | 'admin';

export function getDashboardPath(role: UserRole = 'customer'): string {
  switch (role) {
    case 'admin': return '/admin/overview';
    case 'customer': return '/app/dashboard';
  }
}
