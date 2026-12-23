import { describe, expect, it } from 'vitest';
import { hasAny, isStale } from './use-permissions';

describe('hasAny', () => {
  const granted = ['leads.view_leads', 'chart.view_chart'];

  it('passes when nothing is required', () => {
    expect(hasAny([], undefined)).toBe(true);
  });

  it('checks one code', () => {
    expect(hasAny(granted, 'leads.view_leads')).toBe(true);
    expect(hasAny(granted, 'leads.reject_lead')).toBe(false);
  });

  it('passes on any one of several codes', () => {
    expect(hasAny(granted, ['reports.view_reports', 'chart.view_chart'])).toBe(true);
    expect(hasAny(granted, ['reports.view_reports', 'reports.view_own_time'])).toBe(false);
  });

  it('refuses an empty any-of list', () => {
    expect(hasAny(granted, [])).toBe(false);
  });
});

describe('isStale', () => {
  it('asks for auth/me only when the header names another permission set', () => {
    expect(isStale('9f3a1c2e', '9f3a1c2e')).toBe(false);
    expect(isStale('9f3a1c2e', '0b12aa31')).toBe(true);
    // A session written before permissions existed has no version at all.
    expect(isStale('9f3a1c2e', undefined)).toBe(true);
  });
});
