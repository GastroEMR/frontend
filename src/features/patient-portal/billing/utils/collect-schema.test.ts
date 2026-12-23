import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import { collectSchema, type CollectValues } from './collect-schema';

const messages = (values: CollectValues, balance = 120) => {
  const result = collectSchema(balance).safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('collectSchema', () => {
  it('takes part or all of the balance, on a picked card or none (Stripe\'s page)', () => {
    expect(messages({ amount: '120.00', card: 'c1' })).toEqual([]);
    expect(messages({ amount: '20', card: '' })).toEqual([]);
  });

  it('refuses more than the balance, less than Stripe takes and a bad amount', () => {
    expect(messages({ amount: '120.01', card: 'c1' })).toContain(msg.max('Payment Amount', formatMoney(120, { symbol: true })));
    expect(messages({ amount: '0.40', card: 'c1' })).toContain(msg.min('Payment Amount', formatMoney(0.5, { symbol: true })));
    expect(messages({ amount: '', card: 'c1' })).toContain(msg.required('Payment Amount'));
    expect(messages({ amount: '12.345', card: 'c1' })).toContain(msg.invalid('Payment Amount'));
  });
});
