import { describe, expect, it } from 'vitest';
import { isStoredChartStale, resolveActiveChart } from './use-portal-charts';
import type { PortalChart } from '../../../sdk/schemas';

/**
 * Which record the portal opens on.
 *
 * `.test.ts`, not `.test.tsx` — `vitest.config.ts` only includes `*.test.ts`,
 * so the other extension would never run. That is why the rule is a plain
 * function over data rather than something only reachable through the hook.
 */
const chart = (overrides: Partial<PortalChart> = {}): PortalChart => ({
  patient_uuid: 'uuid-self',
  full_name: 'Dana Ward',
  relationship: '',
  is_self: true,
  ...overrides,
});

const SELF = chart();
const CHILD = chart({
  patient_uuid: 'uuid-child', full_name: 'Sam Ward',
  relationship: 'Child', is_self: false,
});

describe('resolveActiveChart', () => {
  it('opens on your own record when nothing is stored', () => {
    expect(resolveActiveChart([SELF, CHILD], null)?.patient_uuid).toBe('uuid-self');
  });

  it('honours a stored choice', () => {
    expect(resolveActiveChart([SELF, CHILD], 'uuid-child')?.patient_uuid).toBe('uuid-child');
  });

  it('falls back to your own record when the stored one is gone', () => {
    // A child turned 18, a chart was archived, the guarantor link ended.
    expect(resolveActiveChart([SELF, CHILD], 'uuid-vanished')?.patient_uuid).toBe('uuid-self');
  });

  it('ignores a uuid left behind by a different account', () => {
    // The shared home computer: somebody else picked a record in this browser.
    expect(resolveActiveChart([SELF], 'uuid-someone-elses')?.patient_uuid).toBe('uuid-self');
  });

  it('takes the first record when the reader has none of their own', () => {
    // A guarantor who is not a patient here — there is no `is_self` row.
    const second = chart({ patient_uuid: 'uuid-robin', full_name: 'Robin Ward', is_self: false });

    expect(resolveActiveChart([CHILD, second], null)?.patient_uuid).toBe('uuid-child');
  });

  it('is null when there is nothing to show', () => {
    expect(resolveActiveChart([], null)).toBeNull();
    expect(resolveActiveChart([], 'uuid-child')).toBeNull();
  });
});

/*
 * The other half of the fallback. `resolveActiveChart` fixes what is SHOWN;
 * this decides when the remembered uuid itself has to go, because `client.ts`
 * reads that one directly and would keep sending a uuid the server refuses.
 */
describe('isStoredChartStale', () => {
  it('is true when the stored record is not on offer any more', () => {
    expect(isStoredChartStale([SELF, CHILD], 'uuid-vanished')).toBe(true);
  });

  it('is false when it is still there', () => {
    expect(isStoredChartStale([SELF, CHILD], 'uuid-child')).toBe(false);
  });

  it('is false when nothing is stored', () => {
    expect(isStoredChartStale([SELF, CHILD], null)).toBe(false);
  });

  it('is false on an empty list', () => {
    // A load that has not happened yet — clearing here would throw away a good
    // choice on every refetch.
    expect(isStoredChartStale([], 'uuid-child')).toBe(false);
  });
});
