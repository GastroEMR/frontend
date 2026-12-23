import dayjs from '../../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import {
  cancellationFeeLabel, cancellationFeeShort, hoursUntil, nearnessLabel, noticeWindowDuration, noticeWindowLabel,
} from './appointment-format';

describe('nearnessLabel', () => {
  const now = dayjs('2026-09-28T23:30:00');
  it('counts calendar days, not 24-hour spans', () => {
    expect(nearnessLabel('2026-09-28T23:45:00', now)).toBe('Today');
    expect(nearnessLabel('2026-09-29T00:15:00', now)).toBe('Tomorrow');
    expect(nearnessLabel('2026-10-02T09:00:00', now)).toBe('Upcoming');
  });
});

describe('cancellation policy labels', () => {
  const flat = { fee: 50, fee_kind: 'amount', window: 24, window_unit: 'hour' } as const;
  const percent = { fee: 100, fee_kind: 'percent', window: 2, window_unit: 'day' } as const;

  it('reads a flat fee as dollars and a percent fee against the visit fee', () => {
    expect(cancellationFeeLabel(flat)).toBe('$50');
    expect(cancellationFeeLabel(percent)).toBe('100% of the visit fee');
    expect(cancellationFeeShort(percent)).toBe('100%');
  });

  it('names the window as an adjective', () => {
    expect(noticeWindowLabel(flat)).toBe('24-hour');
    expect(noticeWindowLabel(percent)).toBe('2-day');
    expect(noticeWindowDuration(flat)).toBe('24 hours');
    expect(noticeWindowDuration({ ...percent, window: 1 })).toBe('1 day');
  });

  it('counts whole hours to the start and never goes below zero', () => {
    const now = dayjs('2026-09-24T12:00:00Z');
    expect(hoursUntil('2026-09-24T14:30:00Z', now)).toBe(2);
    expect(hoursUntil('2026-09-24T11:00:00Z', now)).toBe(0);
  });
});
