import { describe, expect, it } from 'vitest';
import {
  RENEWAL_WINDOW_DAYS, adminSubscriptionActivateInputSchema, adminSubscriptionCancelInputSchema,
  adminSubscriptionChangePackageInputSchema, adminSubscriptionExtendInputSchema, customerNoteSchema,
  inquirySchema, subscriptionSchema,
} from '../index';

describe('admin customer contracts', () => {
  it('shares a seven-day renewal window and validates requested timestamps and cancellation reasons', () => {
    expect(RENEWAL_WINDOW_DAYS).toBe(7);
    expect(subscriptionSchema.parse({
      id: 'sub-1', customerId: 'customer-1', packageId: 'basic', status: 'pending', currentPeriodStart: null,
      currentPeriodEnd: null, requestedAt: '2026-11-25T10:00:00.000Z', cancelReason: null,
      createdAt: '2026-11-25T10:00:00.000Z', updatedAt: '2026-11-25T10:00:00.000Z',
    }).requestedAt).toBe('2026-11-25T10:00:00.000Z');
    expect(adminSubscriptionCancelInputSchema.parse({ reason: '  request from clinic  ' })).toEqual({ reason: 'request from clinic' });
    expect(adminSubscriptionCancelInputSchema.parse({})).toEqual({});
  });

  it('requires a new activation period to end after its start and validates the subscription operations', () => {
    expect(adminSubscriptionActivateInputSchema.safeParse({ packageId: 'basic', startDate: '2026-11-25', endDate: '2026-11-25' }).success).toBe(false);
    expect(adminSubscriptionActivateInputSchema.parse({ packageId: 'basic', startDate: '2026-11-25', endDate: '2026-12-25' }).packageId).toBe('basic');
    expect(adminSubscriptionExtendInputSchema.parse({ months: 3 })).toEqual({ months: 3 });
    expect(adminSubscriptionExtendInputSchema.safeParse({ months: 2 }).success).toBe(false);
    expect(adminSubscriptionChangePackageInputSchema.parse({ packageId: 'standard' }).packageId).toBe('standard');
  });

  it('keeps customer notes separate and supports optional inquiry subjects and known types', () => {
    const note = customerNoteSchema.parse({ id: 'note-1', customerId: 'customer-1', text: 'Private note', authorId: 'admin-1', authorName: 'Admin', createdAt: '2026-11-25T10:00:00.000Z' });
    expect(note.text).toBe('Private note');
    const inquiry = inquirySchema.parse({ id: 'inq-1', name: 'Mariam', facility: 'Clinic', email: 'mariam@example.test', message: 'Request', status: 'new', handledBy: null, createdAt: '2026-11-25T10:00:00.000Z', updatedAt: '2026-11-25T10:00:00.000Z', subject: 'Plan change', type: 'plan_change' });
    expect(inquiry).toMatchObject({ subject: 'Plan change', type: 'plan_change' });
  });
});
