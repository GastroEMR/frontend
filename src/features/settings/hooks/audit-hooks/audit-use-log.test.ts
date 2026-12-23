import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import type { AuditRange } from '../../constants/audit-constants/audit-constants';
import {
  activeAuditFilterCount,
  auditListParams,
  auditRangeDays,
  EMPTY_AUDIT_FILTERS,
  toggleAuditFilter,
} from './audit-use-log';

const TODAY = dayjs('2026-12-17');
const days = (range: AuditRange) => auditRangeDays({ ...EMPTY_AUDIT_FILTERS, range }, TODAY);

describe('auditRangeDays', () => {
  it('counts each preset back from today, today included', () => {
    expect(days('today')).toEqual({ dateFrom: '2026-12-17', dateTo: '2026-12-17' });
    expect(days('7d')).toEqual({ dateFrom: '2026-12-11', dateTo: '2026-12-17' });
    expect(days('1m')).toEqual({ dateFrom: '2026-11-18', dateTo: '2026-12-17' });
    expect(days('6m')).toEqual({ dateFrom: '2026-06-18', dateTo: '2026-12-17' });
    // 365 whole days: inside the API's one-year limit.
    expect(days('1y')).toEqual({ dateFrom: '2025-12-18', dateTo: '2026-12-17' });
  });

  it('reads the picked dates only under Custom', () => {
    const picked = { ...EMPTY_AUDIT_FILTERS, dateFrom: '2026-03-01', dateTo: '' };
    expect(auditRangeDays({ ...picked, range: 'custom' }, TODAY)).toEqual({ dateFrom: '2026-03-01', dateTo: '' });
    expect(auditRangeDays({ ...picked, range: 'today' }, TODAY).dateFrom).toBe('2026-12-17');
  });
});

describe('auditListParams', () => {
  it('leaves empty groups and an unpicked range out and never sends a source', () => {
    const params = auditListParams('', EMPTY_AUDIT_FILTERS, TODAY);
    expect(Object.values(params).filter((value) => value !== undefined)).toEqual([]);
    expect(params).not.toHaveProperty('source');
  });

  it('sends a preset as its local day bounds', () => {
    expect(auditListParams('', { ...EMPTY_AUDIT_FILTERS, range: '1y' }, TODAY)).toMatchObject({
      date_from: dayjs('2025-12-18').startOf('day').toISOString(),
      date_to: dayjs('2026-12-17').endOf('day').toISOString(),
    });
  });

  it('sends no dates for Custom left blank: the API reads the last year itself', () => {
    const params = auditListParams('', { ...EMPTY_AUDIT_FILTERS, range: 'custom' }, TODAY);
    expect(params).not.toHaveProperty('date_from');
    expect(params).not.toHaveProperty('date_to');
  });

  it('CSV-joins each group and sends the dates as local day bounds', () => {
    expect(
      auditListParams('ada', {
        categories: ['phi-read', 'export'],
        outcomes: ['failure'],
        users: ['u1'],
        patients: [{ key: 'p1', value: 'Pat Lee — MRN 1' }, { key: 'p2', value: 'Ann Roe — MRN 2' }],
        events: [{ key: 'Login', value: 'Login' }],
        range: 'custom',
        dateFrom: '2026-09-01',
        dateTo: '2026-09-16',
      }),
    ).toEqual({
      search: 'ada',
      category: 'phi-read,export',
      outcome: 'failure',
      user: 'u1',
      patient: 'p1,p2',
      event: 'Login',
      // KAN-1728: instants of the browser's own midnight and end of day.
      date_from: dayjs('2026-09-01').startOf('day').toISOString(),
      date_to: dayjs('2026-09-16').endOf('day').toISOString(),
    });
  });
});

describe('activeAuditFilterCount', () => {
  it('counts every checked value and each set date once', () => {
    expect(activeAuditFilterCount(EMPTY_AUDIT_FILTERS)).toBe(0);
    expect(
      activeAuditFilterCount({
        ...EMPTY_AUDIT_FILTERS,
        categories: ['auth', 'admin'],
        users: ['u1'],
        range: 'custom',
        dateFrom: '2026-09-01',
      }),
    ).toBe(4);
  });

  it('counts a picked preset once', () => {
    expect(activeAuditFilterCount({ ...EMPTY_AUDIT_FILTERS, range: '1y' })).toBe(1);
  });
});

describe('toggleAuditFilter', () => {
  it('adds a value, then removes it, without touching other groups', () => {
    const on = toggleAuditFilter({ ...EMPTY_AUDIT_FILTERS, users: ['u1'] }, 'outcomes', 'failure');
    expect(on.outcomes).toEqual(['failure']);
    expect(on.users).toEqual(['u1']);
    expect(toggleAuditFilter(on, 'outcomes', 'failure').outcomes).toEqual([]);
  });
});
