import {
  egpToPiasters,
  nextManifestNumber,
  type Customer,
  type Inquiry,
  type Manifest,
  type Order,
  type Package,
  type Pickup,
  type PickupStatus,
  type Product,
  type Role,
  type Subscription,
  type User,
  type WasteType,
} from '@medwaste/shared';
import { packages as packageContent } from '../content/packages';
import { products as productContent } from '../content/products';

const seededAt = '2026-11-22T12:00:00.000Z';
const demoPassword = 'DemoCustomer123!';
export const DEMO_ADMIN_EMAIL = 'admin@medwaste.test';
export const DEMO_ADMIN_PASSWORD = 'DemoAdmin123!';
export const DEMO_CUSTOMER_PASSWORD = demoPassword;

export interface MockCredential { userId: string; password: string }
export interface MockDatabase {
  users: User[];
  credentials: Map<string, MockCredential>;
  customers: Customer[];
  packages: Package[];
  subscriptions: Subscription[];
  pickups: Pickup[];
  manifests: Manifest[];
  products: Product[];
  orders: Order[];
  inquiries: Inquiry[];
  sessionTokens: Map<string, string>;
  counters: { manifest: Record<number, number>; order: Record<number, number>; pickup: Record<number, number> };
}

const customerSeed = [
  { facilityName: 'Nile Family Clinic', contactName: 'Mariam Khaled', email: 'mariam@nileclinic.medwaste.test', phone: '+201000000101', city: 'Cairo', address: '12 Tahrir Street, Dokki' },
  { facilityName: 'Garden City Medical Center', contactName: 'Omar Samir', email: 'omar@gardencity.medwaste.test', phone: '+201000000102', city: 'Cairo', address: '4 Qasr El Aini Street' },
  { facilityName: 'Giza Diagnostic Lab', contactName: 'Salma Adel', email: 'salma@gizalab.medwaste.test', phone: '+201000000103', city: 'Giza', address: '18 Faisal Street' },
  { facilityName: 'Maadi Care Hospital', contactName: 'Karim Nabil', email: 'karim@maadicare.medwaste.test', phone: '+201000000104', city: 'Cairo', address: '7 Road 9, Maadi' },
  { facilityName: 'Imbaba Community Clinic', contactName: 'Yasmin Fathy', email: 'yasmin@imbabaclinic.medwaste.test', phone: '+201000000105', city: 'Giza', address: '23 El Wehda Street' },
  { facilityName: 'Heliopolis Surgical Center', contactName: 'Tarek Mostafa', email: 'tarek@heliopolissurgical.medwaste.test', phone: '+201000000106', city: 'Cairo', address: '3 El Hegaz Square' },
] as const;

function makeHistory(id: string, from: PickupStatus | null, to: PickupStatus, role: Role, note: string | null = null) {
  return { id, pickupId: id.split(':')[0]!, from, to, actor: { id: `${role}-seed`, role }, note, timestamp: seededAt };
}

