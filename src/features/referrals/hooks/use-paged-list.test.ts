import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { NO_RANGE, isReversed, rangeParams } from './use-paged-list';

describe('rangeParams', () => {
  it('sends only the ends that are set, as plain dates', () => {
    expect(rangeParams(NO_RANGE, 'received')).toEqual({});
    expect(rangeParams({ from: dayjs('2026-09-01T15:00'), to: null }, 'received')).toEqual({ received_from: '2026-09-01' });
    expect(rangeParams({ from: dayjs('2026-09-01'), to: dayjs('2026-09-30') }, 'sent')).toEqual({
      sent_from: '2026-09-01',
      sent_to: '2026-09-30',
    });
  });

  it('never sends a From after To, and says so', () => {
    const reversed = { from: dayjs('2026-10-12'), to: dayjs('2026-10-01') };
    expect(isReversed(reversed)).toBe(true);
    expect(rangeParams(reversed, 'received')).toEqual({});
    expect(isReversed({ from: dayjs('2026-10-01'), to: dayjs('2026-10-01') })).toBe(false);
  });
});
