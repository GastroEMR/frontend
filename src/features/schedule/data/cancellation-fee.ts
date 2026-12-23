import dayjs from '../../../lib/dayjs';

/** The API's policy: every field is optional in the generated type, though the API always sends them. */
interface NoticePolicy {
  window?: number;
  window_unit?: string;
  fee?: number;
}

/**
 * Whether cancelling a visit now falls inside the practice's notice window ("within 24 hours of the appointment")
 * with a fee to charge. The same rule as the API's `late_fee_due`, which has the last word.
 */
export function cancellationFeeDue(startIso: string, policy: NoticePolicy, now = dayjs()): boolean {
  const window = policy.window ?? 0;
  const hours = policy.window_unit === 'day' ? window * 24 : window;
  return (policy.fee ?? 0) > 0 && dayjs(startIso).diff(now, 'hour', true) < hours;
}

/** "24 hours" / "2 days" — the window as the dialog's note says it. */
export const noticeWindowText = (policy: NoticePolicy) =>
  `${policy.window ?? 0} ${policy.window_unit === 'day' ? 'day' : 'hour'}${policy.window === 1 ? '' : 's'}`;
