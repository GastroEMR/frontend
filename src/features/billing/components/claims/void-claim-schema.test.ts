import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { buildVoidClaimSchema, PAYER_CLAIM_NUMBER } from './void-claim-schema';
import { isVoidCopy, VOIDABLE_STATUSES } from './claims-data';

const messages = (icnOnFile: boolean, payerClaimNumber: string) => {
  const result = buildVoidClaimSchema(icnOnFile).safeParse({ payerClaimNumber });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('void claim schema', () => {
  it('needs the payer claim number when the claim has none on file', () => {
    expect(messages(false, '  ')).toEqual([msg.required(PAYER_CLAIM_NUMBER)]);
    expect(messages(false, 'ICN123')).toEqual([]);
  });

  it('leaves it optional when the claim already has one', () => {
    expect(messages(true, '')).toEqual([]);
  });

  it('caps it at 32 characters', () => {
    expect(messages(false, 'X'.repeat(33))).toEqual([msg.maxLength(PAYER_CLAIM_NUMBER, 32)]);
    expect(messages(true, 'X'.repeat(33))).toEqual([msg.maxLength(PAYER_CLAIM_NUMBER, 32)]);
  });
});

describe('which claims can be voided', () => {
  it('only claims the payer has on file', () => {
    expect(VOIDABLE_STATUSES).toEqual(['accepted', 'denied', 'processed', 'no_response', 'closed']);
    expect(VOIDABLE_STATUSES).not.toContain('ch_rejected');
    expect(VOIDABLE_STATUSES).not.toContain('rejected');
  });

  it('never a void copy', () => {
    expect(isVoidCopy({ frequency_code: '8' })).toBe(true);
    expect(isVoidCopy({ frequency_code: '1' })).toBe(false);
  });
});
