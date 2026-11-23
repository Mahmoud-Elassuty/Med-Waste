export const USER_ROLES = ['customer', 'admin'] as const;
export type UserRole = typeof USER_ROLES[number];

export function getDashboardPath(role: UserRole = 'customer'): string {
  switch (role) {
    case 'admin': return '/admin/overview';
    case 'customer': return '/app';
  }
}
