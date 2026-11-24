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

const now = new Date();
const seededAt = now.toISOString();
const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
const todayString = today.toISOString().slice(0, 10);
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

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function offsetDate(days: number): string {
  const value = new Date(today);
  value.setUTCDate(value.getUTCDate() + days);
  return dateOnly(value);
}

function weekdayDate(weekday: number, direction: 'past' | 'future', weeks = 0): string {
  const distance = direction === 'future'
    ? ((weekday - today.getUTCDay() + 7) % 7 || 7) + weeks * 7
    : ((today.getUTCDay() - weekday + 7) % 7 || 7) + weeks * 7;
  return offsetDate(direction === 'future' ? distance : -distance);
}

function monthStart(value: Date, monthOffset = 0): string {
  return dateOnly(new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + monthOffset, 1)));
}

function timestampOn(date: string, hours: number): string {
  const hour = String(hours).padStart(2, '0');
  return `${date}T${hour}:00:00.000Z`;
}

function makeHistory(pickupId: string, from: PickupStatus | null, to: PickupStatus, role: Role, timestamp: string) {
  return {
    id: `${pickupId}:history-${crypto.randomUUID()}`,
    pickupId,
    from,
    to,
    actor: { id: `${role}-seed`, role },
    note: null,
    timestamp,
  };
}

function historyFor(pickupId: string, statuses: PickupStatus[], date: string, historical: boolean) {
  const createdAt = historical ? timestampOn(date, 8) : seededAt;
  return statuses.map((status, index) => {
    const from = index ? statuses[index - 1]! : null;
    const timestamp = status === 'requested'
      ? createdAt
      : status === 'scheduled' || status === 'rescheduled'
        ? historical ? timestampOn(date, 9 + index) : seededAt
        : status === 'collected'
          ? timestampOn(date, 11)
          : status === 'completed'
            ? timestampOn(date, 15)
            : timestampOn(date, 12);
    return makeHistory(pickupId, from, status, 'admin', timestamp);
  });
}

type PickupSeed = {
  customer: number;
  status: PickupStatus;
  date: string;
  items: Array<{ wasteType: WasteType; estimatedKg: number; actualKg?: number }>;
  rescheduled?: boolean;
};

