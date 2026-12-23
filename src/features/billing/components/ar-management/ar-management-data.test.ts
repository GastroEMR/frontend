import { describe, expect, it } from 'vitest';
import { passesFilters } from '../billing-format';
import { summaryRows, toArRow, totalsRow } from './ar-management-data';

describe('AR rows from the API', () => {
  it('turns decimal strings into numbers, keeping the column order', () => {
    expect(toArRow({ uuid: 'u1', account_id: '100002', name: 'Priya Raman', buckets: ['100.00', '50.00', '0.00', '0.00', '0.00'], total: '150.00' }))
      .toEqual({ id: 'u1', accountId: '100002', name: 'Priya Raman', buckets: [100, 50, 0, 0, 0], total: 150 });
  });

  it('pins the whole-set totals, or zeros before the first answer', () => {
    expect(totalsRow({ buckets: ['1.00', '2.00', '0', '0', '0'], total: '3.00' }, 5)).toMatchObject({ id: 'total', buckets: [1, 2, 0, 0, 0], total: 3 });
    expect(totalsRow(undefined, 5).buckets).toEqual([0, 0, 0, 0, 0]);
  });

  it('splits the summary into the two chart series with the API labels', () => {
    const { labels, patient, insurance } = summaryRows({
      as_of: '2026-08-13', width: 30,
      buckets: [{ label: '0-30 Days', patient: '10.00', insurance: '20.00' }, { label: '120+ Days', patient: '0.00', insurance: '5.00' }],
      totals: { patient: '10.00', insurance: '25.00' },
    });
    expect(labels).toEqual(['0-30 Days', '120+ Days']);
    expect([patient.buckets, insurance.buckets, insurance.total]).toEqual([[10, 0], [20, 5], 25]);
  });
});

describe('passesFilters', () => {
  it('treats an unanswered question as any, and an answered one as one-of', () => {
    expect(passesFilters({}, { payer: 'Medica' })).toBe(true);
    expect(passesFilters({ payer: [] }, { payer: 'Medica' })).toBe(true);
    expect(passesFilters({ payer: ['Medica', 'Humana'] }, { payer: 'Medica' })).toBe(true);
    expect(passesFilters({ payer: ['Humana'] }, { payer: 'Medica' })).toBe(false);
  });
});
