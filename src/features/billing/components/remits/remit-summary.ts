import type { RemitAdjustment, RemitClaim, RemitDetail } from '../../../../sdk/schemas';

/** The ERA's claim status for a denial (835 CLP02). */
export const DENIED_STATUS = '4';

/** CARC group codes, as a biller says them. */
export const GROUP_LABEL: Record<string, string> = {
  CO: 'Contractual', PR: 'Patient responsibility', OA: 'Other adjustment', PI: 'Payer initiated', CR: 'Correction',
};

/**
 * The CARCs a biller meets most, in plain words; a code not listed shows bare. `denial` mirrors the API's
 * `posting.DENIAL_CARCS` for display only — what posts as a denial is decided there.
 */
export const CARC: Record<string, { label: string; denial?: boolean }> = {
  1: { label: 'Deductible' },
  2: { label: 'Coinsurance' },
  3: { label: 'Copay' },
  4: { label: 'Modifier inconsistent with procedure', denial: true },
  11: { label: 'Diagnosis inconsistent with procedure', denial: true },
  16: { label: 'Missing information', denial: true },
  18: { label: 'Duplicate claim', denial: true },
  22: { label: 'Another payer is primary', denial: true },
  23: { label: 'Prior payer already adjudicated' },
  27: { label: 'Coverage terminated', denial: true },
  29: { label: 'Timely filing limit passed', denial: true },
  45: { label: 'Above the fee schedule' },
  50: { label: 'Not medically necessary', denial: true },
  59: { label: 'Multiple procedure reduction' },
  96: { label: 'Non-covered charge', denial: true },
  97: { label: 'Bundled into another service' },
  109: { label: 'Not covered by this payer', denial: true },
  119: { label: 'Benefit maximum reached', denial: true },
  197: { label: 'Precertification absent', denial: true },
  204: { label: 'Not covered by the benefit plan', denial: true },
  253: { label: 'Sequestration' },
};

/** Not a write-off: a denial CARC, or anything but PR on a claim the payer denied. */
export const isDenial = (adjustment: RemitAdjustment, claimDenied: boolean) =>
  adjustment.group !== 'PR' && (claimDenied || !!CARC[adjustment.code]?.denial);

const cents = (value: string) => Math.round(Number(value) * 100);
const dollars = (values: number[]) => values.reduce((total, value) => total + value, 0) / 100;

/** Every adjustment on the claim: its lines' first, then the claim-level ones. */
export const adjustmentsOf = (rc: RemitClaim) => [...rc.lines.flatMap((line) => line.adjustments), ...rc.claim_adjustments];

export interface Totals {
  charge: number;
  allowed: number;
  paid: number;
  /** Contract write-offs (CO 45 and the like). */
  adjusted: number;
  patient: number;
  /** Left open on the claim for a correction or an appeal. */
  denied: number;
}

/** Totals over a set of adjustments plus the figures they sit beside; in cents underneath, so no float drift. */
function totalsOf(charge: string[], allowed: string[], paid: string[], adjustments: RemitAdjustment[], claimDenied: boolean): Totals {
  const of = (keep: (a: RemitAdjustment) => boolean) => dollars(adjustments.filter(keep).map((a) => cents(a.amount)));
  return {
    charge: dollars(charge.map(cents)),
    allowed: dollars(allowed.map(cents)),
    paid: dollars(paid.map(cents)),
    adjusted: of((a) => a.group !== 'PR' && !isDenial(a, claimDenied)),
    patient: of((a) => a.group === 'PR'),
    denied: of((a) => isDenial(a, claimDenied)),
  };
}

export const lineTotals = (line: RemitClaim['lines'][number], claimDenied: boolean) =>
  totalsOf([line.charge], [line.allowed], [line.paid], [...line.adjustments], claimDenied);

export const claimTotals = (rc: RemitClaim) =>
  totalsOf([rc.total_charge], rc.lines.map((line) => line.allowed), [rc.total_paid], adjustmentsOf(rc), rc.status_code === DENIED_STATUS);

/** The whole remit: its money, whether the check balances to its claims, and how far posting has got. */
export function remitSummary(remit: RemitDetail) {
  const claims = remit.claims.map(claimTotals);
  const sum = (key: keyof Totals) => dollars(claims.map((totals) => Math.round(totals[key] * 100)));
  const paid = sum('paid');
  return {
    charge: sum('charge'),
    paid,
    adjusted: sum('adjusted'),
    patient: sum('patient'),
    denied: sum('denied'),
    /** Check amount − what the claims paid: a provider-level adjustment (PLB) when not zero. */
    offBy: (cents(remit.paid_amount) - Math.round(paid * 100)) / 100,
    count: remit.claims.length,
    posted: remit.claims.filter((rc) => rc.posted_at).length,
    /** The server's flag alone (as `review_count`): a claim we never sent is flagged when it arrives, and Mark reviewed clears it. */
    review: remit.claims.filter((rc) => rc.needs_review).length,
  };
}

export type ClaimTab = 'all' | 'to_post' | 'review' | 'denied' | 'posted';

export const inTab = (rc: RemitClaim, tab: ClaimTab) => {
  switch (tab) {
    case 'to_post': return !!rc.claim && !rc.posted_at;
    case 'review': return rc.needs_review;
    case 'denied': return rc.status_code === DENIED_STATUS;
    case 'posted': return !!rc.posted_at;
    default: return true;
  }
};

/** An account number shows its last four only; routing numbers are public and show whole. */
export const maskAccount = (value: string) => (value ? `•••• ${value.slice(-4)}` : '');
