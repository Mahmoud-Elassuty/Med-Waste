import {
  adminCancelPickupInputSchema,
  adminSubscriptionActivateInputSchema,
  adminSubscriptionCancelInputSchema,
  adminSubscriptionChangePackageInputSchema,
  adminSubscriptionExpireInputSchema,
  adminSubscriptionExtendInputSchema,
  adminMissPickupInputSchema,
  adminOverviewSchema,
  adminOrderStatusInputSchema,
  adminPackagePatchInputSchema,
  adminSettingsInputSchema,
  adminSettingsSchema,
  customerSettingsSchema,
  adminAccountPatchInputSchema,
  createInquiryNoteInputSchema,
  inquiryNoteArraySchema,
  inquiryNoteSchema,
  adminProductInputSchema,
  adminProductPatchInputSchema,
  adminOrderActionInputSchema,
  deleteProductResponseSchema,
  type AdminProductInput,
  type AdminPackagePatchInput,
  type AdminSettings,
  type AdminSettingsInput,
  type CreateInquiryNoteInput,
  type AdminProductPatchInput,
  type AdminOrderActionInput,
  type OrderAction,
  adminReschedulePickupInputSchema,
  adminSchedulePickupInputSchema,
  apiErrorSchema,
  chooseSubscriptionInputSchema,
  changePasswordResponseSchema,
  changePasswordSchema,
  collectPickupInputSchema,
  createAdminPickupInputSchema,
  createCustomerNoteInputSchema,
  createCustomerNotificationInputSchema,
  customerNotificationArraySchema,
  customerNotificationFeedSchema,
  customerNotificationSchema,
  createPickupNoteInputSchema,
  createInquiryInputSchema,
  createGuestOrderInputSchema,
  createOrderInputSchema,
  customerArraySchema,
  customerNoteArraySchema,
  customerNoteSchema,
  customerSchema,
  inquiryArraySchema,
  inquirySchema,
  inquiryStatusInputSchema,
  loginInputSchema,
  manifestArraySchema,
  orderArraySchema,
  orderSchema,
  packageArraySchema,
  packageDTOArraySchema,
  packageSchema,
  patchProfileInputSchema,
  pickupActionInputSchema,
  pickupArraySchema,
  pickupNoteArraySchema,
  pickupNoteSchema,
  pickupSchema,
  productArraySchema,
  productPublicDTOArraySchema,
  productSchema,
  piastersToEgp,
  publicManifestSchema,
  registerInputSchema,
  requestPickupInputSchema,
  sessionSchema,
  subscriptionSchema,
  subscriptionArraySchema,
  logoutResponseSchema,
  userSchema,
  wasteTypeDTOArraySchema,
  type AdminOverview,
  type AdminCancelPickupInput,
  type AdminMissPickupInput,
  type AdminReschedulePickupInput,
  type AdminSchedulePickupInput,
  type ChooseSubscriptionInput,
  type ChangePasswordInput,
  type CollectPickupInput,
  type CreateAdminPickupInput,
  type CreateInquiryInput,
  type CreateOrderInput,
  type CreateGuestOrderInput,
  type Customer,
  type AdminSubscriptionActivateInput,
  type AdminSubscriptionCancelInput,
  type AdminSubscriptionChangePackageInput,
  type AdminSubscriptionExtendInput,
  type CreateCustomerNoteInput,
  type CustomerNote,
  type CustomerNotification,
  type CreateCustomerNotificationInput,
  type Inquiry,
  type InquiryNote,
  type LoginInput,
  type Manifest,
  type Order,
  type OrderStatus,
  type Package,
  type PackageDTO,
  type PatchProfileInput,
  type Pickup,
  type PickupNote,
  type Product,
  type ProductPublicDTO,
  type PublicManifest,
  type RegisterInput,
  type RequestPickupInput,
  type Session,
  type Subscription,
  type User,
  type WasteTypeDTO,
} from '@medwaste/shared';

const configuredOrigin = (import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_ORIGIN)?.replace(/\/$/, '');
const testOrigin = import.meta.env.MODE === 'test' && typeof window !== 'undefined' ? window.location.origin : '';
const API_BASE = `${configuredOrigin ?? testOrigin}/api`;
let memoryToken: string | null = null;
export const AUTH_EXPIRED_EVENT = 'medwaste:auth-expired';

// Remove tokens left by the earlier browser-only mock; they are never reused.
try { if (typeof localStorage !== 'undefined') localStorage.removeItem('medwaste.mock.token'); } catch { /* Storage can be disabled. */ }

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

