import type { AppealStatusEnum, ClaimStatusEnum } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';

export const APPEAL_STATUS_LABEL: Record<AppealStatusEnum, string> = {
  draft: 'Draft',
  mailed: 'Mailed',
  withdrawn: 'Withdrawn',
};

/** Draft still to send, mailed waiting on the payer (the claims' "under appeal" yellow), withdrawn set aside. */
export const APPEAL_STATUS_TONE: Record<string, ChipTone> = {
  Draft: 'neutral',
  Mailed: 'yellow',
  Withdrawn: 'muted',
};

/** The payer turned these away: the worklist an appeal starts from. */
export const PAYER_REJECTED_STATUSES: readonly ClaimStatusEnum[] = ['rejected', 'denied'];

/** The tab's chips: what the payer refused, then the appeals by status. */
export const APPEAL_CHIPS = [
  { value: 'payer_rejected', label: 'Payer Rejected' },
  { value: 'all', label: 'All Appeals' },
  { value: 'draft', label: 'Draft' },
  { value: 'mailed', label: 'Mailed' },
  { value: 'withdrawn', label: 'Withdrawn' },
] as const;

export type AppealChip = (typeof APPEAL_CHIPS)[number]['value'];

/** The chip a `?status=` value names; anything else (none, stale, hand-typed) is Payer Rejected. */
export const appealChipOf = (param: string | null): AppealChip =>
  APPEAL_CHIPS.find((c) => c.value === param)?.value ?? 'payer_rejected';
