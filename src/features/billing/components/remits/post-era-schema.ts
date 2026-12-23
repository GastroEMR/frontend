import { z } from 'zod';
import { msg, text } from '../../../../lib/field-schemas';
import { formatDate } from '../../../../lib/formatters';
import type { ClaimPatientPolicy, RemitClaim, RemitClaimPost } from '../../../../sdk/schemas';

export const WRITE_OFF_REASON = 'Write-off Reason';

/** Post ERA: the ERA posts as the payer sent it; the one choice is what happens to the patient's share. */
export const postEraSchema = z
  .object({
    patientResponsibility: z.enum(['bill', 'write_off', 'secondary']),
    note: text(WRITE_OFF_REASON, 200),
  })
  .superRefine((values, ctx) => {
    if (values.patientResponsibility === 'write_off' && !values.note.trim()) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: msg.required(WRITE_OFF_REASON) });
    }
  });

export type PostEraValues = z.infer<typeof postEraSchema>;

/** A patient with a secondary on file goes to it by default — the patient is billed only once the last payer answers. */
export const emptyPostEra = (hasSecondary = false): PostEraValues => ({ patientResponsibility: hasSecondary ? 'secondary' : 'bill', note: '' });

/**
 * Denials that say "not this payer" (no authorization from it, CO-197; coverage it does not give or had lapsed;
 * another payer's to pay). Processed with the secondary, they go to it with the primary's adjustments instead of
 * waiting for a correction or appeal. Mirrors the API's `posting.SECONDARY_CARCS`.
 */
export const SECONDARY_CARCS = new Set(['22', '27', '96', '109', '197', '198', '200', '204']);

/**
 * What the post leaves on the claim, from the ERA's own figures: patient
 * responsibility is every PR adjustment (moved into the write-off when written
 * off), the write-off every other group, the balance what remains of the charge.
 * Processed with the secondary, a "not this payer" denial goes to the secondary
 * too (`toSecondary`), not into the write-off.
 */
export function postEraTotals(rc: RemitClaim, patientResponsibility: PostEraValues['patientResponsibility']) {
  const adjustments = [...rc.lines.flatMap((line) => line.adjustments), ...rc.claim_adjustments];
  const total = (keep: (a: (typeof adjustments)[number]) => boolean) => adjustments.filter(keep).reduce((sum, a) => sum + Number(a.amount), 0);
  const share = total((a) => a.group === 'PR');
  const denied = total((a) => a.group !== 'PR' && SECONDARY_CARCS.has(a.code));
  const other = total((a) => a.group !== 'PR');
  const writtenOff = patientResponsibility === 'write_off';
  const forwarded = patientResponsibility === 'secondary' ? denied : 0;
  const charge = rc.lines.reduce((sum, line) => sum + Number(line.charge), 0);
  const paid = rc.lines.reduce((sum, line) => sum + Number(line.paid), 0);
  return {
    charge,
    allowed: rc.lines.reduce((sum, line) => sum + Number(line.allowed), 0),
    paid,
    writeOff: other - forwarded + (writtenOff ? share : 0),
    patientResponsibility: writtenOff ? 0 : share,
    /** Processed with the secondary: the PR amount plus the "not this payer" denials. */
    toSecondary: share + denied,
    balance: charge - paid - other - share,
  };
}

/**
 * Whether the post leaves anything to decide: a patient share, or (with a secondary on file) a "not this payer"
 * denial such as CO-197 to send on. Paid completely, or only written off by the payer, it does not.
 */
export const hasPatientShare = (rc: RemitClaim, withSecondary = false) => {
  const totals = postEraTotals(rc, 'secondary');
  return (withSecondary ? totals.toSecondary : totals.patientResponsibility) >= 0.005;
};

/** The POST `remits/<uuid>/claims/<claim_uuid>/post/` body. */
export const toRemitClaimPost = (values: PostEraValues, useCredit?: boolean): RemitClaimPost => ({
  patient_responsibility: values.patientResponsibility,
  note: values.patientResponsibility === 'write_off' ? values.note.trim() : '',
  // Post ERA's credit prompt answer. Left out when the biller was not asked (no prompt shown, or Post Remit):
  // the API then lets the visit's check-in copay pay the patient's invoice.
  ...(values.patientResponsibility === 'bill' && useCredit !== undefined && { use_credit: useCredit }),
});

/**
 * Why Process with Secondary cannot be used for a claim of service date `dos` (YYYY-MM-DD), from the patient's
 * policies — the API's `policy_on` rule: a SECONDARY policy naming a payer and in force on the DOS (an open start
 * or end counts). `undefined` when one is in force.
 */
const isSecondary = (policy: ClaimPatientPolicy) => policy.coverage_order.toUpperCase() === 'SECONDARY';
const inForce = (policy: ClaimPatientPolicy, dos: string) =>
  (!policy.effective_start || policy.effective_start <= dos) && (!policy.effective_end || policy.effective_end >= dos);

/** The secondary policy the claim goes to: in force on the DOS and naming a payer (the API's `policy_on`). */
export const secondaryPolicyOn = (policies: readonly ClaimPatientPolicy[], dos: string) =>
  policies.find((policy) => isSecondary(policy) && policy.payer_name && inForce(policy, dos));

export function secondaryGap(policies: readonly ClaimPatientPolicy[], dos: string): string | undefined {
  const secondaries = policies.filter(isSecondary);
  const on = formatDate(dos);
  if (!secondaries.length) return `No secondary insurance on file for this patient. Add one (in force on ${on}) to send the balance to it.`;
  if (secondaryPolicyOn(policies, dos)) return undefined;
  const policy = secondaries[0];
  const name = policy.payer_name || 'The secondary insurance';
  if (!policy.payer_name) return 'The secondary insurance has no payer selected. Pick its payer from the list to send the balance to it.';
  if (policy.effective_start && policy.effective_start > dos)
    return `${name} (secondary) starts ${formatDate(policy.effective_start)}, after the service date ${on}. Correct its effective dates to send the balance to it.`;
  return `${name} (secondary) ended ${formatDate(policy.effective_end)}, before the service date ${on}. Correct its effective dates to send the balance to it.`;
}

/**
 * What Post ERA says about the secondary claim its post built: the API scrubbed it and sent it to Claim.MD when clean.
 * `status` is the remit claim's `secondary_claim_status` (null: none was built). `ok` false is shown as an error.
 */
export function secondaryOutcome(status: string | null | undefined, payer: string): { ok: boolean; message: string } {
  switch (status) {
    case null: case undefined: case '':
      return { ok: true, message: `No secondary claim was created: nothing is left for ${payer}, or the claim needs review.` };
    case 'submitted': case 'resubmitted': case 'ch_accepted': case 'accepted':
      return { ok: true, message: `The secondary claim to ${payer} scrubbed clean and was sent to Claim.MD.` };
    case 'ch_rejected':
      return { ok: false, message: 'The secondary claim was sent, but Claim.MD rejected it. Open it under Claims to fix it.' };
    case 'scrub_error':
      return { ok: false, message: 'The secondary claim was created but needs fixes before it can be sent. Open it under Claims (Scrub Error).' };
    case 'ready':
      return { ok: true, message: 'The secondary claim is Ready but was not sent (a paper claim, or Claim.MD could not be reached). Submit it from Claims.' };
    default:
      return { ok: true, message: 'The secondary claim was created. Find it under Claims.' };
  }
}