let refreshPromise: Promise<Session> | null = null;
export function refreshSession(): Promise<Session> {
  refreshPromise ??= api<unknown>('/auth/refresh', { method: 'POST' }).then((value) => saveSession(sessionSchema.parse(value))).finally(() => { refreshPromise = null; });
  return refreshPromise;
}

function unwrapData(body: unknown): unknown {
  if (body && typeof body === 'object' && 'data' in body) return body.data;
  return body;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, { ...init, headers, credentials: 'include' });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const authPath = path.startsWith('/auth/');
    if (response.status === 401 && token && retry && !authPath) {
      try { await refreshSession(); return api<T>(path, init, false); } catch { /* Session has expired. */ }
    }
    if (response.status === 401 && token && !authPath && typeof window !== 'undefined') {
      setAuthToken(null);
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    const parsed = apiErrorSchema.safeParse(body);
    const legacy = body && typeof body === 'object' && 'error' in body ? (body as { error?: { code?: string; message?: string; fields?: unknown } }).error : undefined;
    throw new ApiError(
      response.status,
      parsed.success ? parsed.data.code : legacy?.code ?? 'VALIDATION_ERROR',
      parsed.success ? parsed.data.message : legacy?.message ?? response.statusText ?? 'Request failed.',
      parsed.success ? parsed.data.details : legacy?.fields,
    );
  }
  return unwrapData(body) as T;
}

async function getValidated<T>(path: string, schema: { parse(value: unknown): T }): Promise<T> {
  return schema.parse(await api<unknown>(path));
}

async function sendValidated<T>(path: string, method: 'POST' | 'PATCH' | 'PUT', input: unknown, inputSchema: { parse(value: unknown): unknown }, responseSchema: { parse(value: unknown): T }): Promise<T> {
  const body = inputSchema.parse(input);
  return responseSchema.parse(await api<unknown>(path, { method, body: JSON.stringify(body) }));
}

export function saveSession(session: Session): Session {
  const parsed = sessionSchema.parse(session);
  setAuthToken(parsed.token);
  return parsed;
}

