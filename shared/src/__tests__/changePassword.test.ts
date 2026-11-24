import { describe, expect, it } from 'vitest';
import { changePasswordSchema } from '../schemas/domain.js';

describe('changePasswordSchema', () => {
  it('accepts current and new passwords with the required minimum length', () => {
    expect(changePasswordSchema.parse({ currentPassword: 'current', newPassword: 'new-pass' })).toEqual({ currentPassword: 'current', newPassword: 'new-pass' });
  });

  it('rejects an empty current password, a short new password, and unexpected fields', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: '', newPassword: 'short' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'current', newPassword: 'short' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'current', newPassword: 'new-pass', confirmPassword: 'new-pass' }).success).toBe(false);
  });
});
