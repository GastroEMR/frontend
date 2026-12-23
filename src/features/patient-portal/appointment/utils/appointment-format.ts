import dayjs from '../../../../lib/dayjs';
import type { PortalCancellation } from '../../../../sdk/schemas';

/** "Today" / "Tomorrow" / "Upcoming" — how near an upcoming visit is, in the viewer's zone. */
export function nearnessLabel(startIso: string, now = dayjs()): string {
  const days = dayjs(startIso).startOf('day').diff(now.startOf('day'), 'day');
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return 'Upcoming';
}

type Policy = Pick<PortalCancellation, 'fee' | 'fee_kind' | 'window' | 'window_unit'>;

/** The fee as a patient reads it: "$50", or "100% of the visit fee". */
export function cancellationFeeLabel(policy: Policy): string {
  return cancellationFeeShort(policy) + (policy.fee_kind === 'amount' ? '' : ' of the visit fee');
}

/** The fee as it fits on a button: "$50" or "100%". */
export function cancellationFeeShort(policy: Policy): string {
  return policy.fee_kind === 'amount' ? `$${policy.fee}` : `${policy.fee}%`;
}

/** "24-hour" / "2-day" — the notice window as an adjective. */
export function noticeWindowLabel(policy: Policy): string {
  return `${policy.window}-${policy.window_unit === 'day' ? 'day' : 'hour'}`;
}

/** Whole hours until the visit starts, never negative. */
export function hoursUntil(startIso: string, now = dayjs()): number {
  return Math.max(0, dayjs(startIso).diff(now, 'hour'));
}

/** "24 hours" / "1 day" — the notice window as a length of time. */
export function noticeWindowDuration(policy: Policy): string {
  const unit = policy.window_unit === 'day' ? 'day' : 'hour';
  return `${policy.window} ${unit}${policy.window === 1 ? '' : 's'}`;
}
