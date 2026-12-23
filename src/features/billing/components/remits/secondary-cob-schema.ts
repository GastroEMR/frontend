import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import type { ClaimLine, RemitClaim, SecondaryLine } from '../../../../sdk/schemas';
import { isMoney } from '../billing-format';

/**
 * Post ERA's secondary dialog: what the secondary claim sends as each line's coordination of benefits (COB) —
 * the primary payer's paid amount, paid date and adjustments — checked by the biller before the claim is built.
 */

/** Adjustments the secondary claim does not carry: the contractual write-off. Mirrors the API's `billing/cob.py`. */
export const NOT_SENT_TO_SECONDARY = new Set(['CO-45']);
/** Claim.MD's charge row carries at most this many adjustments. */
export const MAX_COB_ADJUSTMENTS = 8;

export const ADJUSTMENT_GROUPS = [
  { value: 'CO', label: 'CO' },
  { value: 'PR', label: 'PR' },
  { value: 'OA', label: 'OA' },
  { value: 'PI', label: 'PI' },
  { value: 'CR', label: 'CR' },
];

export const PRIMARY_PAID = 'Primary Paid';
export const PAID_DATE = 'Paid Date';
export const ADJUSTMENT_GROUP = 'Group';
export const ADJUSTMENT_REASON = 'Reason';
export const ADJUSTMENT_AMOUNT = 'Amount';

type Adjustment = { group: string; code: string; amount: string };
const key = (a: { group: string; code: string }) => `${a.group.trim().toUpperCase()}-${a.code.trim().toUpperCase()}`;
export const sentOn = (a: { group: string; code: string }) => !NOT_SENT_TO_SECONDARY.has(key(a));
const cents = (value: string | number) => Math.round(Number(value) * 100);

const adjustmentSchema = z.object({ group: z.string(), code: z.string().trim(), amount: z.string().trim() });
const lineSchema = z.object({
  claimLine: z.string(),
  code: z.string(),
  /** What the secondary is billed: the line's charge less what is not sent (CO-45). Not edited here. */
  charge: z.string(),
  /** "CO-45 $190.00": what came off the charge, shown under it. */
  notSent: z.string(),
  paid: z.string().trim(),
  paidDate: z.string(),
  adjustments: z.array(adjustmentSchema),
  /** Never typed: where the line's "does not balance" error is reported. */
  leftOver: z.string().optional(),
});

/** One COB line as the rules read it: the charge billed to the secondary, the primary's paid amount and date, the adjustments sent. */
export interface CobLineFigures {
  charge: string;
  paid: string;
  paidDate: string;
  adjustments: readonly { group: string; code: string; amount: string }[];
}

/**
 * Why a COB line cannot be sent, each at a path inside the line (`paid`, `adjustments.1.code`, `leftOver`…): the
 * dialog's and the claim editor's one rule set, the API's `COB_*` refusals before they happen.
 */
export function cobLineIssues(line: CobLineFigures): { path: (string | number)[]; message: string }[] {
  const issues: { path: (string | number)[]; message: string }[] = [];
  const add = (message: string, ...path: (string | number)[]) => issues.push({ path, message });
  if (!line.paid.trim()) add(msg.required(PRIMARY_PAID), 'paid');
  else if (!isMoney(line.paid.trim())) add(msg.invalid(PRIMARY_PAID), 'paid');
  if (line.paidDate && !/^\d{4}-\d{2}-\d{2}$/.test(line.paidDate)) add(msg.invalid(PAID_DATE), 'paidDate');
  // Claim.MD's PHS01-06: a line the primary paid nothing on says why, with at least one adjustment.
  if (isMoney(line.paid.trim()) && Number(line.paid) === 0 && !line.adjustments.length) add(NO_ADJUSTMENT, 'adjustments');
  if (line.adjustments.length > MAX_COB_ADJUSTMENTS) add(`At most ${MAX_COB_ADJUSTMENTS} adjustments can be sent on a line.`, 'adjustments');
  line.adjustments.forEach((a, n) => {
    const code = a.code.trim();
    const amount = a.amount.trim();
    if (!a.group) add(msg.select(ADJUSTMENT_GROUP), 'adjustments', n, 'group');
    if (!code) add(msg.required(ADJUSTMENT_REASON), 'adjustments', n, 'code');
    else if (!/^[A-Za-z0-9]{1,5}$/.test(code)) add(msg.invalid(ADJUSTMENT_REASON), 'adjustments', n, 'code');
    if (!amount) add(msg.required(ADJUSTMENT_AMOUNT), 'adjustments', n, 'amount');
    else if (!isMoney(amount)) add(msg.invalid(ADJUSTMENT_AMOUNT), 'adjustments', n, 'amount');
    if (a.group && code && !sentOn({ group: a.group, code })) add(CO45_NOT_SENT, 'adjustments', n, 'code');
  });
  const left = leftOver(line);
  if (left !== null && left !== 0) {
    add(`Charge − primary paid − adjustments must be $0.00 (${formatMoney(left / 100, { symbol: true })} left over).`, 'leftOver');
  }
  return issues;
}

