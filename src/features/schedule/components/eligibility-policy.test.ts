import { describe, expect, it } from 'vitest';
import { availableOrders, hasNoPolicy } from './eligibility-policy';

describe('hasNoPolicy', () => {
  it('says so only when the policies are read and none is of that order', () => {
    expect(hasNoPolicy([], 'PRIMARY')).toBe(true);
    expect(hasNoPolicy([{ coverage_order: 'Primary' }], 'PRIMARY')).toBe(false);
    expect(hasNoPolicy([{ coverage_order: 'Primary' }], 'SECONDARY')).toBe(true);
    // Not read yet, refused or failed: the check stays available.
    expect(hasNoPolicy(undefined, 'PRIMARY')).toBe(false);
  });
});

describe('availableOrders', () => {
  const both = ['PRIMARY', 'SECONDARY'] as const;
  it('offers only the orders the patient has a policy for', () => {
    expect(availableOrders([{ coverage_order: 'Primary' }], both)).toEqual(['PRIMARY']);
    expect(availableOrders([{ coverage_order: 'Secondary' }], both)).toEqual(['SECONDARY']);
    expect(availableOrders([{ coverage_order: 'Primary' }, { coverage_order: 'Secondary' }], both)).toEqual(['PRIMARY', 'SECONDARY']);
    expect(availableOrders([], both)).toEqual([]);
    expect(availableOrders(undefined, both)).toBeUndefined();
  });
});
