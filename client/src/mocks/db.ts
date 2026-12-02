import {
  egpToPiasters,
  nextManifestNumber,
  DEFAULT_ADMIN_SETTINGS,
  type Customer,
  type CustomerNote,
  type CustomerNotification,
  type Inquiry,
  type InquiryNote,
  type AdminSettings,
  type Manifest,
  type Order,
  type Package,
  type Pickup,
  type PickupNote,
  type PickupStatus,
  type Product,
  type Role,
  type Subscription,
  type SubscriptionEvent,
  type User,
  type WasteType,
} from '@medwaste/shared';
import { packages as packageContent } from '../content/packages';
import { products as productContent } from '../content/products';
import { todayInCairo } from '../lib/admin/pickups';
import { addCalendarDays } from '../lib/calendar';

const now = new Date();
const seededAt = now.toISOString();
const todayString = todayInCairo(now);
const today = new Date(`${todayString}T00:00:00.000Z`);
const demoPassword = 'DemoCustomer123!';
export const DEMO_ADMIN_EMAIL = 'admin@medwaste.test';
export const DEMO_ADMIN_PASSWORD = 'DemoAdmin123!';
export const DEMO_CUSTOMER_PASSWORD = demoPassword;

export interface MockCredential { userId: string; password: string }
export interface MockDatabase {
  users: User[];
  credentials: Map<string, MockCredential>;
  customers: Customer[];
  customerNotes: CustomerNote[];
  customerNotifications: CustomerNotification[];
  inquiryNotes: InquiryNote[];
  settings: AdminSettings;
  packages: Package[];
  subscriptions: Subscription[];
  pickups: Pickup[];
  pickupNotes: PickupNote[];
  manifests: Manifest[];
  products: Product[];
  orders: Order[];
  inquiries: Inquiry[];
  subscriptionEvents: SubscriptionEvent[];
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
  const [year, month] = todayInCairo(value).split('-').map(Number);
  return dateOnly(new Date(Date.UTC(year!, month! - 1 + monthOffset, 1)));
}

function timestampOn(date: string, hours: number): string {
  const hour = String(hours).padStart(2, '0');
  return `${date}T${hour}:00:00.000Z`;
}

function makeHistory(pickupId: string, from: PickupStatus | null, to: PickupStatus, role: Role, actorName: string, timestamp: string) {
  return {
    id: `${pickupId}:history-${crypto.randomUUID()}`,
    pickupId,
    from,
    to,
    actor: { id: `${role}-seed`, role },
    actorName,
    actorRole: role,
    reason: null,
    note: null,
    timestamp,
  };
}

function historyFor(pickupId: string, statuses: PickupStatus[], date: string, historical: boolean, requesterName: string) {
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
    const isRequest = status === 'requested';
    return makeHistory(pickupId, from, status, isRequest ? 'customer' : 'admin', isRequest ? requesterName : 'MedWaste Admin', timestamp);
  });
}

