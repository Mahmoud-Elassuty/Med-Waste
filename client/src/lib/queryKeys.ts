export const queryKeys = {
  auth: { currentUser: ['auth', 'me'] as const },
  public: {
    packages: ['public', 'packages'] as const,
    products: {
      catalog: (limit = 100) => ['public', 'products', 'catalog', limit] as const,
      featured: (limit = 3) => ['public', 'products', 'featured', limit] as const,
    },
  },
  me: {
    profile: ['me', 'profile'] as const,
    subscription: ['me', 'subscription'] as const,
    pickups: ['me', 'pickups'] as const,
    pickup: (id: string) => ['me', 'pickups', id] as const,
    manifests: ['me', 'manifests'] as const,
    orders: ['me', 'orders'] as const,
  },
  admin: {
    overview: ['admin', 'overview'] as const,
    customers: ['admin', 'customers'] as const,
    customer: (id: string) => ['admin', 'customers', id] as const,
    customerSubscription: (id: string) => ['admin', 'customers', id, 'subscription'] as const,
    customerNotes: (id: string) => ['admin', 'customers', id, 'notes'] as const,
    customerSubscriptions: ['admin', 'customer-subscriptions'] as const,
    pickups: ['admin', 'pickups'] as const,
    pickup: (id: string) => ['admin', 'pickups', id] as const,
    pickupNotes: (id: string) => ['admin', 'pickups', id, 'notes'] as const,
    manifests: ['admin', 'manifests'] as const,
    orders: ['admin', 'orders'] as const,
    products: ['admin', 'products'] as const,
    packages: ['admin', 'packages'] as const,
    inquiries: ['admin', 'inquiries'] as const,
  },
} as const;
