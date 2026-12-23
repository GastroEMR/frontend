import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { buildRefundCreditSchema } from './refund-credit-schema';

const error = (amount: string) => buildRefundCreditSchema(20).safeParse({ amount }).error?.issues[0]?.message;

describe('refund credit schema', () => {
  it('takes an amount up to the credit and refuses anything else', () => {
    expect(error('20')).toBeUndefined();
    expect(error('12.50')).toBeUndefined();
    expect(error('20.01')).toBe(msg.max('Refund Amount', '20.00'));
    expect(error('')).toBe(msg.required('Refund Amount'));
    expect(error('abc')).toBe(msg.invalid('Refund Amount'));
    expect(error('0')).toBe(msg.greaterThan('Refund Amount', 0));
  });
});
