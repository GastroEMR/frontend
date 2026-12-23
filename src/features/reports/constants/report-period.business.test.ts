import { describe, expect, it } from 'vitest';
import { matchesBusiness } from './report-period';

describe('matchesBusiness', () => {
  const rows = [{ business_unit: 'Clinic' }, { business_unit: 'ASC' }, { business_unit: '' }, { business_unit: null }];
  it('Clinic + ASC + Unassigned add up to All', () => {
    const count = (b: string) => rows.filter((r) => matchesBusiness(r, b)).length;
    expect(count('all')).toBe(4);
    expect(count('Clinic') + count('ASC') + count('none')).toBe(count('all'));
    expect(count('none')).toBe(2);
  });
});
