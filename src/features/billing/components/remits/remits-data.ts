import type { MatchMethodEnum, RemitList, RemitOutcomeEnum, RemitSourceEnum, RemitStatusEnum } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';

export const REMIT_SOURCE_LABEL: Record<RemitSourceEnum, string> = {
  clearinghouse: 'Clearing House',
  edi_upload: 'EDI Upload',
  manual: 'Manual Entry',
};

export const REMIT_STATUS_LABEL: Record<RemitStatusEnum, string> = {
  not_posted: 'Not Posted',
  partially_posted: 'Partially Posted',
  posted: 'Posted',
};

/** The chips over Remits; Denied is any remit on which the payer denied a claim. */
export const REMIT_OUTCOME_LABEL: Record<RemitOutcomeEnum, string> = { paid: 'Paid', denied: 'Denied' };

export const REMIT_OUTCOME_TONE: Record<string, ChipTone> = { Paid: 'success', Denied: 'critical' };

export const REMIT_SOURCE_TONE: Record<string, ChipTone> = {
  'EDI Upload': 'info', 'Clearing House': 'neutral', 'Manual Entry': 'muted',
};

export const REMIT_STATUS_TONE: Record<string, ChipTone> = {
  'Not Posted': 'caution', 'Partially Posted': 'info', Posted: 'success',
};

/** The ERA's payment method code (BPR04) as a biller says it. */
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  ACH: 'EFT',
  BOP: 'EFT',
  CHK: 'Cheque',
  FWT: 'Wire',
  NON: 'No Payment',
};

/** How a remit claim was tied to ours. */
export const MATCH_METHOD_LABEL: Record<MatchMethodEnum, string> = {
  charge_id: 'Charge ID',
  pcn: 'Claim number',
  member_dos: 'Member + DOS',
  manual: 'By hand',
  none: 'No match',
};

export interface Remit {
  id: string;
  controlNumber: string;
  /** When Claim.MD received the ERA. */
  eraDate: string | null;
  checkEft: string;
  /** Not every remit records how it was paid — empty shows a dash. */
  paymentMethod: string;
  paymentDate: string | null;
  payer: string;
  /** Whose EOB it is: each patient on it, our claim's patient once matched. */
  patients: readonly string[];
  amount: number;
  source: string;
  status: string;
  outcome: RemitOutcomeEnum;
  /** Delete is offered: added here (keyed in or read from an 835) and nothing posted yet. */
  canDelete: boolean;
  /** Our claim the payer denied, which the row's Appeal opens; null when none is matched. */
  deniedClaim: string | null;
  claimCount: number;
  /** Claims inside it flagged for a person (unmatched, reversal, other adjustment). */
  reviewCount: number;
}

/**
 * The number a remit is known by. Claim.MD's ERA id when it came from the clearing house; an uploaded 835 or a
 * keyed EOB has none, so its own trace / ERA number (kept in `check_number`) stands in — never blank.
 */
export const eraControlNumber = (remit: { claimmd_era_id?: string | null; check_number?: string | null }): string =>
  remit.claimmd_era_id || remit.check_number || '';

/** One API remit as the Remits table reads it. */
export const toRemitRow = (remit: RemitList): Remit => ({
  id: remit.uuid,
  controlNumber: eraControlNumber(remit),
  eraDate: remit.received_at,
  checkEft: remit.check_number,
  paymentMethod: PAYMENT_METHOD_LABEL[remit.payment_method] ?? remit.payment_method,
  paymentDate: remit.paid_date,
  payer: remit.payer_name,
  patients: remit.patients,
  amount: Number(remit.paid_amount),
  source: REMIT_SOURCE_LABEL[remit.source] ?? remit.source,
  status: REMIT_STATUS_LABEL[remit.status] ?? remit.status,
  outcome: remit.outcome,
  canDelete: remit.can_delete,
  deniedClaim: remit.denied_claim,
  claimCount: remit.claim_count,
  reviewCount: remit.review_count,
});
