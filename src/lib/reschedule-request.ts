import dayjs from './dayjs';
import type { RescheduleRequestDetail } from '../sdk/schemas';
import { DATE_FORMAT } from './formatters';

const clock = (hhmm: string) => dayjs(`2000-01-01T${hhmm}`).format('hh:mm A');

/** "America/Los_Angeles" → "Los Angeles". */
export const zoneName = (zone: string) => (zone.split('/').pop() ?? zone).replace(/_/g, ' ');

/** The days a patient asked for: "10-20-2026 – 10-27-2026", or one day alone. */
export function rescheduleDaysLabel(request: Pick<RescheduleRequestDetail, 'from_date' | 'to_date'>): string {
  const from = dayjs(request.from_date);
  const to = dayjs(request.to_date);
  if (from.isSame(to, 'day')) return from.format(DATE_FORMAT);
  return `${from.format(DATE_FORMAT)} – ${to.format(DATE_FORMAT)}`;
}

/** The part of the day, on the patient's clock: "09:00 AM – 12:00 PM (Los Angeles)". */
export function rescheduleTimesLabel(request: Pick<RescheduleRequestDetail, 'start_time' | 'end_time' | 'timezone'>): string {
  return `${clock(request.start_time)} – ${clock(request.end_time)} (${zoneName(request.timezone)})`;
}

/** Both on one line, for a card. */
export const rescheduleWindowLabel = (request: RescheduleRequestDetail) =>
  `${rescheduleDaysLabel(request)} · ${rescheduleTimesLabel(request)}`;