type PickupSeed = {
  customer: number;
  status: PickupStatus;
  date: string;
  items: Array<{ wasteType: WasteType; estimatedKg: number; actualKg?: number }>;
  rescheduled?: boolean;
  cairoDate?: boolean;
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

function offsetCairoDate(today: string, offset: number): string {
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function makeAdminDemoPickupSeeds(today: string, firstCustomerIndex: number): PickupSeed[] {
  const streams: WasteType[] = ['infectious', 'sharps', 'pathological', 'pharmaceutical', 'chemical', 'general'];
  const makeItems = (index: number, completed: boolean) => {
    const count = index % 4 === 0 ? 2 : 1;
    return Array.from({ length: count }, (_, itemIndex) => {
      const estimatedKg = 5 + ((index * 7 + itemIndex * 11) % 24) / 2;
      return {
        wasteType: streams[(index + itemIndex * 2) % streams.length]!,
        estimatedKg,
        ...(completed ? { actualKg: Math.max(0.5, estimatedKg - ((index + itemIndex) % 3) / 2) } : {}),
      };
    });
  };
  const seed = (status: PickupStatus, offset: number, index: number, extra: Partial<PickupSeed> = {}): PickupSeed => ({
    customer: firstCustomerIndex + index % 12,
    status,
    date: offsetCairoDate(today, offset),
    cairoDate: true,
    items: makeItems(index, status === 'completed' || status === 'collected'),
    ...extra,
  });
  const requested = Array.from({ length: 7 }, (_, index) => seed('requested', index + 1, index));
  const scheduledOffsets = [-3, -1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const scheduled = scheduledOffsets.map((offset, index) => seed('scheduled', offset, index + 8, index === 6 ? { rescheduled: true } : {}));
  const completedOffsets = [0, 0, -1, -2, -4, -6, -8, -10, -12, -14, -16, -18, -20, -22, -25, -28, -31, -35, -40, -45, -50, -55, -60, -65, -70];
  const completed = completedOffsets.map((offset, index) => seed('completed', offset, index + 22));
  return [
    ...requested,
    ...scheduled,
    ...completed,
    seed('cancelled', -5, 45),
    seed('missed', -6, 46),
  ];
}

function seedDatabase(): MockDatabase {
  const adminToday = todayInCairo(now);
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
  const additionalAdmins: User[] = [
    { id: 'user-admin-demo-2', name: 'Samira Fawzy', email: 'samira.admin@medwaste.test', phone: '+202000000002', role: 'admin', customerId: null, createdAt: seededAt, updatedAt: seededAt },
    { id: 'user-admin-demo-3', name: 'Omar Younis', email: 'omar.admin@medwaste.test', phone: '+202000000003', role: 'admin', customerId: null, createdAt: seededAt, updatedAt: seededAt },
  ];
  users.push(...additionalAdmins);
  for (const user of additionalAdmins) credentials.set(user.email, { userId: user.id, password: DEMO_ADMIN_PASSWORD });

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
      const currentPeriodEnd = status === 'active' ? monthStart(now, 2) : monthStart(now);
      subscriptions.push({
        id: `subscription-demo-${index + 1}`, customerId, packageId: pkg.code, status,
        currentPeriodStart: status === 'pending' ? null : timestampOn(currentPeriodStart, 0),
        currentPeriodEnd: status === 'pending' ? null : timestampOn(currentPeriodEnd, 0),
        requestedAt: status === 'pending' ? seededAt : null,
        createdAt: seededAt, updatedAt: seededAt,
      });
    }
  });

  const adminDemoCustomerSeed = [
    ['Nile Dental Clinic', 'Nadia Ibrahim', 'nile.dental@example.com', 'Giza', 'standard', 'active'],
    ['Delta Pathology Lab', 'Hany Youssef', 'delta.pathology@example.com', 'Cairo', 'premium', 'active'],
    ['Garden City Medical Center', 'Mona Fawzy', 'garden.medical@example.com', 'Cairo', 'basic', 'pending'],
    ['Al-Salam Polyclinic', 'Youssef Adel', 'salam.clinic@example.com', 'Giza', 'standard', 'active'],
    ['Cairo West Medical Centre', 'Dina Kamal', 'cairo.west@example.com', 'Cairo', 'premium', 'expired'],
    ['Green Valley Laboratory', 'Rana Mostafa', 'green.valley@example.com', 'Giza', 'basic', 'active'],
    ['El-Nour Health Center', 'Amr Said', 'elnour.health@example.com', 'Cairo', 'standard', 'cancelled'],
    ['Maadi Diagnostics', 'Salma Hassan', 'maadi.diagnostics@example.com', 'Cairo', 'premium', 'active'],
    ['Faisal Family Clinic', 'Ola Nabil', 'faisal.family@example.com', 'Giza', 'basic', 'active'],
    ['Dokki Specialist Centre', 'Tamer Riad', 'dokki.specialists@example.com', 'Cairo', 'standard', 'expired'],
    ['New Giza Medical Lab', 'Laila Emad', 'newgiza.lab@example.com', 'Giza', 'premium', 'active'],
    ['Helwan Care Clinic', 'Khaled Farid', 'helwan.care@example.com', 'Cairo', 'basic', 'pending'],
  ] as const;
  const adminDemoStatus = ['active', 'pending', 'expired', 'active', 'expired', 'active', 'cancelled', 'active', 'active', 'expired', 'active', 'pending'] as const;
  const adminDemoPlan = ['standard', 'premium', 'basic', 'standard', 'premium', 'basic', 'standard', 'premium', 'basic', 'standard', 'premium', 'basic'] as const;
  adminDemoCustomerSeed.forEach(([facilityName, contactName, email, city], index) => {
    const customerId = `customer-admin-demo-${index + 1}`;
    const userId = `user-admin-customer-demo-${index + 1}`;
    const customer: Customer = {
      id: customerId, userId, facilityName, contactName, email, phone: '0100 000 0000', city,
      address: `${12 + index} Health Services Street`, createdAt: seededAt, updatedAt: seededAt,
    };
    const user: User = { id: userId, name: contactName, email, phone: customer.phone, role: 'customer', customerId, createdAt: seededAt, updatedAt: seededAt };
    const pkg = packageContent.find(({ code }) => code === adminDemoPlan[index])!;
    const status = adminDemoStatus[index]!;
    customers.push(customer);
    users.push(user);
    credentials.set(email, { userId, password: demoPassword });
    customerPlanCodes.push(adminDemoPlan[index]!);
    const currentPeriodStart = status === 'active' ? monthStart(now) : monthStart(now, -1);
    const currentPeriodEnd = status === 'active' ? monthStart(now, 2) : monthStart(now);
    subscriptions.push({
      id: `subscription-admin-demo-${index + 1}`, customerId, packageId: pkg.code, status,
      currentPeriodStart: status === 'pending' ? null : timestampOn(currentPeriodStart, 0),
      currentPeriodEnd: status === 'pending' ? null : timestampOn(currentPeriodEnd, 0),
      requestedAt: status === 'pending' ? seededAt : null,
      createdAt: seededAt, updatedAt: seededAt,
    });
  });

  const additionalAdminCustomerSeeds: Array<{
    facilityName: string; contactName: string; city: string; packageCode: Package['code'];
    status: Subscription['status'] | null; renewalOffset?: number; expiredYesterday?: boolean; overLimit?: boolean;
  }> = [
    { facilityName: 'Alexandria Family Clinic', contactName: 'Dalia Hassan', city: 'Alexandria', packageCode: 'basic', status: 'active', renewalOffset: 0, overLimit: true },
    { facilityName: 'Mansoura Diagnostic Center', contactName: 'Tarek Emad', city: 'Mansoura', packageCode: 'standard', status: 'active', renewalOffset: 3 },
    { facilityName: 'Tanta Medical Laboratory', contactName: 'Rana Fawzy', city: 'Tanta', packageCode: 'premium', status: 'active', renewalOffset: 7 },
    { facilityName: 'Nasr City Care Center', contactName: 'Mina Adel', city: 'Cairo', packageCode: 'standard', status: 'active' },
    { facilityName: 'Faisal Diagnostic Clinic', contactName: 'Hala Mostafa', city: 'Giza', packageCode: 'basic', status: 'active' },
    { facilityName: 'Smouha Medical Office', contactName: 'Omar Nabil', city: 'Alexandria', packageCode: 'standard', status: 'active' },
    { facilityName: 'Mansoura Family Practice', contactName: 'Nour Samir', city: 'Mansoura', packageCode: 'basic', status: 'expired', expiredYesterday: true },
    { facilityName: 'Tanta Care Clinic', contactName: 'Yasmin Galal', city: 'Tanta', packageCode: 'premium', status: 'expired' },
    { facilityName: 'Dokki Medical Lab', contactName: 'Karim Saad', city: 'Giza', packageCode: 'standard', status: 'cancelled' },
    { facilityName: 'Heliopolis Health Center', contactName: 'Mariam Zaki', city: 'Cairo', packageCode: 'basic', status: null },
    { facilityName: 'Alexandria Pathology Center', contactName: 'Hany Wael', city: 'Alexandria', packageCode: 'premium', status: 'active' },
    { facilityName: 'Tanta Diagnostics', contactName: 'Salma Ashraf', city: 'Tanta', packageCode: 'standard', status: 'expired' },
    { facilityName: 'Giza Community Health', contactName: 'Amr Fathy', city: 'Giza', packageCode: 'basic', status: 'active' },
    { facilityName: 'Mansoura Surgical Clinic', contactName: 'Laila Mostafa', city: 'Mansoura', packageCode: 'premium', status: 'cancelled' },
    { facilityName: 'New Cairo Family Center', contactName: 'Bassem Omar', city: 'Cairo', packageCode: 'standard', status: null },
    { facilityName: 'Agouza Specialist Clinic', contactName: 'Farida Hossam', city: 'Giza', packageCode: 'basic', status: 'active' },
    { facilityName: 'Alexandria West Laboratory', contactName: 'Nader Said', city: 'Alexandria', packageCode: 'premium', status: 'expired' },
    { facilityName: 'Tanta Community Clinic', contactName: 'Maha Ibrahim', city: 'Tanta', packageCode: 'standard', status: 'active' },
    { facilityName: 'Mansoura Care Hospital', contactName: 'Youssef Rami', city: 'Mansoura', packageCode: 'basic', status: 'active' },
    { facilityName: 'Maadi Diagnostic Office', contactName: 'Heba Tamer', city: 'Cairo', packageCode: 'premium', status: null },
    { facilityName: 'Giza West Family Clinic', contactName: 'Maged Adel', city: 'Giza', packageCode: 'standard', status: 'expired' },
    { facilityName: 'Alexandria Harbor Clinic', contactName: 'Nahla Farid', city: 'Alexandria', packageCode: 'basic', status: 'active' },
    { facilityName: 'Tanta Health Services', contactName: 'Ramy Kamel', city: 'Tanta', packageCode: 'premium', status: 'cancelled' },
    { facilityName: 'Mansoura Diagnostic Lab', contactName: 'Aya Mahmoud', city: 'Mansoura', packageCode: 'standard', status: null },
  ];

  additionalAdminCustomerSeeds.forEach((seed, index) => {
    const serial = index + 1;
    const customerId = `customer-admin-extra-${String(serial).padStart(2, '0')}`;
    const userId = `user-admin-extra-${String(serial).padStart(2, '0')}`;
    const email = `admin.customer${serial}@example.com`;
    const phone = `+2012${String(300000000 + serial).padStart(9, '0')}`;
    const joinedAt = timestampOn(offsetCairoDate(adminToday, -(45 + serial * 4)), 9);
    const customer: Customer = {
      id: customerId, userId, facilityName: seed.facilityName, contactName: seed.contactName, email, phone,
      address: `${20 + serial} Health Services Street`, city: seed.city,
      lastSignInAt: serial % 3 === 0 ? timestampOn(offsetCairoDate(adminToday, -1), 9) : null,
      createdAt: joinedAt, updatedAt: joinedAt,
    };
    const user: User = {
      id: userId, name: seed.contactName, email, phone, role: 'customer', customerId,
      lastSignInAt: customer.lastSignInAt ?? null, createdAt: joinedAt, updatedAt: joinedAt,
    };
    const pkg = packageContent.find(({ code }) => code === seed.packageCode)!;
    customers.push(customer);
    users.push(user);
    credentials.set(email, { userId, password: demoPassword });
    customerPlanCodes.push(seed.packageCode);
    if (seed.status) {
      // Expired fixtures ending at last month's start need an earlier start date.
      const currentPeriodStart = seed.status === 'active'
        ? (seed.overLimit ? monthStart(now, -1) : monthStart(now))
        : seed.status === 'expired' && !seed.expiredYesterday ? monthStart(now, -2) : monthStart(now, -1);
      const endDate = seed.status === 'active'
        ? seed.renewalOffset === undefined ? monthStart(now, 2) : offsetCairoDate(adminToday, seed.renewalOffset)
        : seed.expiredYesterday ? offsetCairoDate(adminToday, -1) : seed.status === 'expired' ? monthStart(now, -1) : monthStart(now);
      subscriptions.push({
        id: `subscription-admin-extra-${String(serial).padStart(2, '0')}`, customerId, packageId: pkg.code, status: seed.status,
        currentPeriodStart: seed.status === 'pending' ? null : timestampOn(currentPeriodStart, 0),
        currentPeriodEnd: seed.status === 'pending' ? null : timestampOn(endDate, 0),
        requestedAt: seed.status === 'pending' ? joinedAt : null,
        cancelReason: null,
        createdAt: joinedAt, updatedAt: joinedAt,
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
    stock: index === 0 ? 5 : index === 1 ? 9 : index === 9 ? 0 : product.stock,
    images: [...product.images],
    ...(product.description ? { description: product.description } : {}),
    isActive: index !== 11,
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
  pickupSeeds.push(...makeAdminDemoPickupSeeds(adminToday, customerSeed.length));
  const overLimitCustomerIndex = customerSeed.length + adminDemoCustomerSeed.length;
  pickupSeeds.push(
    { customer: overLimitCustomerIndex, status: 'completed', date: offsetCairoDate(adminToday, -3), cairoDate: true, items: [{ wasteType: 'infectious', estimatedKg: 40, actualKg: 40 }] },
    { customer: overLimitCustomerIndex, status: 'completed', date: offsetCairoDate(adminToday, -2), cairoDate: true, items: [{ wasteType: 'sharps', estimatedKg: 40, actualKg: 40 }] },
    { customer: overLimitCustomerIndex, status: 'completed', date: offsetCairoDate(adminToday, -1), cairoDate: true, items: [{ wasteType: 'general', estimatedKg: 32, actualKg: 32 }] },
  );

  const pickupNumbers: Record<number, number> = {};
  const manifestNumbers: Record<number, number> = {};
  const pickups: Pickup[] = [];
  const manifests: Manifest[] = [];

  pickupSeeds.forEach((seed, index) => {
    const id = `pickup-demo-${String(index + 1).padStart(2, '0')}`;
    const customer = customers[seed.customer]!;
    const subscription = subscriptions.find(({ customerId }) => customerId === customer.id);
    const pkg = subscription ? packages.find(({ id: packageId }) => packageId === subscription.packageId) : undefined;
    const seedToday = seed.cairoDate ? adminToday : todayString;
    const createdAt = seed.date < seedToday ? timestampOn(seed.date, 8) : seededAt;
    const pickupYear = new Date(createdAt).getUTCFullYear();
    const numberCounter = (pickupNumbers[pickupYear] ?? 0) + 1;
    pickupNumbers[pickupYear] = numberCounter;
    const items = seed.items.map((item, itemIndex) => ({ id: `${id}-item-${itemIndex + 1}`, ...item }));
    const statuses = transitionsFor(seed);
    const statusHistory = historyFor(id, statuses, seed.date, seed.date < seedToday, customer.contactName);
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
        ...(index === 0 ? { collectedBy: 'Collection Clerk' } : {}),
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
      { id: 'order-demo-1-history-1', orderId: 'order-demo-1', from: null, to: 'placed', actor: { id: activeCustomer.userId, role: 'customer' }, actorName: activeCustomer.contactName, note: null, timestamp: seededAt },
      { id: 'order-demo-1-history-2', orderId: 'order-demo-1', from: 'placed', to: 'confirmed', actor: { id: admin.id, role: 'admin' }, actorName: admin.name, note: null, timestamp: seededAt },
      { id: 'order-demo-1-history-3', orderId: 'order-demo-1', from: 'confirmed', to: 'delivered', actor: { id: admin.id, role: 'admin' }, actorName: admin.name, note: null, timestamp: seededAt },
    ], createdAt: seededAt, updatedAt: seededAt,
  };
  const secondOrder: Order = {
    id: 'order-demo-2', number: `ORD-${year}-0002`, code: `OR-${year}-000002`, customerId: secondaryCustomer.id,
    items: [{ id: 'order-demo-2-item-1', productId: products[1]!.id, sku: products[1]!.sku, name: products[1]!.name, unitPricePiasters: products[1]!.pricePiasters, quantity: 1 }],
    totalPiasters: products[1]!.pricePiasters, status: 'confirmed', shippingAddress: secondaryCustomer.address!, city: secondaryCustomer.city!,
    statusHistory: [
      { id: 'order-demo-2-history-1', orderId: 'order-demo-2', from: null, to: 'placed', actor: { id: secondaryCustomer.userId, role: 'customer' }, actorName: secondaryCustomer.contactName, note: null, timestamp: seededAt },
      { id: 'order-demo-2-history-2', orderId: 'order-demo-2', from: 'placed', to: 'confirmed', actor: { id: admin.id, role: 'admin' }, actorName: admin.name, note: null, timestamp: seededAt },
    ], createdAt: seededAt, updatedAt: seededAt,
  };
  const thirdOrder: Order = {
    id: 'order-demo-3', number: `ORD-${year}-0003`, code: `OR-${year}-000003`, customerId: activeCustomer.id,
    items: [{ id: 'order-demo-3-item-1', productId: products[2]!.id, sku: products[2]!.sku, name: products[2]!.name, unitPricePiasters: products[2]!.pricePiasters, quantity: 1 }],
    totalPiasters: products[2]!.pricePiasters, status: 'placed', shippingAddress: activeCustomer.address!, city: activeCustomer.city!,
    statusHistory: [{ id: 'order-demo-3-history-1', orderId: 'order-demo-3', from: null, to: 'placed', actor: { id: activeCustomer.userId, role: 'customer' }, actorName: activeCustomer.contactName, note: null, timestamp: seededAt }],
    createdAt: seededAt, updatedAt: seededAt,
  };
  const orders = [firstOrder, secondOrder, thirdOrder];
  const additionalOpenOrders = [6, 7, 8].map((customerIndex, index): Order => {
    const customer = customers[customerIndex]!;
    const product = products[index + 3]!;
    const orderId = `order-demo-${index + 4}`;
    const createdAt = timestampOn(offsetCairoDate(adminToday, index - 3), 10 + index);
    const sequence = index + 4;
    return {
      id: orderId, number: `ORD-${year}-${String(sequence).padStart(4, '0')}`, code: `OR-${year}-${String(sequence).padStart(6, '0')}`,
      customerId: customer.id,
      items: [{ id: `${orderId}-item-1`, productId: product.id, sku: product.sku, name: product.name, unitPricePiasters: product.pricePiasters, quantity: index + 1 }],
      totalPiasters: product.pricePiasters * (index + 1), status: 'placed', shippingAddress: customer.address!, city: customer.city!,
      statusHistory: [{ id: `${orderId}-history-1`, orderId, from: null, to: 'placed', actor: { id: customer.userId, role: 'customer' }, actorName: customer.contactName, note: null, timestamp: createdAt }],
      createdAt, updatedAt: createdAt,
    };
  });
  orders.push(...additionalOpenOrders);
  // Additional admin fixtures leave the core demo accounts and their existing orders intact.
  const shopStatuses = ['placed', 'placed', 'confirmed', 'confirmed', 'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'cancelled', 'cancelled'] as const;
  shopStatuses.forEach((status, index) => {
    const customer = customers[10 + index]!;
    const sequence = orders.length + 1;
    const id = `order-demo-${sequence}`;
    // Include an old placed order so All time remains a meaningful default.
    const day = addCalendarDays(adminToday, -(index === 0 ? 40 : index + 2));
    const createdAt = timestampOn(day, 9);
    const items = [products[(index + 2) % products.length]!, products[(index + 4) % products.length]!, products[(index + 6) % products.length]!].map((product, itemIndex) => ({
      id: `${id}-item-${itemIndex + 1}`, productId: product.id, sku: product.sku, name: product.name, unitPricePiasters: product.pricePiasters, quantity: itemIndex + 1,
    }));
    const history: Order['statusHistory'] = [{ id: `${id}-placed`, orderId: id, from: null, to: 'placed', actor: { id: customer.userId, role: 'customer' }, actorName: customer.contactName, note: null, timestamp: createdAt }];
    if (status !== 'placed') history.push({ id: `${id}-confirmed`, orderId: id, from: 'placed', to: 'confirmed', actor: { id: admin.id, role: 'admin' }, actorName: admin.name, note: null, timestamp: timestampOn(day, 10) });
    if (status === 'delivered' || status === 'cancelled') history.push({ id: `${id}-${status}`, orderId: id, from: 'confirmed', to: status, actor: { id: admin.id, role: 'admin' }, actorName: admin.name, note: status === 'cancelled' ? 'Cancelled at the facility’s request.' : null, timestamp: timestampOn(addCalendarDays(day, 1), 12) });
    orders.push({ id, number: `ORD-${year}-${String(sequence).padStart(4, '0')}`, code: `OR-${year}-${String(sequence).padStart(6, '0')}`, customerId: customer.id, items,
      totalPiasters: items.reduce((total, item) => total + item.unitPricePiasters * item.quantity, 0), status,
      shippingAddress: index === 0 ? null : customer.address, city: index === 0 ? null : customer.city,
      ...(index === 0 ? { notes: 'Please leave the supplies with reception.' } : {}), statusHistory: history, createdAt, updatedAt: history.at(-1)!.timestamp,
    });
  });
  const inquiries: Inquiry[] = [
    { id: 'inquiry-demo-1', name: 'Nadia Ibrahim', facility: 'Nasr City Clinic', email: 'nadia@placeholder.test', subject: 'Pickup service information', type: 'contact', message: 'Please send information about weekly pickup service.', status: 'new', handledBy: null, createdAt: seededAt, updatedAt: seededAt },
    { id: 'inquiry-demo-2', name: 'Hossam Youssef', facility: 'Giza Medical Lab', email: 'hossam@placeholder.test', subject: 'Product catalog', type: 'contact', message: 'We would like a product catalog for our laboratory.', status: 'handled', handledBy: admin.id, handledAt: seededAt, handledByName: admin.name, createdAt: seededAt, updatedAt: seededAt },
    { id: 'inquiry-demo-3', name: customers[0]!.contactName, facility: customers[0]!.facilityName, email: customers[0]!.email.toUpperCase(), subject: 'Plan change request', type: 'plan_change', message: 'Please review a request to change the current plan.', status: 'new', handledBy: null, createdAt: timestampOn(adminToday, 10), updatedAt: timestampOn(adminToday, 10) },
    { id: 'inquiry-demo-4', name: customers[1]!.contactName, facility: customers[1]!.facilityName, email: customers[1]!.email, subject: 'Renewal request', type: 'renewal', message: 'Please review a renewal request for the current plan.', status: 'handled', handledBy: admin.id, handledAt: seededAt, handledByName: admin.name, createdAt: timestampOn(offsetCairoDate(adminToday, -2), 10), updatedAt: seededAt },
    { id: 'inquiry-demo-5', name: customers[6]!.contactName, facility: customers[6]!.facilityName, email: customers[6]!.email, subject: 'Plan details', type: 'contact', message: 'Please share the available plan details for our facility.', status: 'new', handledBy: null, createdAt: timestampOn(adminToday, 8), updatedAt: timestampOn(adminToday, 8) },
    { id: 'inquiry-demo-6', name: customers[7]!.contactName, facility: customers[7]!.facilityName, email: customers[7]!.email, subject: 'Service information', type: 'contact', message: 'Please share information about the service for our facility.', status: 'new', handledBy: null, createdAt: timestampOn(adminToday, 7), updatedAt: timestampOn(adminToday, 7) },
  ];

  const customerNotes: CustomerNote[] = [
    { id: 'customer-note-demo-1', customerId: customers[0]!.id, text: 'Prefers updates by email before pickup dates are confirmed.', authorId: admin.id, authorName: admin.name, createdAt: timestampOn(adminToday, 9) },
    { id: 'customer-note-demo-2', customerId: customers[overLimitCustomerIndex]!.id, text: 'Confirm the facility collection address before the next request.', authorId: admin.id, authorName: admin.name, createdAt: timestampOn(adminToday, 10) },
  ];

  const pickupNotes: PickupNote[] = [
    { id: 'pickup-note-demo-1', pickupId: 'pickup-demo-19', text: 'Call the reception desk on arrival.', authorId: admin.id, authorName: admin.name, createdAt: timestampOn(adminToday, 9) },
    { id: 'pickup-note-demo-2', pickupId: 'pickup-demo-28', text: 'Facility requested a quieter loading area.', authorId: admin.id, authorName: admin.name, createdAt: timestampOn(adminToday, 10) },
  ];

  return {
    users, credentials, customers, customerNotes, customerNotifications: [], inquiryNotes: [], settings: { ...DEFAULT_ADMIN_SETTINGS }, packages, subscriptions, pickups, pickupNotes, manifests, products, orders, inquiries,
    subscriptionEvents: [
      { id: 'subscription-event-demo-1', subscriptionId: subscriptions[0]!.id, customerId: subscriptions[0]!.customerId, type: 'activated', packageId: subscriptions[0]!.packageId, actorId: additionalAdmins[0]!.id, actorName: additionalAdmins[0]!.name, createdAt: timestampOn(offsetCairoDate(adminToday, -1), 11) },
      { id: 'subscription-event-demo-2', subscriptionId: subscriptions[3]!.id, customerId: subscriptions[3]!.customerId, type: 'extended', packageId: subscriptions[3]!.packageId, actorId: additionalAdmins[1]!.id, actorName: additionalAdmins[1]!.name, createdAt: timestampOn(offsetCairoDate(adminToday, -2), 12) },
    ],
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
