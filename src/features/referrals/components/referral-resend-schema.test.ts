import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { numberChanged, resendDefaults, resendSchema } from './referral-resend-schema';

const fax = { to_number: '12125550100', retries: 0, note: 'Referral for Ann' };

describe('resendDefaults', () => {
  it('keeps the number and comment, and redials more than the failed fax did', () => {
    expect(resendDefaults(fax)).toEqual({ toFaxNumber: '2125550100', retries: '3', note: 'Referral for Ann' });
    expect(resendDefaults({ ...fax, retries: 3 }).retries).toBe('5');
    expect(resendDefaults({ ...fax, retries: 6 }).retries).toBe('6');
    expect(resendDefaults({ ...fax, retries: null }).retries).toBe('3');
  });
});

describe('numberChanged', () => {
  it('compares the digits dialled, however they were typed', () => {
    expect(numberChanged(fax, '(212) 555-0100')).toBe(false);
    expect(numberChanged(fax, '212-555-0199')).toBe(true);
  });
});

describe('resendSchema', () => {
  it('needs a fax number', () => {
    const result = resendSchema.safeParse({ toFaxNumber: '', retries: '3', note: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(msg.required('Fax Number'));
  });
});
