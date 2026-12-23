import { describe, expect, it } from 'vitest';
import { rejectLeadSchema } from './lead-reject-schema';

describe('rejectLeadSchema', () => {
  it('needs a reason', () => {
    expect(rejectLeadSchema.safeParse({ reason: '', note: '' }).success).toBe(false);
    expect(rejectLeadSchema.safeParse({ reason: 'Duplicate submission', note: '' }).success).toBe(true);
  });

  it('needs a note only under "Other"', () => {
    expect(rejectLeadSchema.safeParse({ reason: 'Other', note: '  ' }).success).toBe(false);
    expect(rejectLeadSchema.safeParse({ reason: 'Other', note: 'Moved abroad' }).success).toBe(true);
  });
});
