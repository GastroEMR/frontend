import dayjs from '../../../lib/dayjs';
import { formatDate, formatDateTime } from '../../../lib/formatters';
import type { ReferralDirection } from '../types';

/** What the two directions are called on screen — named once, used everywhere. */
export const DIRECTION_LABEL: Record<ReferralDirection, string> = {
  in: 'Document In',
  out: 'Document Out',
};

/** First/last split for the initials avatar. */
export const splitName = (name: string) => {
  const [first, ...rest] = name.split(' ');
  return { first, last: rest.join(' ') };
};

/** "Today" / "Yesterday" beat a date when they apply; otherwise MM-DD-YYYY. */
export function whenLabel(iso: string, today = dayjs().format('YYYY-MM-DD')): string {
  const local = dayjs(iso);
  if (local.isSame(today, 'day')) return 'Today';
  if (dayjs(today).diff(local.startOf('day'), 'day') === 1) return 'Yesterday';
  return formatDate(iso);
}

/** "08-04-2026 03:02 PM" — the header's long form, in the portal's one format. */
export function longWhen(iso: string): string {
  const [date, time] = iso.split('T');
  return time ? formatDateTime(iso) : formatDate(date);
}
