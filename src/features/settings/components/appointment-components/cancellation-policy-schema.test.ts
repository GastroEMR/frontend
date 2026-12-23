import { describe, expect, it } from 'vitest';
import { buildCancellationPolicySchema } from './cancellation-policy-schema';

const messages = (values: Record<string, string>) => {
  const result = buildCancellationPolicySchema().safeParse({ window: '24', windowUnit: 'hour', fee: '75', feeKind: 'amount', ...values });
  return result.success ? [] : result.error.issues.map((i) => i.message);
};

describe('cancellation policy schema (KAN-2453)', () => {
  it('refuses a decimal notice period or fee instead of changing it', () => {
    expect(messages({ window: '2.5' })).toEqual(['Notice Period must be a whole number.']);
    expect(messages({ fee: '12.50' })).toEqual(['Fee must be a whole number.']);
  });

  it('caps the fee in dollars', () => {
    expect(messages({ fee: '10001' })).toHaveLength(1);
    expect(messages({ fee: '10000' })).toEqual([]);
  });

  it('accepts whole numbers', () => {
    expect(messages({})).toEqual([]);
  });
});
