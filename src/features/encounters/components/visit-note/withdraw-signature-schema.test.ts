import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { withdrawSignatureSchema } from './withdraw-signature-schema';

describe('withdrawSignatureSchema', () => {
  it('needs a reason', () => {
    expect(withdrawSignatureSchema.safeParse({ reason: ' ' }).error?.issues[0].message).toBe(msg.required('Reason for Unlocking'));
    expect(withdrawSignatureSchema.safeParse({ reason: 'Correction of an error' }).success).toBe(true);
  });
});