function transitionsFor(seed: PickupSeed): PickupStatus[] {
  if (seed.status === 'requested') return ['requested'];
  if (seed.status === 'scheduled') return seed.rescheduled
    ? ['requested', 'scheduled', 'rescheduled', 'scheduled']
    : ['requested', 'scheduled'];
  if (seed.status === 'collected') return ['requested', 'scheduled', 'collected'];
  if (seed.status === 'completed') return ['requested', 'scheduled', 'collected', 'completed'];
  if (seed.status === 'missed') return ['requested', 'scheduled', 'missed'];
  return ['requested', 'cancelled'];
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

  const seededSubscriptionStatuses: Array<Subscription['status'] | null> = ['active', 'pending', null, 'expired', 'cancelled', 'active'];
  const customerPlanCodes = ['standard', 'basic', 'premium', 'premium', 'standard', 'basic'];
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
    const pkg = packageContent.find(({ code }) => code === customerPlanCodes[index])!;
    const status = seededSubscriptionStatuses[index];
    customers.push(customer);
    users.push(user);
    credentials.set(user.email, { userId, password: demoPassword });
    if (status) {
      const currentPeriodStart = status === 'active' ? monthStart(now) : monthStart(now, -1);
      const currentPeriodEnd = status === 'active' ? monthStart(now, 1) : monthStart(now);
      subscriptions.push({
        id: `subscription-demo-${index + 1}`, customerId, packageId: pkg.code, status,
        currentPeriodStart: status === 'pending' ? null : timestampOn(currentPeriodStart, 0),
        currentPeriodEnd: status === 'pending' ? null : timestampOn(currentPeriodEnd, 0),
        createdAt: seededAt, updatedAt: seededAt,
      });
    }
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

  const pickupSeeds: PickupSeed[] = [
    // Active Standard account: three completed pickups total exactly 62 kg in this period.
    { customer: 0, status: 'completed', date: weekdayDate(4, 'past', 1), items: [{ wasteType: 'infectious', estimatedKg: 8, actualKg: 8 }, { wasteType: 'sharps', estimatedKg: 12, actualKg: 12 }] },
    { customer: 0, status: 'completed', date: weekdayDate(1, 'past'), items: [{ wasteType: 'infectious', estimatedKg: 13, actualKg: 13 }, { wasteType: 'general', estimatedKg: 9, actualKg: 9 }] },
    { customer: 0, status: 'completed', date: weekdayDate(4, 'past'), items: [{ wasteType: 'pathological', estimatedKg: 9, actualKg: 9 }, { wasteType: 'chemical', estimatedKg: 11, actualKg: 11 }] },
    { customer: 0, status: 'scheduled', date: weekdayDate(4, 'future'), items: [{ wasteType: 'infectious', estimatedKg: 7 }, { wasteType: 'sharps', estimatedKg: 7 }] },
    { customer: 0, status: 'requested', date: weekdayDate(1, 'future'), items: [{ wasteType: 'infectious', estimatedKg: 6 }, { wasteType: 'general', estimatedKg: 6 }] },
    { customer: 0, status: 'cancelled', date: weekdayDate(1, 'past', 1), items: [{ wasteType: 'general', estimatedKg: 7 }] },
    // Expired/cancelled accounts retain a small amount of historical collection activity.
    { customer: 3, status: 'completed', date: weekdayDate(4, 'past', 5), items: [{ wasteType: 'chemical', estimatedKg: 5, actualKg: 5 }] },
    { customer: 3, status: 'missed', date: weekdayDate(2, 'past', 4), items: [{ wasteType: 'sharps', estimatedKg: 4 }] },
    { customer: 3, status: 'cancelled', date: weekdayDate(4, 'past', 3), items: [{ wasteType: 'pharmaceutical', estimatedKg: 3 }] },
    { customer: 4, status: 'completed', date: weekdayDate(1, 'past', 4), items: [{ wasteType: 'infectious', estimatedKg: 8, actualKg: 8 }] },
    { customer: 4, status: 'cancelled', date: weekdayDate(4, 'past', 3), items: [{ wasteType: 'general', estimatedKg: 5 }] },
    // Second active demo account and mixed lifecycle states for admin screens.
    { customer: 5, status: 'completed', date: weekdayDate(0, 'past'), items: [{ wasteType: 'pathological', estimatedKg: 7, actualKg: 7 }] },
    { customer: 5, status: 'scheduled', date: weekdayDate(0, 'future'), items: [{ wasteType: 'infectious', estimatedKg: 5 }] },
    { customer: 5, status: 'scheduled', date: weekdayDate(0, 'past', 1), items: [{ wasteType: 'sharps', estimatedKg: 4 }], rescheduled: true },
  ];

  const pickupNumbers: Record<number, number> = {};
  const manifestNumbers: Record<number, number> = {};
  const pickups: Pickup[] = [];
  const manifests: Manifest[] = [];

  pickupSeeds.forEach((seed, index) => {
    const id = `pickup-demo-${String(index + 1).padStart(2, '0')}`;
    const customer = customers[seed.customer]!;
    const subscription = subscriptions.find(({ customerId }) => customerId === customer.id);
    const pkg = subscription ? packages.find(({ id: packageId }) => packageId === subscription.packageId) : undefined;
    const createdAt = seed.date < todayString ? timestampOn(seed.date, 8) : seededAt;
    const pickupYear = new Date(createdAt).getUTCFullYear();
    const numberCounter = (pickupNumbers[pickupYear] ?? 0) + 1;
    pickupNumbers[pickupYear] = numberCounter;
    const items = seed.items.map((item, itemIndex) => ({ id: `${id}-item-${itemIndex + 1}`, ...item }));
    const statuses = transitionsFor(seed);
    const statusHistory = historyFor(id, statuses, seed.date, seed.date < todayString);
    const pickup: Pickup = {
      id,
      number: `PU-${pickupYear}-${String(numberCounter).padStart(4, '0')}`,
      customerId: customer.id,
      packageId: pkg?.id ?? customerPlanCodes[seed.customer]!,
      subscriptionId: subscription?.id ?? null,
      status: seed.status,
      scheduledDate: seed.date,
      items,
      note: null,
      statusHistory,
      createdAt,
      updatedAt: statusHistory.at(-1)?.timestamp ?? createdAt,
    };
    pickups.push(pickup);

    const collected = seed.status === 'collected' || seed.status === 'completed';
    if (collected) {
      const collectedAt = statusHistory.find(({ to }) => to === 'collected')?.timestamp ?? timestampOn(seed.date, 11);
      const year = new Date(collectedAt).getUTCFullYear();
      const manifestCounter = manifestNumbers[year] ?? 0;
      manifestNumbers[year] = manifestCounter + 1;
      const manifestItems = items.flatMap((item, itemIndex) => item.actualKg === undefined ? [] : [{ id: `${id}-manifest-item-${itemIndex + 1}`, wasteType: item.wasteType, actualKg: item.actualKg }]);
      manifests.push({
        id: `manifest-demo-${manifests.length + 1}`,
        manifestNumber: nextManifestNumber(manifestCounter, year),
        verifyCode: `demo-verify-code-${String(manifests.length + 1).padStart(8, '0')}`,
        pickupId: id,
        customerId: customer.id,
        items: manifestItems,
        totalKg: manifestItems.reduce((total, item) => total + item.actualKg, 0),
        collectedAt,
        createdAt: collectedAt,
      });
    }
  });

  const activeCustomer = customers[0]!;
  const secondaryCustomer = customers[4]!;
  const year = now.getUTCFullYear();
  const firstOrder: Order = {
    id: 'order-demo-1', number: `ORD-${year}-0001`, code: `OR-${year}-000001`, customerId: activeCustomer.id,
    items: [{ id: 'order-demo-1-item-1', productId: products[0]!.id, sku: products[0]!.sku, name: products[0]!.name, unitPricePiasters: products[0]!.pricePiasters, quantity: 2 }],
    totalPiasters: products[0]!.pricePiasters * 2, status: 'delivered', shippingAddress: activeCustomer.address!, city: activeCustomer.city!,
    statusHistory: [
      { id: 'order-demo-1-history-1', orderId: 'order-demo-1', from: null, to: 'placed', actor: { id: activeCustomer.userId, role: 'customer' }, note: null, timestamp: seededAt },
      { id: 'order-demo-1-history-2', orderId: 'order-demo-1', from: 'placed', to: 'confirmed', actor: { id: admin.id, role: 'admin' }, note: null, timestamp: seededAt },
      { id: 'order-demo-1-history-3', orderId: 'order-demo-1', from: 'confirmed', to: 'delivered', actor: { id: admin.id, role: 'admin' }, note: null, timestamp: seededAt },
    ], createdAt: seededAt, updatedAt: seededAt,
  };
  const secondOrder: Order = {
    id: 'order-demo-2', number: `ORD-${year}-0002`, code: `OR-${year}-000002`, customerId: secondaryCustomer.id,
    items: [{ id: 'order-demo-2-item-1', productId: products[1]!.id, sku: products[1]!.sku, name: products[1]!.name, unitPricePiasters: products[1]!.pricePiasters, quantity: 1 }],
    totalPiasters: products[1]!.pricePiasters, status: 'confirmed', shippingAddress: secondaryCustomer.address!, city: secondaryCustomer.city!,
    statusHistory: [
      { id: 'order-demo-2-history-1', orderId: 'order-demo-2', from: null, to: 'placed', actor: { id: users[5]!.id, role: 'customer' }, note: null, timestamp: seededAt },
      { id: 'order-demo-2-history-2', orderId: 'order-demo-2', from: 'placed', to: 'confirmed', actor: { id: admin.id, role: 'admin' }, note: null, timestamp: seededAt },
    ], createdAt: seededAt, updatedAt: seededAt,
  };
  const thirdOrder: Order = {
    id: 'order-demo-3', number: `ORD-${year}-0003`, code: `OR-${year}-000003`, customerId: activeCustomer.id,
    items: [{ id: 'order-demo-3-item-1', productId: products[2]!.id, sku: products[2]!.sku, name: products[2]!.name, unitPricePiasters: products[2]!.pricePiasters, quantity: 1 }],
    totalPiasters: products[2]!.pricePiasters, status: 'placed', shippingAddress: activeCustomer.address!, city: activeCustomer.city!,
    statusHistory: [{ id: 'order-demo-3-history-1', orderId: 'order-demo-3', from: null, to: 'placed', actor: { id: activeCustomer.userId, role: 'customer' }, note: null, timestamp: seededAt }],
    createdAt: seededAt, updatedAt: seededAt,
  };
  const orders = [firstOrder, secondOrder, thirdOrder];
  const inquiries: Inquiry[] = [
    { id: 'inquiry-demo-1', name: 'Nadia Ibrahim', facility: 'Nasr City Clinic', email: 'nadia@placeholder.test', message: 'Please send information about weekly pickup service.', status: 'new', handledBy: null, createdAt: seededAt, updatedAt: seededAt },
    { id: 'inquiry-demo-2', name: 'Hossam Youssef', facility: 'Giza Medical Lab', email: 'hossam@placeholder.test', message: 'We would like a product catalog for our laboratory.', status: 'handled', handledBy: admin.id, createdAt: seededAt, updatedAt: seededAt },
  ];

  return {
    users, credentials, customers, packages, subscriptions, pickups, manifests, products, orders, inquiries,
    sessionTokens: new Map(),
    counters: { manifest: manifestNumbers, order: { [year]: orders.length }, pickup: pickupNumbers },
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
