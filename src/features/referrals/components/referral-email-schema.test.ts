import { describe, expect, it } from 'vitest';
import { forwardEmailSchema, splitEmails } from './referral-email-schema';

describe('email referral schemas', () => {
  it('splits a list of addresses however they are separated', () => {
    expect(splitEmails(' a@b.co, c@d.co; e@f.co g@h.co ')).toEqual(['a@b.co', 'c@d.co', 'e@f.co', 'g@h.co']);
  });

  it('needs at least one valid To and lets Cc be blank', () => {
    const base = { subject: '', note: '', includeAttachments: true };
    expect(forwardEmailSchema.safeParse({ ...base, to: '', cc: '' }).success).toBe(false);
    expect(forwardEmailSchema.safeParse({ ...base, to: 'a@b.co, nope', cc: '' }).success).toBe(false);
    expect(forwardEmailSchema.safeParse({ ...base, to: 'a@b.co', cc: '' }).success).toBe(true);
  });
});
