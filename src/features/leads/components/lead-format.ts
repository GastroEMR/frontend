import dayjs from '../../../lib/dayjs';
import { formatDate, formatDateTime } from '../../../lib/formatters';

/**
 * Lead-screen display formats. All three are the portal's shared formats
 * (`MM-DD-YYYY`, `MM-DD-YYYY hh:mm A`) under the names the lead screens use.
 */

/** 02-27-1992; em dash for empty/invalid. */
export const formatDob = formatDate;

/** 08-11-2026 */
export const formatLeadDate = formatDate;

/** 08-11-2026 10:32 AM */
export const formatLeadStamp = formatDateTime;

/** today / yesterday / N days ago — no relativeTime plugin, whole days only. */
export function relativeDays(iso: string): string {
  const days = dayjs().startOf('day').diff(dayjs(iso).startOf('day'), 'day');
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** "Other — moved abroad"; any other reason stands on its own. */
export function formatRejection(rejection: { reason: string; note?: string } | undefined): string {
  if (!rejection) return '—';
  return rejection.reason === 'Other' && rejection.note
    ? `Other — ${rejection.note}`
    : rejection.reason || '—';
}
