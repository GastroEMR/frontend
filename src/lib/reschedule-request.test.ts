import { describe, expect, it } from 'vitest';
import { rescheduleDaysLabel, rescheduleTimesLabel, zoneName } from './reschedule-request';

describe('reschedule request labels', () => {
  it('names a range, a single day, and a range across years', () => {
    expect(rescheduleDaysLabel({ from_date: '2026-10-20', to_date: '2026-10-27' })).toBe('10-20-2026 – 10-27-2026');
    expect(rescheduleDaysLabel({ from_date: '2026-10-20', to_date: '2026-10-20' })).toBe('10-20-2026');
    expect(rescheduleDaysLabel({ from_date: '2026-12-28', to_date: '2027-01-04' })).toBe('12-28-2026 – 01-04-2027');
  });

  it('reads the window on the patient\'s clock', () => {
    expect(rescheduleTimesLabel({ start_time: '09:00', end_time: '13:30', timezone: 'America/Los_Angeles' }))
      .toBe('09:00 AM – 01:30 PM (Los Angeles)');
    expect(zoneName('UTC')).toBe('UTC');
  });
});
