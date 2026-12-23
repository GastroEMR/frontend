import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { forwardDefaults, forwardSchema } from './referral-forward-schema';

describe('forward schema', () => {
  it('needs a 10-digit fax number; everything else is optional', () => {
    const blank = forwardDefaults('Amara Mensah');
    expect(forwardSchema.safeParse({ ...blank, toFaxNumber: '(212) 555-0100' }).success).toBe(true);
    expect(forwardSchema.safeParse(blank).error?.issues[0].message).toBe(msg.required('Fax Number'));
    expect(forwardSchema.safeParse({ ...blank, toFaxNumber: '555-0100' }).error?.issues[0].message).toBe(
      msg.invalid('Fax Number'),
    );
    expect(blank.coverFrom).toBe('Amara Mensah');
  });
});
