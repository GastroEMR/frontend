import { describe, expect, it } from 'vitest';
import type { AvailabilityDateRange } from '../../types';
import { describeDateOverride, WEEKDAYS } from './availability-constants';

// 09-22-2026 to 09-30-2026, Mon–Thu 9–5 — the ticket's setup.
const range: AvailabilityDateRange = {
  id: 'r1',
  startDate: '2026-09-22',
  endDate: '2026-09-30',
  days: WEEKDAYS.map(({ id }) => ({
    day: id,
    enabled: ['monday', 'tuesday', 'wednesday', 'thursday'].includes(id),
    slots: [{ id: `${id}-1`, startTime: '09:00', endTime: '17:00', locationId: '', appointmentTypeIds: [] }],
  })),
};

describe('describeDateOverride', () => {
  it('names the weekly hours a covered weekday replaces', () => {
    expect(describeDateOverride([range], '2026-09-24')).toBe(
      'Replaces the weekly hours for Thursday (09:00 AM – 05:00 PM) on this date.',
    );
  });

  it('calls a date on an unworked weekday inside the range an addition', () => {
    expect(describeDateOverride([range], '2026-09-26')).toMatch(/^No weekly hours/);
  });

  it('calls a date outside every range an addition', () => {
    expect(describeDateOverride([range], '2026-12-25')).toMatch(/^No weekly hours/);
  });
});
