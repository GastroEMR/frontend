import { describe, expect, it } from 'vitest';
import { msg } from './field-schemas';
import { changeKioskPinSchema, kioskExitSchema } from './kiosk-pin-schema';

describe('kioskExitSchema', () => {
  it('takes any four digits, 0000 to 9999', () => {
    for (const pin of ['0000', '0042', '9999']) expect(kioskExitSchema.safeParse({ pin }).success).toBe(true);
  });

  it('rejects anything else', () => {
    for (const pin of ['123', '12345', '12a4', '-123']) {
      const result = kioskExitSchema.safeParse({ pin });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toBe(msg.invalid('Kiosk PIN'));
    }
    expect(kioskExitSchema.safeParse({ pin: '' }).error?.issues[0].message).toBe(msg.required('Kiosk PIN'));
  });
});

describe('changeKioskPinSchema', () => {
  it('requires the confirmation to match', () => {
    const result = changeKioskPinSchema.safeParse({ password: 'secret', new_pin: '2222', confirm_pin: '2223' });
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['confirm_pin']);
    expect(changeKioskPinSchema.safeParse({ password: 'secret', new_pin: '2222', confirm_pin: '2222' }).success).toBe(true);
    expect(changeKioskPinSchema.safeParse({ password: '', new_pin: '2222', confirm_pin: '2222' }).error?.issues[0].message)
      .toBe(msg.required('Password'));
  });
});
