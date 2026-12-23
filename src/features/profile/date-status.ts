import dayjs from '../../lib/dayjs';
import type { ChipTone } from '../settings';

/** How close to its end date something is, when that is worth saying. */
export interface ExpiryStatus {
  label: string;
  tone: ChipTone;
}

/**
 * How long before an end date is worth warning about.
 *
 * Ninety days because that is roughly what re-credentialing and a state licence
 * renewal actually take — a warning that arrives a fortnight before expiry is
 * a warning nobody can act on.
 */
export const EXPIRY_WARNING_DAYS = 90;

/** Whole days between two `YYYY-MM-DD` dates, ignoring time zones entirely. */
function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/** Today as `YYYY-MM-DD`, on the app's clock (APP_TIMEZONE: Central unless .env says otherwise). */
export function todayIso(now: Date = new Date()): string {
  return dayjs(now).format('YYYY-MM-DD');
}

/**
 * What to say about an end date, or `null` when there is nothing to say.
 *
 * The point of storing a licence's or a credential's end date is that somebody
 * finds out before it lapses — an expired licence is the commonest reason a
 * qualified provider stops being billable, and a date printed plainly among
 * thirty other dates is not how anyone notices.
 *
 * Compared as calendar dates rather than instants: a licence expiring today
 * expires at the end of today wherever the reader is, and `Date.parse` on a
 * bare `YYYY-MM-DD` would make that yesterday for anyone west of UTC.
 */
export function expiryStatus(endDate: string, today: string = todayIso()): ExpiryStatus | null {
  // No end date is an open-ended licence, not a missing one.
  if (!endDate) return null;

  const iso = endDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;

  const days = daysBetween(today, iso);

  if (days < 0) return { label: 'Expired', tone: 'negative' };
  if (days === 0) return { label: 'Expires today', tone: 'negative' };
  if (days > EXPIRY_WARNING_DAYS) return null;

  return {
    label: days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`,
    tone: 'warning',
  };
}
