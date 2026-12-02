import { z } from 'zod';
import {
  API_ERROR_CODES,
  ORDER_STATUSES,
  PACKAGE_CODES,
  PICKUP_ACTIONS,
  PICKUP_STATUSES,
  PRODUCT_CATEGORIES,
  ROLES,
  INQUIRY_TYPES,
  SUBSCRIPTION_STATUSES,
  SUBSCRIPTION_EVENT_TYPES,
  WASTE_TYPES,
} from '../constants/index.js';

export const idSchema = z.string().min(1);
export const isoDateTimeSchema = z.string().datetime({ offset: true });
export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}, 'Expected a real YYYY-MM-DD calendar date');
/** Integer piasters. 100 piasters equal 1 EGP. */
export const moneyPiastersSchema = z.number().int().safe().nonnegative();
export const roleSchema = z.enum(ROLES);
export const pickupStatusSchema = z.enum(PICKUP_STATUSES);
export const pickupActionSchema = z.enum(PICKUP_ACTIONS);
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const wasteTypeSchema = z.enum(WASTE_TYPES);

const emailSchema = z.string().trim().email().transform((value) => value.toLowerCase());
const phoneSchema = z.string().trim().min(5).max(32);
const kgSchema = z.number().finite().positive().max(1_000_000);
const estimatedKgSchema = z.number().finite().nonnegative().max(1_000_000);

