import { describe, expect, it } from 'vitest';
import { expiryStatus, todayIso } from './date-status';

const TODAY = '2026-09-04';

describe('expiryStatus', () => {
  it('says nothing about an open-ended or far-off date', () => {
    expect(expiryStatus('', TODAY)).toBeNull();
    expect(expiryStatus('2027-06-30', TODAY)).toBeNull();
  });

  it('flags a lapsed date as expired', () => {
    expect(expiryStatus('2026-09-03', TODAY)).toEqual({ label: 'Expired', tone: 'negative' });
    expect(expiryStatus('2019-01-01', TODAY)?.tone).toBe('negative');
  });

  it('treats the last valid day as urgent, not as already gone', () => {
    expect(expiryStatus(TODAY, TODAY)).toEqual({ label: 'Expires today', tone: 'negative' });
  });

  it('warns inside the notice period and counts the days', () => {
    expect(expiryStatus('2026-09-05', TODAY)).toEqual({
      label: 'Expires tomorrow',
      tone: 'warning',
    });
    expect(expiryStatus('2026-09-14', TODAY)).toEqual({
      label: 'Expires in 10 days',
      tone: 'warning',
    });
  });

  it('warns on the boundary day and falls silent the day after', () => {
    // 90 days from 2026-09-04 is 2026-12-03.
    expect(expiryStatus('2026-12-03', TODAY)?.tone).toBe('warning');
    expect(expiryStatus('2026-12-04', TODAY)).toBeNull();
  });

  it('counts calendar days rather than instants, so a month boundary is exact', () => {
    expect(expiryStatus('2026-10-04', '2026-09-04')?.label).toBe('Expires in 30 days');
    // Across a leap day, which a fixed 365-day arithmetic would slip by one.
    expect(expiryStatus('2028-03-01', '2028-02-28')?.label).toBe('Expires in 2 days');
  });

  it('ignores a datetime tail and rejects anything that is not a date', () => {
    expect(expiryStatus('2026-09-05T23:59:00Z', TODAY)?.label).toBe('Expires tomorrow');
    expect(expiryStatus('not-a-date', TODAY)).toBeNull();
  });

  it('formats today as a plain ISO date in local time', () => {
    expect(todayIso(new Date(2026, 8, 4))).toBe('2026-09-04');
    // Late local evening must not roll forward into tomorrow.
    expect(todayIso(new Date(2026, 0, 1, 23, 30))).toBe('2026-01-01');
  });
});
