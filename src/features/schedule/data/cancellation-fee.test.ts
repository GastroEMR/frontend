import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import { cancellationFeeDue, noticeWindowText } from './cancellation-fee';

const now = dayjs('2026-11-24T10:00:00');
const policy = { window: 24, window_unit: 'hour', fee: 50 };

describe('cancellationFeeDue', () => {
  it('is due inside the notice window and not outside it', () => {
    expect(cancellationFeeDue('2026-11-24T18:00:00', policy, now)).toBe(true);
    expect(cancellationFeeDue('2026-11-25T09:59:00', policy, now)).toBe(true);
    expect(cancellationFeeDue('2026-11-25T10:00:00', policy, now)).toBe(false);
    expect(cancellationFeeDue('2026-11-30T10:00:00', policy, now)).toBe(false);
  });

  it('counts a visit already under way as late', () => {
    expect(cancellationFeeDue('2026-11-24T09:00:00', policy, now)).toBe(true);
  });

  it('reads a window in days, and a policy with no fee never charges', () => {
    expect(cancellationFeeDue('2026-11-26T09:00:00', { ...policy, window: 2, window_unit: 'day' }, now)).toBe(true);
    expect(cancellationFeeDue('2026-11-24T11:00:00', { ...policy, fee: 0 }, now)).toBe(false);
  });
});

describe('noticeWindowText', () => {
  it('pluralises', () => {
    expect(noticeWindowText(policy)).toBe('24 hours');
    expect(noticeWindowText({ ...policy, window: 1, window_unit: 'day' })).toBe('1 day');
  });
});