export const CO45_NOT_SENT = 'CO-45 is not sent to the secondary; it comes off the charge. Remove it.';
/** Mirrors the API's `billing/cob.py` `NO_ADJUSTMENT`. */
export const NO_ADJUSTMENT = 'The primary paid $0.00 on this line: enter at least one adjustment from its EOB (why it paid nothing), e.g. CO-97, OA-23 or the PR amount.';

export const secondaryCobSchema = z.object({ lines: z.array(lineSchema) }).superRefine((values, ctx) => {
  values.lines.forEach((line, index) => {
    cobLineIssues(line).forEach(({ path, message }) => ctx.addIssue({ code: 'custom', path: ['lines', index, ...path], message }));
  });
});

export type SecondaryCobValues = z.infer<typeof secondaryCobSchema>;
export type SecondaryCobLine = SecondaryCobValues['lines'][number];

/** Cents the line leaves unexplained (charge − paid − adjustments); `null` while a figure is not a valid amount yet. */
export function leftOver(line: Pick<CobLineFigures, 'charge' | 'paid' | 'adjustments'>): number | null {
  const paid = line.paid.trim() || '0';
  if (!isMoney(paid) || line.adjustments.some((a) => !isMoney(a.amount.trim() || '0'))) return null;
  return cents(line.charge) - cents(paid) - line.adjustments.reduce((sum, a) => sum + cents(a.amount.trim() || '0'), 0);
}

const money2 = (value: string | number) => Number(value).toFixed(2);

/**
 * The dialog's starting point (and "Copy again from primary ERA"): each claim line on this ERA, billed at its
 * charge less what is not sent (CO-45), with the ERA's paid amount, the remit's paid date and the rest of the
 * ERA's adjustments. The API builds the same from the ERA for a line left out.
 */
export function cobFromEra(rc: RemitClaim, claimLines: readonly ClaimLine[], paidDate: string | null): SecondaryCobValues {
  const charges = new Map(claimLines.map((line) => [line.uuid, line]));
  const seen = new Set<string>();
  const lines = rc.lines.flatMap((era) => {
    const ours = era.claim_line ? charges.get(era.claim_line) : undefined;
    if (!ours || seen.has(ours.uuid)) return [];
    seen.add(ours.uuid);
    const adjustments: Adjustment[] = era.adjustments.map((a) => ({ group: a.group, code: a.code, amount: money2(a.amount) }));
    const dropped = adjustments.filter((a) => !sentOn(a));
    const charge = (cents(ours.charge) - dropped.reduce((sum, a) => sum + cents(a.amount), 0)) / 100;
    return [{
      claimLine: ours.uuid,
      code: ours.procedure_code,
      charge: money2(charge),
      notSent: dropped.map((a) => `${key(a)} ${formatMoney(Number(a.amount), { symbol: true })}`).join(', '),
      paid: money2(era.paid),
      paidDate: paidDate ?? '',
      adjustments: adjustments.filter(sentOn),
    }];
  });
  return { lines };
}

/** The `secondary_lines` of the Post ERA request. */
export const toSecondaryLines = (values: SecondaryCobValues): SecondaryLine[] => values.lines.map((line) => ({
  claim_line: line.claimLine,
  primary_paid: money2(line.paid),
  primary_paid_date: line.paidDate || null,
  primary_adjustments: line.adjustments.map((a) => ({
    group: a.group as SecondaryLine['primary_adjustments'][number]['group'],
    code: a.code.trim().toUpperCase(),
    amount: money2(a.amount),
  })),
}));
