import { describe, expect, it } from 'vitest';
import { appealChipOf } from './appeals-data';

describe('appealChipOf', () => {
  it('reads a known chip from ?status=', () => {
    expect(appealChipOf('all')).toBe('all');
    expect(appealChipOf('mailed')).toBe('mailed');
  });

  it('falls back to Payer Rejected for a missing or unknown value', () => {
    expect(appealChipOf(null)).toBe('payer_rejected');
    expect(appealChipOf('ready_to_submit')).toBe('payer_rejected');
  });
});