export async function register(input: RegisterInput): Promise<Session> {
  return saveSession(await sendValidated('/auth/register', 'POST', input, registerInputSchema, sessionSchema));
}
export async function login(input: LoginInput): Promise<Session> {
  return saveSession(await sendValidated('/auth/login', 'POST', input, loginInputSchema, sessionSchema));
}
export function googleSignInUrl(next: string): string {
  return `${API_BASE}/auth/google/start?${new URLSearchParams({ next }).toString()}`;
}
export async function getGooglePendingProfile(): Promise<{ email: string; contactName: string }> {
  return api<{ email: string; contactName: string }>('/auth/google/pending');
}
export async function completeGoogleProfile(input: { facilityName: string; contactName: string; phone: string }): Promise<Session> {
  return saveSession(await api<unknown>('/auth/google/complete', { method: 'POST', body: JSON.stringify(input) }) as Session);
}
export async function logout(): Promise<void> {
  try {
    logoutResponseSchema.parse(await api<unknown>('/auth/logout', { method: 'POST' }));
  } finally {
    setAuthToken(null);
  }
}
export async function getCurrentUser(): Promise<User> {
  if (!getAuthToken()) await refreshSession();
  return getValidated('/auth/me', userSchema);
}
export async function changePassword(input: ChangePasswordInput): Promise<{ changed: true }> {
  return sendValidated('/auth/change-password', 'POST', input, changePasswordSchema, changePasswordResponseSchema);
}
export async function getProfile(): Promise<Customer> { return getValidated('/me/profile', customerSchema); }
export async function patchProfile(input: PatchProfileInput): Promise<Customer> { return sendValidated('/me/profile', 'PATCH', input, patchProfileInputSchema, customerSchema); }
export async function getCurrentSubscription(): Promise<Subscription | null> { return getValidated('/me/subscription', subscriptionSchema.nullable()); }
export async function chooseSubscription(input: ChooseSubscriptionInput): Promise<Subscription> { return sendValidated('/me/subscription', 'POST', input, chooseSubscriptionInputSchema, subscriptionSchema); }
export async function getCustomerPickups(): Promise<Pickup[]> { return getValidated('/me/pickups', pickupArraySchema); }
export async function getPickup(id: string): Promise<Pickup> { return getValidated(`/me/pickups/${encodeURIComponent(id)}`, pickupSchema); }
export async function requestPickup(input: RequestPickupInput): Promise<Pickup> { return sendValidated('/me/pickups', 'POST', input, requestPickupInputSchema, pickupSchema); }
export async function cancelPickup(id: string, note?: string): Promise<Pickup> { return sendValidated(`/me/pickups/${encodeURIComponent(id)}/cancel`, 'POST', note ? { note } : {}, pickupActionInputSchema, pickupSchema); }
export async function getCustomerManifests(): Promise<Manifest[]> { return getValidated('/me/manifests', manifestArraySchema); }
export async function downloadManifestPdf(number: string, role: 'customer' | 'admin'): Promise<void> {
  const scope = role === 'admin' ? 'admin' : 'me';
  const url = `${API_BASE}/${scope}/manifests/${encodeURIComponent(number)}/pdf`;
  let token = getAuthToken();
  if (!token) { await refreshSession(); token = getAuthToken(); }
  let response = await fetch(url, { credentials: 'include', headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) {
    await refreshSession();
    response = await fetch(url, { credentials: 'include', headers: { Authorization: `Bearer ${getAuthToken()}` } });
  }
  if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) throw new Error('Unable to download the manifest PDF.');
  const objectUrl = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `${number}.pdf`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
export function manifestQrUrl(code: string): string { return `${API_BASE}/manifests/verify/${encodeURIComponent(code)}/qr`; }
export async function getCustomerOrders(): Promise<Order[]> { return getValidated('/me/orders', orderArraySchema); }
export async function createOrder(input: CreateOrderInput): Promise<Order> { return sendValidated('/me/orders', 'POST', input, createOrderInputSchema, orderSchema); }
export async function createGuestOrder(input: CreateGuestOrderInput): Promise<Order> { return sendValidated('/guest/orders', 'POST', input, createGuestOrderInputSchema, orderSchema); }
export async function createInquiry(input: CreateInquiryInput): Promise<Inquiry> { return sendValidated('/inquiries', 'POST', input, createInquiryInputSchema, inquirySchema); }
export async function verifyManifest(code: string): Promise<PublicManifest> { return getValidated(`/manifests/verify/${encodeURIComponent(code)}`, publicManifestSchema); }

export async function getAdminOverview(scenario: 'busy' | 'quiet' = 'busy'): Promise<AdminOverview> {
  const query = import.meta.env.VITE_USE_MOCK === 'true' && scenario === 'quiet' ? '?scenario=quiet' : '';
  return getValidated(`/admin/overview${query}`, adminOverviewSchema);
}
export async function getAdminCustomers(): Promise<Customer[]> { return getValidated('/admin/customers', customerArraySchema); }
export async function getAdminCustomerSubscriptions(): Promise<Subscription[]> { return getValidated('/admin/customer-subscriptions', subscriptionArraySchema); }
export async function getAdminCustomer(id: string): Promise<Customer> { return getValidated(`/admin/customers/${encodeURIComponent(id)}`, customerSchema); }
export async function getAdminCustomerSubscription(id: string): Promise<Subscription | null> { return getValidated(`/admin/customers/${encodeURIComponent(id)}/subscription`, subscriptionSchema.nullable()); }
export async function updateAdminCustomer(id: string, input: PatchProfileInput): Promise<Customer> { return sendValidated(`/admin/customers/${encodeURIComponent(id)}`, 'PATCH', input, patchProfileInputSchema, customerSchema); }
export async function activateSubscription(customerId: string, input: AdminSubscriptionActivateInput): Promise<Subscription> { return sendValidated(`/admin/customers/${encodeURIComponent(customerId)}/subscription/activate`, 'POST', input, adminSubscriptionActivateInputSchema, subscriptionSchema); }
export async function expireSubscription(customerId: string): Promise<Subscription> {
  return sendValidated(`/admin/customers/${encodeURIComponent(customerId)}/subscription/expire`, 'POST', {}, adminSubscriptionExpireInputSchema, subscriptionSchema);
}
export async function extendSubscription(customerId: string, input: AdminSubscriptionExtendInput): Promise<Subscription> { return sendValidated(`/admin/customers/${encodeURIComponent(customerId)}/subscription/extend`, 'POST', input, adminSubscriptionExtendInputSchema, subscriptionSchema); }
export async function changeAdminSubscriptionPackage(customerId: string, input: AdminSubscriptionChangePackageInput): Promise<Subscription> { return sendValidated(`/admin/customers/${encodeURIComponent(customerId)}/subscription/change-package`, 'POST', input, adminSubscriptionChangePackageInputSchema, subscriptionSchema); }
export async function cancelAdminSubscription(customerId: string, input: AdminSubscriptionCancelInput): Promise<Subscription> { return sendValidated(`/admin/customers/${encodeURIComponent(customerId)}/subscription/cancel`, 'POST', input, adminSubscriptionCancelInputSchema, subscriptionSchema); }
export async function getAdminCustomerNotes(id: string): Promise<CustomerNote[]> { return getValidated(`/admin/customers/${encodeURIComponent(id)}/notes`, customerNoteArraySchema); }
export async function createAdminCustomerNote(id: string, input: CreateCustomerNoteInput): Promise<CustomerNote> { return sendValidated(`/admin/customers/${encodeURIComponent(id)}/notes`, 'POST', input, createCustomerNoteInputSchema, customerNoteSchema); }
export async function getAdminCustomerNotifications(id: string): Promise<CustomerNotification[]> { return getValidated(`/admin/customers/${encodeURIComponent(id)}/notifications`, customerNotificationArraySchema); }
export async function createAdminCustomerNotification(id: string, input: CreateCustomerNotificationInput): Promise<CustomerNotification> { return sendValidated(`/admin/customers/${encodeURIComponent(id)}/notifications`, 'POST', input, createCustomerNotificationInputSchema, customerNotificationSchema); }
export async function getCustomerNotifications(): Promise<{ items: CustomerNotification[]; unreadCount: number }> { return getValidated('/me/notifications', customerNotificationFeedSchema); }
export async function markCustomerNotificationRead(id: string): Promise<CustomerNotification> { return sendValidated(`/me/notifications/${encodeURIComponent(id)}/read`, 'PATCH', {}, { parse: (value: unknown) => value }, customerNotificationSchema); }
export async function getAdminPickups(): Promise<Pickup[]> { return getValidated('/admin/pickups', pickupArraySchema); }
export async function getAdminPickup(id: string): Promise<Pickup> { return getValidated(`/admin/pickups/${encodeURIComponent(id)}`, pickupSchema); }
export async function getAdminPickupNotes(id: string): Promise<PickupNote[]> { return getValidated(`/admin/pickups/${encodeURIComponent(id)}/notes`, pickupNoteArraySchema); }
export async function createAdminPickupNote(id: string, input: { text: string }): Promise<PickupNote> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/notes`, 'POST', input, createPickupNoteInputSchema, pickupNoteSchema); }
export async function createAdminPickup(input: CreateAdminPickupInput): Promise<Pickup> { return sendValidated('/admin/pickups', 'POST', input, createAdminPickupInputSchema, pickupSchema); }
export async function schedulePickup(id: string, input: AdminSchedulePickupInput): Promise<Pickup> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/schedule`, 'POST', input, adminSchedulePickupInputSchema, pickupSchema); }
export async function collectPickup(id: string, input: CollectPickupInput): Promise<Pickup> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/collect`, 'POST', input, collectPickupInputSchema, pickupSchema); }
export async function completePickup(id: string, note?: string): Promise<Pickup> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/complete`, 'POST', note ? { note } : {}, pickupActionInputSchema, pickupSchema); }
export async function missPickup(id: string, input: AdminMissPickupInput): Promise<Pickup> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/miss`, 'POST', input, adminMissPickupInputSchema, pickupSchema); }
export async function reschedulePickup(id: string, input: AdminReschedulePickupInput): Promise<Pickup> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/reschedule`, 'POST', input, adminReschedulePickupInputSchema, pickupSchema); }
export async function adminCancelPickup(id: string, input: AdminCancelPickupInput): Promise<Pickup> { return sendValidated(`/admin/pickups/${encodeURIComponent(id)}/cancel`, 'POST', input, adminCancelPickupInputSchema, pickupSchema); }
export async function getAdminManifests(): Promise<Manifest[]> { return getValidated('/admin/manifests', manifestArraySchema); }
export async function getAdminOrders(): Promise<Order[]> { return getValidated('/admin/orders', orderArraySchema); }
export async function updateAdminOrder(id: string, input: { status: OrderStatus; note?: string }): Promise<Order> { return sendValidated(`/admin/orders/${encodeURIComponent(id)}`, 'PATCH', input, adminOrderStatusInputSchema, orderSchema); }
export async function getAdminProducts(): Promise<Product[]> { return getValidated('/admin/products', productArraySchema); }
export async function createAdminProduct(input: AdminProductInput): Promise<Product> { return sendValidated('/admin/products', 'POST', input, adminProductInputSchema, productSchema); }
export async function updateAdminProduct(id: string, input: AdminProductPatchInput): Promise<Product> { return sendValidated(`/admin/products/${encodeURIComponent(id)}`, 'PATCH', input, adminProductPatchInputSchema, productSchema); }
export async function deleteAdminProduct(id: string): Promise<{ deleted: true }> { return deleteProductResponseSchema.parse(await api<unknown>(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' })); }
export async function getAdminOrder(id: string): Promise<Order> { return getValidated(`/admin/orders/${encodeURIComponent(id)}`, orderSchema); }
export async function actOnAdminOrder(id: string, action: OrderAction, input: AdminOrderActionInput): Promise<Order> { return sendValidated(`/admin/orders/${encodeURIComponent(id)}/${action}`, 'POST', input, adminOrderActionInputSchema, orderSchema); }
export async function updateAdminPackage(id: string, input: AdminPackagePatchInput): Promise<Package> { return sendValidated(`/admin/packages/${encodeURIComponent(id)}`, 'PATCH', input, adminPackagePatchInputSchema, packageSchema); }
export async function getAdminPackages(): Promise<Package[]> { return getValidated('/admin/packages', packageArraySchema); }
export async function getAdminSettings(): Promise<AdminSettings> { return getValidated('/admin/settings', adminSettingsSchema); }
export async function updateAdminSettings(input: AdminSettingsInput): Promise<AdminSettings> { return sendValidated('/admin/settings', 'PUT', input, adminSettingsInputSchema, adminSettingsSchema); }
export async function updateAdminAccount(input: { name: string }): Promise<User> { return sendValidated('/admin/account', 'PATCH', input, adminAccountPatchInputSchema, userSchema); }
export async function getCustomerSettings(): Promise<{ renewalWindowDays: number }> { return getValidated('/me/settings', customerSettingsSchema); }
export async function getAdminInquiries(): Promise<Inquiry[]> { return getValidated('/admin/inquiries', inquiryArraySchema); }
export async function updateInquiryStatus(id: string, input: { status: 'new' | 'handled' }): Promise<Inquiry> { return sendValidated(`/admin/inquiries/${encodeURIComponent(id)}`, 'PATCH', input, inquiryStatusInputSchema, inquirySchema); }
export async function getAdminInquiryNotes(id: string): Promise<InquiryNote[]> { return getValidated(`/admin/inquiries/${encodeURIComponent(id)}/notes`, inquiryNoteArraySchema); }
export async function createAdminInquiryNote(id: string, input: CreateInquiryNoteInput): Promise<InquiryNote> { return sendValidated(`/admin/inquiries/${encodeURIComponent(id)}/notes`, 'POST', input, createInquiryNoteInputSchema, inquiryNoteSchema); }

export async function getPackages(): Promise<PackageDTO[]> {
  const payload = await api<unknown>('/packages');
  const contract = packageArraySchema.safeParse(unwrapData(payload));
  if (!contract.success) return packageDTOArraySchema.parse(unwrapData(payload));
  return packageDTOArraySchema.parse(contract.data.map((pkg) => ({
    code: pkg.code,
    name: pkg.name,
    pickupsPerWeek: pkg.pickupsPerWeek,
    includedKgPerMonth: pkg.includedKgPerMonth,
    priceMonthly: piastersToEgp(pkg.priceMonthlyPiasters),
    overagePricePerKg: piastersToEgp(pkg.overagePricePerKgPiasters),
    extraPickupPrice: piastersToEgp(pkg.extraPickupPricePiasters),
    ...(pkg.description ? { description: pkg.description } : {}),
    features: pkg.features,
    isPopular: pkg.isPopular,
    sortOrder: pkg.sortOrder,
    ...(pkg.audience ? { audience: pkg.audience } : {}),
    pickupWeekdays: pkg.pickupWeekdays,
  })));
}

export interface GetProductsOptions { featured?: boolean; limit?: number }
export async function getProducts(options: GetProductsOptions = {}): Promise<ProductPublicDTO[]> {
  const params = new URLSearchParams();
  if (options.featured !== undefined) params.set('featured', String(options.featured));
  if (options.limit !== undefined) params.set('limit', String(options.limit));
  const queryString = params.toString();
  const payload = await api<unknown>(`/products${queryString ? `?${queryString}` : ''}`);
  const contract = productArraySchema.safeParse(unwrapData(payload));
  if (!contract.success) return productPublicDTOArraySchema.parse(unwrapData(payload));
  return productPublicDTOArraySchema.parse(contract.data.map((product) => ({
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    category: product.category,
    wasteTypes: product.wasteTypes,
    price: piastersToEgp(product.pricePiasters),
    stock: product.stock,
    images: product.images,
    ...(product.description ? { description: product.description } : {}),
  })));
}

export async function getWasteTypes(): Promise<WasteTypeDTO[]> {
  return wasteTypeDTOArraySchema.parse(unwrapData(await api<unknown>('/waste-types')));
}
