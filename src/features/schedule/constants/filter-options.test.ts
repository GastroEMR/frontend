import { describe, expect, it } from 'vitest';
import { scheduleFiltersToParams } from '../data/schedule-view-params';
import { clearedFilters, emptyFilters } from './filter-options';

describe('clearedFilters', () => {
  it('empties every list, hidden fields included, blanks the dates and keeps the time zone', () => {
    const applied = { ...emptyFilters, providers: ['p1'], statuses: ['s1'], timezone: 'America/Chicago', from: '2026-12-01', to: '2026-12-31' };
    expect(clearedFilters(applied)).toEqual({ ...emptyFilters, timezone: 'America/Chicago', from: '', to: '' });
  });

  it('gives the URL writer lists it can write, so Clear no longer throws', () => {
    const params = scheduleFiltersToParams(clearedFilters({ ...emptyFilters, providers: ['p1'] }), new URLSearchParams('provider=p1&date=2026-12-14'));
    expect(params.toString()).toBe('date=2026-12-14');
  });
});
