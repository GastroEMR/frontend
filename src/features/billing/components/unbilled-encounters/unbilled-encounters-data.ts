import type { UnbilledRow } from '../../../../sdk/schemas';

/* Pure helpers for the Unbilled Encounters list (both sub-tabs read the API). */

/** "Office (11)" as the design shows it: "11 - Office"; anything else shows as stored. */
export function posLabel(stored: string): string {
  const match = /^(.*) \((\d{2})\)$/.exec(stored);
  return match ? `${match[2]} - ${match[1]}` : stored;
}

/** Why Generate is greyed out — codes are fixed on the encounter, never in billing. */
export const codingTooltip = (missing: readonly string[]) =>
  `Fix the encounter first. Missing: ${missing.join(', ')}.`;

/** The encounter screen for a visit: procedure encounters and visit notes live on different routes (both by appointment). */
export const encounterPath = (row: Pick<UnbilledRow, 'appointment' | 'source'>) =>
  (row.source === 'procedure' ? `/encounters/${row.appointment}` : `/encounters/visit/${row.appointment}`);

/** Self Pay status: what the desk already took covers the bill. */
export const deskStatus = (row: Pick<UnbilledRow, 'desk_paid' | 'bill_amount'>) =>
  (Number(row.desk_paid) >= Number(row.bill_amount) ? 'Paid' : 'Unpaid');

/** Generate Claim bills the secondary insurance: the primary was not in force on the date of service. */
export const billsSecondary = (row: Pick<UnbilledRow, 'claim_policy_order'>) => row.claim_policy_order === 'SECONDARY';

/** The menu's Generate Claim, naming the insurance it bills when that is the secondary. */
export const generateClaimLabel = (row: Pick<UnbilledRow, 'claim_policy_order'>) =>
  (billsSecondary(row) ? 'Generate Claim (Secondary)' : 'Generate Claim');