function seedDatabase(): MockDatabase {
  const users: User[] = [];
  const credentials = new Map<string, MockCredential>();
  const customers: Customer[] = [];
  const subscriptions: Subscription[] = [];

  const admin: User = {
    id: 'user-admin-demo', name: 'MedWaste Admin', email: DEMO_ADMIN_EMAIL, phone: '+202000000000', role: 'admin',
    customerId: null, createdAt: seededAt, updatedAt: seededAt,
  };
  users.push(admin);
  credentials.set(admin.email, { userId: admin.id, password: DEMO_ADMIN_PASSWORD });

  const seededSubscriptionStatuses: Subscription['status'][] = ['active', 'pending', 'expired', 'cancelled', 'active', 'expired'];
  customerSeed.forEach((source, index) => {
    const customerId = `customer-demo-${index + 1}`;
    const userId = `user-customer-demo-${index + 1}`;
    const customer: Customer = {
      id: customerId, userId, facilityName: source.facilityName, contactName: source.contactName,
      email: source.email, phone: source.phone, city: source.city, address: source.address,
      createdAt: seededAt, updatedAt: seededAt,
    };
    const user: User = {
      id: userId, name: source.contactName, email: source.email, phone: source.phone, role: 'customer',
      customerId, createdAt: seededAt, updatedAt: seededAt,
    };
    const pkg = packageContent[index % packageContent.length]!;
    const status = seededSubscriptionStatuses[index]!;
    customers.push(customer);
    users.push(user);
    credentials.set(user.email, { userId, password: demoPassword });
    subscriptions.push({
      id: `subscription-demo-${index + 1}`, customerId, packageId: pkg.code, status,
      currentPeriodStart: status === 'pending' ? null : '2026-11-01T00:00:00.000Z',
      currentPeriodEnd: status === 'pending' ? null : '2026-12-01T00:00:00.000Z',
      createdAt: seededAt, updatedAt: seededAt,
    });
  });

  const packages: Package[] = packageContent.map((pkg) => ({
    id: pkg.code,
    code: pkg.code,
    name: pkg.name,
    pickupsPerWeek: pkg.pickupsPerWeek,
    includedKgPerMonth: pkg.includedKgPerMonth,
    priceMonthlyPiasters: egpToPiasters(pkg.priceMonthly),
    overagePricePerKgPiasters: egpToPiasters(pkg.overagePricePerKg),
    extraPickupPricePiasters: egpToPiasters(pkg.extraPickupPrice),
    ...(pkg.description ? { description: pkg.description } : {}),
    features: [...pkg.features],
    isPopular: pkg.isPopular,
    isActive: true,
    sortOrder: pkg.sortOrder,
    ...(pkg.audience ? { audience: pkg.audience } : {}),
    pickupWeekdays: pkg.pickupWeekdays?.length ? [...pkg.pickupWeekdays] : [6],
  }));

  const products: Product[] = productContent.map((product, index) => ({
    id: product.sku,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    category: product.category,
    wasteTypes: [...product.wasteTypes],
    pricePiasters: egpToPiasters(product.price),
    stock: product.stock,
    images: [...product.images],
    ...(product.description ? { description: product.description } : {}),
    isActive: true,
    isFeatured: index < 3,
    createdAt: seededAt,
    updatedAt: seededAt,
  }));

  const pickups: Pickup[] = [];
  const manifests: Manifest[] = [];
  let manifestCounter = 0;
  const pickupSeeds: Array<{ customer: number; status: PickupStatus; date: string }> = [
    { customer: 0, status: 'requested', date: '2026-11-24' },
    { customer: 0, status: 'scheduled', date: '2026-11-25' },
    { customer: 0, status: 'collected', date: '2026-11-20' },
    { customer: 1, status: 'requested', date: '2026-11-26' },
    { customer: 1, status: 'scheduled', date: '2026-11-23' },
    { customer: 1, status: 'completed', date: '2026-11-18' },
    { customer: 2, status: 'scheduled', date: '2026-11-27' },
    { customer: 2, status: 'missed', date: '2026-11-17' },
    { customer: 2, status: 'completed', date: '2026-11-19' },
    { customer: 3, status: 'cancelled', date: '2026-11-21' },
    { customer: 3, status: 'scheduled', date: '2026-11-29' },
    { customer: 4, status: 'collected', date: '2026-11-22' },
    { customer: 4, status: 'completed', date: '2026-11-15' },
    { customer: 5, status: 'scheduled', date: '2026-11-30' },
    { customer: 5, status: 'scheduled', date: '2026-11-16' },
  ];

  pickupSeeds.forEach((seed, index) => {
    const id = `pickup-demo-${String(index + 1).padStart(2, '0')}`;
    const customer = customers[seed.customer]!;
    const subscription = subscriptions[seed.customer]!;
    const wasteType = (['infectious', 'sharps', 'pathological', 'chemical', 'general', 'pharmaceutical'] as const)[index % 6] as WasteType;
    const collected = seed.status === 'collected' || seed.status === 'completed';
    const item = { id: `${id}-item-1`, wasteType, estimatedKg: 2 + (index % 5), ...(collected ? { actualKg: 1.8 + (index % 5) } : {}) };
    const transitions: PickupStatus[] = seed.status === 'requested'
      ? ['requested']
      : seed.status === 'scheduled'
        ? ['requested', ...(index === 13 ? ['rescheduled' as const] : []), 'scheduled']
        : seed.status === 'collected'
          ? ['requested', 'scheduled', 'collected']
          : seed.status === 'completed'
            ? ['requested', 'scheduled', 'collected', 'completed']
            : seed.status === 'missed'
              ? ['requested', 'scheduled', 'missed']
              : ['requested', 'cancelled'];
    const statusHistory = transitions.map((to, historyIndex) => makeHistory(`${id}:history-${historyIndex + 1}`, historyIndex ? transitions[historyIndex - 1]! : null, to, 'admin'));
    const pickup: Pickup = {
      id, customerId: customer.id, packageId: subscription.packageId, subscriptionId: subscription.id,
      status: seed.status, scheduledDate: seed.date, items: [item], note: null,
      statusHistory, createdAt: seededAt, updatedAt: seededAt,
    };
    pickups.push(pickup);

    if (collected) {
      manifestCounter += 1;
      const collectedAt = '2026-11-21T10:30:00.000Z';
      manifests.push({
        id: `manifest-demo-${manifestCounter}`,
        manifestNumber: nextManifestNumber(manifestCounter - 1, 2026),
        verifyCode: `demo-verify-code-${String(manifestCounter).padStart(8, '0')}`,
        pickupId: id,
        customerId: customer.id,
        items: [{ id: `manifest-item-${manifestCounter}-1`, wasteType, actualKg: item.actualKg! }],
        totalKg: item.actualKg!, collectedAt, createdAt: collectedAt,
      });
    }
  });

  const orders: Order[] = [
    {
      id: 'order-demo-1', code: 'OR-2026-000001', customerId: customers[0]!.id,
      items: [{ id: 'order-demo-1-item-1', productId: products[0]!.id, sku: products[0]!.sku, name: products[0]!.name, unitPricePiasters: products[0]!.pricePiasters, quantity: 2 }],
      totalPiasters: products[0]!.pricePiasters * 2, status: 'placed', shippingAddress: customers[0]!.address!, city: customers[0]!.city!,
      statusHistory: [{ id: 'order-demo-1-history-1', orderId: 'order-demo-1', from: null, to: 'placed', actor: { id: users[1]!.id, role: 'customer' }, note: null, timestamp: seededAt }], createdAt: seededAt, updatedAt: seededAt,
    },
    {
      id: 'order-demo-2', code: 'OR-2026-000002', customerId: customers[4]!.id,
      items: [{ id: 'order-demo-2-item-1', productId: products[1]!.id, sku: products[1]!.sku, name: products[1]!.name, unitPricePiasters: products[1]!.pricePiasters, quantity: 1 }],
      totalPiasters: products[1]!.pricePiasters, status: 'confirmed', shippingAddress: customers[4]!.address!, city: customers[4]!.city!,
      statusHistory: [
        { id: 'order-demo-2-history-1', orderId: 'order-demo-2', from: null, to: 'placed', actor: { id: users[5]!.id, role: 'customer' }, note: null, timestamp: seededAt },
        { id: 'order-demo-2-history-2', orderId: 'order-demo-2', from: 'placed', to: 'confirmed', actor: { id: admin.id, role: 'admin' }, note: null, timestamp: seededAt },
      ], createdAt: seededAt, updatedAt: seededAt,
    },
  ];
  const inquiries: Inquiry[] = [
    { id: 'inquiry-demo-1', name: 'Nadia Ibrahim', facility: 'Nasr City Clinic', email: 'nadia@placeholder.test', message: 'Please send information about weekly pickup service.', status: 'new', handledBy: null, createdAt: seededAt, updatedAt: seededAt },
    { id: 'inquiry-demo-2', name: 'Hossam Youssef', facility: 'Giza Medical Lab', email: 'hossam@placeholder.test', message: 'We would like a product catalog for our laboratory.', status: 'handled', handledBy: admin.id, createdAt: seededAt, updatedAt: seededAt },
  ];

  return {
    users, credentials, customers, packages, subscriptions, pickups, manifests, products, orders, inquiries,
    sessionTokens: new Map(), counters: { manifest: { 2026: manifestCounter }, order: { 2026: orders.length }, pickup: { 2026: pickups.length } },
  };
}

export const mockDb = seedDatabase();

/** Development console reset; tests use the same reset explicitly. */
export function resetMockDb(): void {
  if (!import.meta.env.DEV && import.meta.env.MODE !== 'test') throw new Error('Mock data can only be reset in development or tests.');
  Object.assign(mockDb, seedDatabase());
}

export function getCustomerByUserId(userId: string): Customer | undefined {
  return mockDb.customers.find((customer) => customer.userId === userId);
}

export function getSubscriptionForCustomer(customerId: string): Subscription | undefined {
  return mockDb.subscriptions.find((subscription) => subscription.customerId === customerId);
}
