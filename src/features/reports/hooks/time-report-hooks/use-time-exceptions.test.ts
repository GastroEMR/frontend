import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import type { TimeExceptionPattern } from '../../../../sdk/schemas';
import { countsByGroup, exceptionFilterCount, exceptionParams, type ExceptionFilters } from './use-time-exceptions';

const base: ExceptionFilters = { period: 'last_30', from: null, to: null, employee: null, kinds: [] };
const range = { from: dayjs('2026-11-01T00:00:00'), to: dayjs('2026-11-08T00:00:00') };

describe('time exception filters', () => {
  it('counts only what differs from the last-30-days default', () => {
    expect(exceptionFilterCount(base)).toBe(0);
    expect(exceptionFilterCount({ ...base, employee: 'u1', kinds: ['long_shift', 'no_activity'] })).toBe(2);
  });

  it('sends the range always and the employee and types only when picked', () => {
    expect(exceptionParams(base, range)).toEqual({ since: range.from.toISOString(), until: range.to.toISOString() });
    expect(exceptionParams({ ...base, employee: 'u1', kinds: ['missed_clock_in', 'missed_clock_out'] }, range)).toMatchObject({
      user: 'u1',
      kind: 'missed_clock_in,missed_clock_out',
    });
  });

  it('sums each pattern count across employees for the tiles', () => {
    const row = (missed: number, idle: number): TimeExceptionPattern => ({
      employee: { uuid: String(missed), full_name: 'x' }, missed_punches: missed, long_shifts: 1, no_activity: idle, repeated: [],
    });
    expect(countsByGroup([row(2, 1), row(3, 0)]).map((tile) => tile.value)).toEqual([5, 2, 1]);
  });
});
