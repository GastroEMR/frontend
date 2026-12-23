import dayjs, { type Dayjs, zonedDayjs } from '../../../lib/dayjs';
import { detectTimezone } from '../../../lib/timezones';
import type { WaitlistEntry } from '../../../sdk/schemas';

/** A wait-list window as the forms hold it: days and times on the app's clock ('' = no time). */
export interface WaitlistWindow {
  from: string; // YYYY-MM-DD
  to: string;
  start: string; // HH:mm
  end: string;
}

type StoredWindow = Pick<WaitlistEntry, 'available_from' | 'available_to' | 'preferred_start_time' | 'preferred_end_time'>;

/**
 * Form → API. The API stores UTC: the window as the instants it opens and closes (start of the
 * first day, end of the last, on the app's clock) and the hours as UTC times of day taken on the
 * first day — so 5–7 PM CST goes up as 23:00–01:00, the end the smaller time.
 */
export function windowToApi(window: WaitlistWindow, zone = detectTimezone()) {
  const local = zonedDayjs(zone);
  const utcTime = (time: string) => (time ? local(`${window.from}T${time}`).utc().format('HH:mm') : null);
  return {
    available_from: local(window.from).startOf('day').toISOString(),
    available_to: local(window.to).endOf('day').toISOString(),
    preferred_start_time: utcTime(window.start),
    preferred_end_time: utcTime(window.end),
  };
}

/**
 * API → form. Each UTC time is read on the window's first day, where it was converted
 * (the first moment at or after the window opens with that time of day), so it comes
 * back exactly as typed.
 */
export function windowFromApi(row: StoredWindow, zone = detectTimezone()): WaitlistWindow {
  const local = zonedDayjs(zone);
  const opens = dayjs.utc(row.available_from);
  const time = (utc?: string | null) => {
    if (!utc) return '';
    let moment = dayjs.utc(`${opens.format('YYYY-MM-DD')}T${utc.slice(0, 5)}`);
    if (moment.isBefore(opens)) moment = moment.add(1, 'day');
    return local(moment.toISOString()).format('HH:mm');
  };
  return {
    from: local(row.available_from).format('YYYY-MM-DD'),
    to: local(row.available_to).format('YYYY-MM-DD'),
    start: time(row.preferred_start_time),
    end: time(row.preferred_end_time),
  };
}

/** The slot the desk picked (stored as its UTC date and time), on the app's clock. */
export const pickedSlot = (date?: string | null, time?: string | null, zone = detectTimezone()): Dayjs | null =>
  date && time ? zonedDayjs(zone)(`${date}T${time.slice(0, 5)}Z`) : null;