export const userSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  email: z.string().email(),
  phone: phoneSchema,
  role: roleSchema,
  customerId: idSchema.nullable(),
  lastSignInAt: isoDateTimeSchema.nullable().optional(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict();
export type User = z.infer<typeof userSchema>;

export const sessionSchema = z.object({ token: idSchema, user: userSchema }).strict();
export type Session = z.infer<typeof sessionSchema>;

export const customerSchema = z.object({
  id: idSchema,
  userId: idSchema,
  facilityName: z.string().trim().min(1),
  contactName: z.string().trim().min(1),
  email: z.string().email(),
  phone: phoneSchema,
  address: z.string().trim().nullable(),
  city: z.string().trim().nullable(),
  lastSignInAt: isoDateTimeSchema.nullable().optional(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict();
export type Customer = z.infer<typeof customerSchema>;
export const customerArraySchema = z.array(customerSchema);

export const packageSchema = z.object({
  id: idSchema,
  code: z.enum(PACKAGE_CODES),
  name: z.string().min(1),
  pickupsPerWeek: z.number().int().positive(),
  includedKgPerMonth: z.number().finite().nonnegative(),
  priceMonthlyPiasters: moneyPiastersSchema,
  overagePricePerKgPiasters: moneyPiastersSchema,
  extraPickupPricePiasters: moneyPiastersSchema,
  description: z.string().optional(),
  features: z.array(z.string()),
  isPopular: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  audience: z.string().optional(),
  pickupWeekdays: z.array(z.number().int().min(0).max(6)).min(1),
}).strict();
export type Package = z.infer<typeof packageSchema>;
export const packageArraySchema = z.array(packageSchema);

export const subscriptionSchema = z.object({
  id: idSchema,
  customerId: idSchema,
  packageId: idSchema,
  status: subscriptionStatusSchema,
  currentPeriodStart: isoDateTimeSchema.nullable(),
  currentPeriodEnd: isoDateTimeSchema.nullable(),
  requestedAt: isoDateTimeSchema.nullable().optional(),
  cancelReason: z.string().trim().max(500).nullable().optional(),
  /** Customer API includes this only when the current plan is hidden from plan pickers. */
  currentPackage: packageSchema.optional(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict();
export type Subscription = z.infer<typeof subscriptionSchema>;
export const subscriptionArraySchema = z.array(subscriptionSchema);

/** Admin-only audit entry for a subscription lifecycle operation. */
export const subscriptionEventSchema = z.object({
  id: idSchema,
  subscriptionId: idSchema,
  customerId: idSchema,
  type: z.enum(SUBSCRIPTION_EVENT_TYPES),
  packageId: idSchema,
  actorId: idSchema,
  actorName: z.string().trim().min(1),
  createdAt: isoDateTimeSchema,
}).strict();
export type SubscriptionEvent = z.infer<typeof subscriptionEventSchema>;
export const subscriptionEventArraySchema = z.array(subscriptionEventSchema);

export const pickupItemSchema = z.object({
  id: idSchema,
  wasteType: wasteTypeSchema,
  estimatedKg: estimatedKgSchema,
  actualKg: kgSchema.optional(),
}).strict();
export type PickupItem = z.infer<typeof pickupItemSchema>;

export const pickupActorSchema = z.object({ id: idSchema, role: roleSchema }).strict();
export type PickupActor = z.infer<typeof pickupActorSchema>;
export const pickupStatusHistorySchema = z.object({
  id: idSchema,
  pickupId: idSchema,
  from: pickupStatusSchema.nullable(),
  to: pickupStatusSchema,
  actor: pickupActorSchema,
  actorName: z.string().trim().min(1),
  actorRole: roleSchema,
  reason: z.string().trim().max(200).nullable().optional(),
  note: z.string().nullable(),
  timestamp: isoDateTimeSchema,
}).strict();
export type PickupStatusHistory = z.infer<typeof pickupStatusHistorySchema>;

export const pickupSchema = z.object({
  id: idSchema,
  number: z.string().regex(/^PU-\d{4}-\d{4}$/),
  customerId: idSchema,
  packageId: idSchema,
  subscriptionId: idSchema.nullable(),
  status: pickupStatusSchema,
  scheduledDate: dateOnlySchema,
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  items: z.array(pickupItemSchema).min(1),
  note: z.string().max(1000).nullable(),
  statusHistory: z.array(pickupStatusHistorySchema),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict();
export type Pickup = z.infer<typeof pickupSchema>;
export const pickupArraySchema = z.array(pickupSchema);

export const pickupNoteSchema = z.object({
  id: idSchema,
  pickupId: idSchema,
  text: z.string().trim().min(1).max(1000),
  authorId: idSchema,
  authorName: z.string().trim().min(1),
  createdAt: isoDateTimeSchema,
}).strict();
export type PickupNote = z.infer<typeof pickupNoteSchema>;
export const pickupNoteArraySchema = z.array(pickupNoteSchema);
export const createPickupNoteInputSchema = z.object({ text: z.string().trim().min(1).max(1000) }).strict();
export type CreatePickupNoteInput = z.input<typeof createPickupNoteInputSchema>;

export const customerNoteSchema = z.object({
  id: idSchema,
  customerId: idSchema,
  text: z.string().trim().min(1).max(1000),
  authorId: idSchema,
  authorName: z.string().trim().min(1),
  createdAt: isoDateTimeSchema,
}).strict();
export type CustomerNote = z.infer<typeof customerNoteSchema>;
export const customerNoteArraySchema = z.array(customerNoteSchema);
export const inquiryNoteSchema = z.object({
  id: idSchema,
  inquiryId: idSchema,
  text: z.string().trim().min(1).max(1000),
  authorId: idSchema,
  authorName: z.string().trim().min(1),
  createdAt: isoDateTimeSchema,
}).strict();
export type InquiryNote = z.infer<typeof inquiryNoteSchema>;
export const inquiryNoteArraySchema = z.array(inquiryNoteSchema);
export const createInquiryNoteInputSchema = z.object({ text: z.string().trim().min(1).max(1000) }).strict();
export type CreateInquiryNoteInput = z.infer<typeof createInquiryNoteInputSchema>;
export const createCustomerNoteInputSchema = z.object({ text: z.string().trim().min(1).max(1000) }).strict();
export type CreateCustomerNoteInput = z.input<typeof createCustomerNoteInputSchema>;

export const customerNotificationSchema = z.object({
  id: idSchema,
  customerId: idSchema,
  text: z.string().trim().min(1).max(1000),
  authorName: z.string().trim().min(1),
  createdAt: isoDateTimeSchema,
  readAt: isoDateTimeSchema.nullable(),
  emailStatus: z.enum(['disabled', 'pending', 'sent', 'failed']),
}).strict();
export type CustomerNotification = z.infer<typeof customerNotificationSchema>;
export const customerNotificationArraySchema = z.array(customerNotificationSchema);
export const customerNotificationFeedSchema = z.object({
  items: customerNotificationArraySchema,
  unreadCount: z.number().int().nonnegative(),
}).strict();
export const createCustomerNotificationInputSchema = z.object({ text: z.string().trim().min(1).max(1000) }).strict();
export type CreateCustomerNotificationInput = z.input<typeof createCustomerNotificationInputSchema>;

export const manifestItemSchema = z.object({
  id: idSchema,
  wasteType: wasteTypeSchema,
  actualKg: kgSchema,
}).strict();
export type ManifestItem = z.infer<typeof manifestItemSchema>;
export const manifestSchema = z.object({
  id: idSchema,
  manifestNumber: z.string().regex(/^MW-\d{4}-\d{6}$/),
  verifyCode: z.string().min(16),
  pickupId: idSchema,
  customerId: idSchema,
  items: z.array(manifestItemSchema).min(1),
  totalKg: kgSchema,
  collectedBy: z.string().trim().max(120).nullable().optional(),
  collectedAt: isoDateTimeSchema,
  createdAt: isoDateTimeSchema,
}).strict();
export type Manifest = z.infer<typeof manifestSchema>;
export const manifestArraySchema = z.array(manifestSchema);
export const publicManifestSchema = z.object({
  manifestNumber: z.string().regex(/^MW-\d{4}-\d{6}$/),
  issuedAt: isoDateTimeSchema,
  facilityName: z.string().trim().min(1).max(200),
  items: z.array(z.object({ wasteType: wasteTypeSchema, recordedKg: kgSchema }).strict()).min(1),
  totalKg: kgSchema,
  issuedBy: z.literal('MedWaste'),
}).strict();
export type PublicManifest = z.infer<typeof publicManifestSchema>;

export const productSchema = z.object({
  id: idSchema,
  sku: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  category: z.enum(PRODUCT_CATEGORIES),
  wasteTypes: z.array(wasteTypeSchema),
  pricePiasters: moneyPiastersSchema,
  stock: z.number().int().nonnegative(),
  images: z.array(z.string()),
  description: z.string().optional(),
  specs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict();
export type Product = z.infer<typeof productSchema>;
export const productArraySchema = z.array(productSchema);

export const orderItemSchema = z.object({
  id: idSchema,
  productId: idSchema,
  sku: z.string().min(1),
  name: z.string().min(1),
  unitPricePiasters: moneyPiastersSchema,
  quantity: z.number().int().positive(),
}).strict();
export type OrderItem = z.infer<typeof orderItemSchema>;
export const orderStatusHistorySchema = z.object({
  id: idSchema,
  orderId: idSchema,
  from: orderStatusSchema.nullable(),
  to: orderStatusSchema,
  actor: pickupActorSchema,
  actorName: z.string().trim().min(1),
  note: z.string().nullable(),
  timestamp: isoDateTimeSchema,
}).strict();
export const orderSchema = z.object({
  id: idSchema,
  number: z.string().regex(/^ORD-\d{4}-\d{4}$/),
  code: z.string().regex(/^OR-\d{4}-\d{6}$/),
  customerId: idSchema.nullable(),
  guestContact: z.object({ name: z.string().trim().min(2).max(80), facility: z.string().trim().min(2).max(120), email: emailSchema, phone: phoneSchema }).strict().nullable().optional(),
  items: z.array(orderItemSchema).min(1),
  totalPiasters: moneyPiastersSchema,
  status: orderStatusSchema,
  shippingAddress: z.string().min(1).nullable(),
  city: z.string().min(1).nullable(),
  notes: z.string().trim().max(300).optional(),
  statusHistory: z.array(orderStatusHistorySchema),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict();
export type Order = z.infer<typeof orderSchema>;
export const orderArraySchema = z.array(orderSchema);

export const inquirySchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1),
  facility: z.string().trim().nullable(),
  email: z.string().email(),
  phone: phoneSchema.nullable().optional(),
  subject: z.string().trim().min(1).max(200).optional(),
  type: z.enum(INQUIRY_TYPES).optional(),
  message: z.string().trim().min(1).max(5000),
  status: z.enum(['new', 'handled']),
  handledBy: idSchema.nullable(),
  handledAt: isoDateTimeSchema.nullable().optional(),
  handledByName: z.string().trim().min(1).nullable().optional(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
}).strict().superRefine((inquiry, context) => {
  if (inquiry.status === 'handled' && (!inquiry.handledAt || !inquiry.handledByName)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Handled inquiries require their handler and handled timestamp.', path: ['handledAt'] });
  }
});
export type Inquiry = z.infer<typeof inquirySchema>;
export const inquiryArraySchema = z.array(inquirySchema);

export const apiErrorSchema = z.object({
  code: z.enum(API_ERROR_CODES),
  message: z.string().min(1),
  details: z.unknown().optional(),
}).strict();
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export const registerInputSchema = z.object({
  facilityName: z.string().trim().min(1),
  contactName: z.string().trim().min(1),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string().min(8),
}).strict();
export type RegisterInput = z.input<typeof registerInputSchema>;
/** Browser registration form contract. Confirmation is checked in the UI and omitted from the API payload. */
export const registerFormSchema = registerInputSchema.extend({
  confirmPassword: z.string().min(1),
}).strict().superRefine(({ password, confirmPassword }, context) => {
  if (password !== confirmPassword) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmPassword'], message: 'Passwords do not match.' });
  }
});
export type RegisterFormInput = z.input<typeof registerFormSchema>;
export const loginInputSchema = z.object({ email: emailSchema, password: z.string().min(1) }).strict();
export type LoginInput = z.input<typeof loginInputSchema>;
/** Complete facility profile form schema; phone validation remains the shared 5–32 character rule. */
export const customerProfileFormSchema = z.object({
  facilityName: z.string().trim().min(1),
  contactName: z.string().trim().min(1),
  email: emailSchema,
  phone: phoneSchema,
  address: z.string().trim().max(300),
  city: z.string().trim().max(120),
}).strict();
export type CustomerProfileFormInput = z.input<typeof customerProfileFormSchema>;
export const patchProfileInputSchema = customerProfileFormSchema.partial().strict().refine((value) => Object.keys(value).length > 0, 'At least one profile field is required');
export type PatchProfileInput = z.input<typeof patchProfileInputSchema>;
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
}).strict();
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export const changePasswordResponseSchema = z.object({ changed: z.literal(true) }).strict();
export const chooseSubscriptionInputSchema = z.object({ packageId: idSchema }).strict();
export type ChooseSubscriptionInput = z.infer<typeof chooseSubscriptionInputSchema>;
export const requestedPickupItemInputSchema = z.object({ wasteType: wasteTypeSchema, estimatedKg: kgSchema }).strict();
export const requestPickupInputSchema = z.object({
  scheduledDate: dateOnlySchema,
  items: z.array(requestedPickupItemInputSchema).min(1),
  note: z.string().max(1000).optional(),
}).strict();
export type RequestPickupInput = z.input<typeof requestPickupInputSchema>;
export const collectPickupInputSchema = z.object({
  items: z.array(z.object({ wasteType: wasteTypeSchema, actualKg: z.number().finite().positive().max(5000) }).strict()).min(1).max(6),
  collectedAt: isoDateTimeSchema.optional(),
  collectedBy: z.string().trim().max(120).optional(),
  note: z.string().max(1000).optional(),
}).strict().superRefine((value, context) => {
  const streams = value.items.map(({ wasteType }) => wasteType);
  if (new Set(streams).size !== streams.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['items'], message: 'Each waste stream may only be recorded once.' });
});
export type CollectPickupInput = z.input<typeof collectPickupInputSchema>;
export const pickupActionInputSchema = z.object({ note: z.string().max(1000).optional() }).strict();
export const reschedulePickupInputSchema = z.object({ scheduledDate: dateOnlySchema, note: z.string().max(1000).optional() }).strict();
export type ReschedulePickupInput = z.input<typeof reschedulePickupInputSchema>;
export const adminSchedulePickupInputSchema = z.object({ scheduledDate: dateOnlySchema, note: z.string().max(300).optional() }).strict();
export type AdminSchedulePickupInput = z.input<typeof adminSchedulePickupInputSchema>;
export const missedPickupReasonSchema = z.enum(['customer_unavailable', 'access_problem', 'other']);
export const adminMissPickupInputSchema = z.object({ reason: missedPickupReasonSchema, note: z.string().max(300).optional() }).strict().superRefine((value, context) => {
  if (value.reason === 'other' && !value.note?.trim()) context.addIssue({ code: z.ZodIssueCode.custom, path: ['note'], message: 'A note is required when the reason is Other.' });
});
export type AdminMissPickupInput = z.input<typeof adminMissPickupInputSchema>;
export const adminReschedulePickupInputSchema = z.object({ scheduledDate: dateOnlySchema, reason: z.string().trim().min(1).max(200), note: z.string().max(300).optional() }).strict();
export type AdminReschedulePickupInput = z.input<typeof adminReschedulePickupInputSchema>;
export const adminCancelPickupInputSchema = z.object({ reason: z.string().trim().min(1).max(200), note: z.string().max(300).optional() }).strict();
export type AdminCancelPickupInput = z.input<typeof adminCancelPickupInputSchema>;
export const createAdminPickupInputSchema = z.object({
  customerId: idSchema,
  scheduledDate: dateOnlySchema,
  items: z.array(requestedPickupItemInputSchema).min(1).max(6),
  address: z.string().trim().min(1).max(300),
  city: z.string().trim().min(1).max(120),
  note: z.string().max(500).optional(),
  confirmed: z.boolean().default(false),
}).strict().superRefine((value, context) => {
  const streams = value.items.map(({ wasteType }) => wasteType);
  if (new Set(streams).size !== streams.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['items'], message: 'Each waste stream may only be selected once.' });
});
export type CreateAdminPickupInput = z.input<typeof createAdminPickupInputSchema>;
export const createOrderInputSchema = z.object({
  items: z.array(z.object({ productId: idSchema, quantity: z.number().int().positive() }).strict()).min(1),
  shippingAddress: z.string().trim().min(1).max(300),
  city: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(300).optional(),
}).strict();
export type CreateOrderInput = z.input<typeof createOrderInputSchema>;
export const guestOrderContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  facility: z.string().trim().min(2).max(120),
  email: emailSchema,
  phone: phoneSchema,
}).strict();
export const createGuestOrderInputSchema = createOrderInputSchema.extend({ guestContact: guestOrderContactSchema }).strict();
export type CreateGuestOrderInput = z.input<typeof createGuestOrderInputSchema>;
export const createInquiryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  facility: z.string().trim().min(2).max(120).optional(),
  email: emailSchema,
  phone: phoneSchema.optional(),
  subject: z.string().trim().min(1).max(200).optional(),
  type: z.enum(INQUIRY_TYPES).optional(),
  message: z.string().trim().min(1).max(5000),
}).strict();
export type CreateInquiryInput = z.input<typeof createInquiryInputSchema>;
export const subscriptionPeriodInputSchema = z.object({
  currentPeriodStart: isoDateTimeSchema,
  currentPeriodEnd: isoDateTimeSchema,
}).strict().refine((value) => value.currentPeriodEnd > value.currentPeriodStart, 'Period end must be after period start');
export const subscriptionExtendInputSchema = z.object({ currentPeriodEnd: isoDateTimeSchema }).strict();
export const adminSubscriptionActivateInputSchema = z.object({
  packageId: idSchema,
  startDate: dateOnlySchema,
  endDate: dateOnlySchema,
}).strict().refine((value) => value.endDate > value.startDate, 'Period end must be after period start');
export type AdminSubscriptionActivateInput = z.input<typeof adminSubscriptionActivateInputSchema>;
export const adminSubscriptionExtendInputSchema = z.union([
  z.object({ endDate: dateOnlySchema }).strict(),
  z.object({ months: z.union([z.literal(1), z.literal(3)]) }).strict(),
]);
export type AdminSubscriptionExtendInput = z.input<typeof adminSubscriptionExtendInputSchema>;
export const adminSubscriptionChangePackageInputSchema = z.object({ packageId: idSchema }).strict();
export type AdminSubscriptionChangePackageInput = z.input<typeof adminSubscriptionChangePackageInputSchema>;
export const adminSubscriptionCancelInputSchema = z.object({ reason: z.string().trim().max(500).optional() }).strict();
export type AdminSubscriptionCancelInput = z.input<typeof adminSubscriptionCancelInputSchema>;
export const adminSubscriptionExpireInputSchema = z.object({}).strict();
export const adminOrderStatusInputSchema = z.object({ status: orderStatusSchema, note: z.string().max(1000).optional() }).strict();
export const adminOrderActionInputSchema = z.object({ note: z.string().trim().max(300).optional() }).strict();
export type AdminOrderActionInput = z.input<typeof adminOrderActionInputSchema>;
export const productSkuSchema = z.string().trim().regex(/^[A-Z0-9-]{3,24}$/);
export const productImageSchema = z.string().refine((value) => {
  if (/^\/products\/[^\r\n]+$/.test(value)) return true;
  if (/^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/product-images\/[a-f0-9-]+\.(?:png|jpg|webp)$/.test(value)) return true;
  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  return Boolean(match && match[1]!.length % 4 === 0 && match[1]!.length * 3 / 4 - (match[1]!.endsWith('==') ? 2 : match[1]!.endsWith('=') ? 1 : 0) <= 500 * 1024);
});
export const adminProductInputSchema = productSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  sku: productSkuSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(200).optional(),
  wasteTypes: z.array(wasteTypeSchema).min(1).max(6),
  pricePiasters: moneyPiastersSchema.refine((value) => value > 0),
  stock: z.number().int().min(0).max(100000),
  images: z.array(productImageSchema).max(5),
});
export type AdminProductInput = z.input<typeof adminProductInputSchema>;
export const adminProductPatchInputSchema = adminProductInputSchema.omit({ sku: true }).partial().strict().refine((value) => Object.keys(value).length > 0);
export type AdminProductPatchInput = z.input<typeof adminProductPatchInputSchema>;
export const deleteProductResponseSchema = z.object({ deleted: z.literal(true) }).strict();
export const adminPackagePatchInputSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  audience: z.string().trim().min(1).max(100).optional(),
  priceMonthlyPiasters: moneyPiastersSchema.min(1).optional(),
  includedKgPerMonth: z.number().int().min(1).max(100000).optional(),
  pickupsPerWeek: z.number().int().min(1).max(7).optional(),
  overagePricePerKgPiasters: moneyPiastersSchema.optional(),
  pickupWeekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((days) => new Set(days).size === days.length).optional(),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
}).strict().superRefine((value, context) => {
  if (value.pickupsPerWeek !== undefined && value.pickupWeekdays !== undefined && value.pickupsPerWeek !== value.pickupWeekdays.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['pickupWeekdays'], message: `Select exactly ${value.pickupsPerWeek} days` });
  }
});
export type AdminPackagePatchInput = z.infer<typeof adminPackagePatchInputSchema>;
export const adminPackageEditSchema = packageSchema.extend({
  name: z.string().trim().min(1).max(100),
  audience: z.string().trim().min(1).max(100),
  priceMonthlyPiasters: moneyPiastersSchema.min(1),
  includedKgPerMonth: z.number().int().min(1).max(100000),
  pickupsPerWeek: z.number().int().min(1).max(7),
  overagePricePerKgPiasters: moneyPiastersSchema,
  pickupWeekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((days) => new Set(days).size === days.length),
}).superRefine((value, context) => {
  if (value.pickupsPerWeek !== value.pickupWeekdays.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['pickupWeekdays'], message: `Select exactly ${value.pickupsPerWeek} days` });
});
export const adminSettingsSchema = z.object({
  id: idSchema,
  lowStockThreshold: z.number().int().min(0).max(1000),
  renewalWindowDays: z.number().int().min(1).max(60),
}).strict();
export type AdminSettings = z.infer<typeof adminSettingsSchema>;
export const adminSettingsInputSchema = adminSettingsSchema.omit({ id: true });
export type AdminSettingsInput = z.infer<typeof adminSettingsInputSchema>;
export const customerSettingsSchema = z.object({ renewalWindowDays: z.number().int().min(1).max(60) }).strict();
export const adminAccountPatchInputSchema = z.object({ name: z.string().trim().min(1).max(100) }).strict();
export const inquiryStatusInputSchema = z.object({ status: z.enum(['new', 'handled']) }).strict();
export const schedulePickupInputSchema = z.object({ scheduledDate: z.string().optional(), note: z.string().max(1000).optional() }).strict();
export const logoutResponseSchema = z.object({ ok: z.literal(true) }).strict();
const adminOverviewQueueSchema = <T extends z.ZodTypeAny>(row: T) => z.object({
  total: z.number().int().nonnegative(),
  rows: z.array(row).max(5),
}).strict();

