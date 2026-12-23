import { describe, expect, it } from 'vitest';
import { emptySignatureDraft, signatureProblems } from './signature-draft';

describe('signatureProblems', () => {
  it('needs the name and a typed signature, unless the saved one is used', () => {
    expect(signatureProblems(emptySignatureDraft(''))).toEqual({
      signedName: 'Full Name is required.', signature: 'Please type your signature.',
    });
    expect(signatureProblems({ ...emptySignatureDraft('Nora Kioskcheck'), signature: 'Nora' })).toEqual({});
    expect(signatureProblems({ ...emptySignatureDraft('Nora'), useSaved: true })).toEqual({});
  });
});
