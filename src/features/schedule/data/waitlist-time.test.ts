import { describe, expect, it } from 'vitest';
import { pickedSlot, windowFromApi, windowToApi } from './waitlist-time';

const typed = { from: '2026-11-04', to: '2026-11-06', start: '17:00', end: '19:30' };

describe('wait-list times in UTC', () => {
  it('sends the window as UTC instants and the hours as UTC times, wrapping midnight', () => {
    expect(windowToApi(typed, 'America/Chicago')).toEqual({
      available_from: '2026-11-04T06:00:00.000Z',
      available_to: '2026-11-07T05:59:59.999Z',
      preferred_start_time: '23:00',
      preferred_end_time: '01:30',
    });
  });

  it('reads them back exactly as typed, on any clock they were typed on', () => {
    for (const zone of ['America/Chicago', 'Asia/Kolkata', 'UTC']) {
      expect(windowFromApi(windowToApi(typed, zone), zone)).toEqual(typed);
    }
    expect(windowFromApi(windowToApi({ ...typed, start: '', end: '' }, 'America/Chicago'), 'America/Chicago'))
      .toEqual({ ...typed, start: '', end: '' });
  });

  it('keeps the wall-clock hours across a daylight-saving change in the window', () => {
    const fall = { from: '2026-10-30', to: '2026-11-03', start: '09:00', end: '12:00' }; // CDT → CST on Nov 1
    expect(windowFromApi(windowToApi(fall, 'America/Chicago'), 'America/Chicago')).toEqual(fall);
  });

  it('shows a picked slot (UTC date + time) on the app clock', () => {
    expect(pickedSlot('2026-11-04', '23:00:00', 'America/Chicago')?.format('YYYY-MM-DD h:mm A')).toBe('2026-11-04 5:00 PM');
    expect(pickedSlot(null, '23:00', 'America/Chicago')).toBeNull();
  });
});