export const adminOverviewSchema = z.object({
  date: dateOnlySchema,
  updatedAt: isoDateTimeSchema,
  settings: z.object({ lowStockThreshold: z.number().int().nonnegative(), renewalWindowDays: z.number().int().nonnegative() }).strict(),
  counts: z.object({
    pickupsToday: z.number().int().nonnegative(), collectedToday: z.number().int().nonnegative(), leftToday: z.number().int().nonnegative(),
    awaitingConfirmation: z.number().int().nonnegative(), activeSubscriptions: z.number().int().nonnegative(), pendingActivation: z.number().int().nonnegative(),
    lowStock: z.number().int().nonnegative(), outOfStock: z.number().int().nonnegative(), renewalsDue: z.number().int().nonnegative(),
  }).strict(),
  weekDays: z.array(z.object({ date: dateOnlySchema, count: z.number().int().nonnegative(), isToday: z.boolean() }).strict()).length(7),
  queues: z.object({
    requestedPickups: adminOverviewQueueSchema(z.object({ pickupId: idSchema, number: z.string().regex(/^PU-\d{4}-\d{4}$/), customerId: idSchema, facilityName: z.string(), date: dateOnlySchema, estimatedKg: z.number().finite().nonnegative(), packageId: idSchema, pickup: pickupSchema }).strict()),
    pendingSubscriptions: adminOverviewQueueSchema(z.object({ subscriptionId: idSchema, customerId: idSchema, facilityName: z.string(), packageId: idSchema, packageName: z.string(), requestedAt: isoDateTimeSchema, subscription: subscriptionSchema, customer: customerSchema }).strict()),
    newInquiries: adminOverviewQueueSchema(z.object({ inquiryId: idSchema, type: z.enum(INQUIRY_TYPES).optional(), senderName: z.string(), facilityName: z.string().nullable(), customerId: idSchema.nullable(), message: z.string().max(140), createdAt: isoDateTimeSchema }).strict()),
    openOrders: adminOverviewQueueSchema(z.object({ orderId: idSchema, number: z.string().regex(/^ORD-\d{4}-\d{4}$/), customerId: idSchema.nullable(), facilityName: z.string(), totalPiasters: moneyPiastersSchema, createdAt: isoDateTimeSchema }).strict()),
  }).strict(),
  quietDay: z.boolean(),
  recentActivity: z.array(z.object({
    id: idSchema,
    type: z.enum(['pickup_confirmed', 'pickup_collected', 'pickup_missed', 'pickup_cancelled', 'pickup_rescheduled', 'order_confirmed', 'order_delivered', 'order_cancelled', 'subscription_activated', 'subscription_extended', 'subscription_package_changed', 'subscription_cancelled', 'subscription_expired', 'subscription_reactivated', 'inquiry_handled']),
    customerId: idSchema.nullable(),
    facilityName: z.string().nullable(),
    actorName: z.string().trim().min(1),
    createdAt: isoDateTimeSchema,
    pickupId: idSchema.optional(), pickupNumber: z.string().regex(/^PU-\d{4}-\d{4}$/).optional(),
    manifestNumber: z.string().regex(/^MW-\d{4}-\d{6}$/).optional(), actualKg: z.number().finite().nonnegative().optional(), date: dateOnlySchema.optional(),
    orderId: idSchema.optional(), orderNumber: z.string().regex(/^ORD-\d{4}-\d{4}$/).optional(),
    subscriptionId: idSchema.optional(), packageName: z.string().optional(), inquiryType: z.enum(INQUIRY_TYPES).optional(),
  }).strict()).max(8),
}).strict();
export type AdminOverview = z.infer<typeof adminOverviewSchema>;
