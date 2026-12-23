import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import { leadRegisterSchema } from './lead-register-schema';

const valid = {
  firstName: 'Tobias',
  lastName: 'Lindqvist',
  dob: '1992-02-27',
  phone: '(701) 555-1234',
  email: 'tobias@example.com',
};

describe('leadRegisterSchema', () => {
  it('accepts a complete submission', () => {
    expect(leadRegisterSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects a future date of birth', () => {
    const result = leadRegisterSchema.safeParse({
      ...valid,
      dob: dayjs().add(1, 'day').toISOString(),
    });
    expect(result.success).toBe(false);
  });

  it('accepts the bare digits the phone mask stores', () => {
    expect(leadRegisterSchema.safeParse({ ...valid, phone: '7015551234' }).success).toBe(true);
  });

  it('rejects a phone number with fewer than ten digits', () => {
    expect(leadRegisterSchema.safeParse({ ...valid, phone: '701555123' }).success).toBe(false);
  });

  it('rejects a missing email', () => {
    expect(leadRegisterSchema.safeParse({ ...valid, email: '' }).success).toBe(false);
  });
});
