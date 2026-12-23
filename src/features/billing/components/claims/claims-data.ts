import type { ClaimStatusEnum } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';

/** The chips over Claims: up to the clearing house's answer. The payer's answer is under Remits. */
export const CLAIM_CHIP_STATUSES = [
  'New', 'Scrub Error', 'Ready to Submit', 'Submitted', 'CH Accepted', 'CH Rejected',
] as const;

/** A chip as it is written in the URL (`?status=ready_to_submit`): its label, lower-cased with underscores. */
export const chipParam = (label: string) => label.toLowerCase().replace(/\s+/g, '_');

/** The chip a `?status=` value names; All for none, or for one that is not a chip (an old or edited link). */
export const chipOfParam = (value: string | null): string => CLAIM_CHIP_STATUSES.find((label) => chipParam(label) === value) ?? 'all';

/** Every status a claim can hold; the later ones show in All and the Status column. */
/** One meaning per colour across billing: grey not started, blue on its way, amber needs a follow-up,
 * red turned away, green done well, deep green finished, purple-grey superseded, yellow under appeal. */
export const CLAIM_STATUS_TONE: Record<string, ChipTone> = {
  'New': 'neutral',
  'Scrub Error': 'critical',
  'Ready to Submit': 'success',
  'Submitted': 'info',
  'CH Accepted': 'info',
  'CH Rejected': 'critical',
  'Resubmitted': 'info',
  'Accepted': 'info',
  'Rejected': 'critical',
  'No Response': 'caution',
  'Processed': 'success',
  'Denied': 'critical',
  'Corrected Claim': 'muted',
  'Appeal 1': 'yellow',
  'Closed': 'brand',
};

/** The API's stored status → the label the chips, tones and column speak in. */
export const CLAIM_STATUS_LABEL: Record<ClaimStatusEnum, string> = {
  new: 'New',
  scrub_error: 'Scrub Error',
  ready: 'Ready to Submit',
  submitted: 'Submitted',
  ch_accepted: 'CH Accepted',
  ch_rejected: 'CH Rejected',
  resubmitted: 'Resubmitted',
  accepted: 'Accepted',
  rejected: 'Rejected',
  processed: 'Processed',
  denied: 'Denied',
  no_response: 'No Response',
  corrected: 'Corrected Claim',
  appeal_1: 'Appeal 1',
  closed: 'Closed',
};

/** A label back to the value the API filters on (`?status=`). */
export const CLAIM_STATUS_VALUE = Object.fromEntries(
  Object.entries(CLAIM_STATUS_LABEL).map(([value, label]) => [label, value]),
) as Record<string, ClaimStatusEnum>;

/** The batch verb a chip offers; a chip without one has no checkbox column. CH Accepted has none: Claim.MD forwards to the payer itself. */
export const CLAIM_BULK: Record<string, string> = {
  'New': 'Submit to Scrub',
  'Ready to Submit': 'Submit to Clearing House',
};

/** Statuses the editor may still change; later ones go through Correct (the API answers 409 `CLAIM_LOCKED`). */
export const EDITABLE_STATUSES: readonly ClaimStatusEnum[] = ['new', 'scrub_error', 'ready', 'ch_rejected'];

/** Statuses a correction / void can start from. */
export const CORRECTABLE_STATUSES: readonly ClaimStatusEnum[] = ['ch_rejected', 'rejected', 'denied', 'processed', 'no_response', 'closed'];
/**
 * Statuses a void can start from: the payer has the claim on file. Not CH Rejected / Rejected — turned away at
 * intake, there is nothing to void (fix and resubmit). Same list as the API's (`NOT_VOIDABLE` otherwise).
 */
export const VOIDABLE_STATUSES: readonly ClaimStatusEnum[] = ['accepted', 'denied', 'processed', 'no_response', 'closed'];
/** A void copy (frequency 8) is never corrected or voided again. */
export const isVoidCopy = (claim: { frequency_code: string }) => claim.frequency_code === '8';

/** Statuses an appeal can start from. */
/** The payer's ERA (or a keyed-in EOB) has been posted to the claim: Show EOB has something to show. */
export const EOB_STATUSES: readonly ClaimStatusEnum[] = ['accepted', 'processed', 'denied', 'closed', 'corrected', 'appeal_1'];

export const APPEALABLE_STATUSES: readonly ClaimStatusEnum[] = ['rejected', 'denied', 'processed', 'closed'];

/** Statuses whose remaining balance can move to the patient (W20). */
export const TRANSFERABLE_STATUSES: readonly ClaimStatusEnum[] = ['denied', 'processed'];

/** Claim attachments the API keeps: PDF, PNG or JPEG, at most 5 MB. */
export const ATTACHMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg';
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;

/** A policy as the claim names it: "Aetna · PRIMARY · Premier Plan MMAI · ID M12" — payer, coverage order, plan, member ID. */
export const policyLabel = (policy: { payer_name?: string; coverage_order?: string; insurance_plan?: string; member_id?: string }) =>
  [policy.payer_name, policy.coverage_order, policy.insurance_plan, policy.member_id && `ID ${policy.member_id}`].filter(Boolean).join(' · ');

/** Which payer the claim bills, as the Claims list's Primary / Secondary column reads it. */
export const PAYER_ORDER_LABEL: Record<string, string> = { primary: 'Primary', secondary: 'Secondary', tertiary: 'Tertiary' };
export const PAYER_ORDER_TONE = { Primary: 'info', Secondary: 'warning', Tertiary: 'neutral' } as const;

/** The Primary / Secondary chip: the insurance the claim bills. A first claim billed to the secondary policy (the
 *  primary was not in force on the date of service — `policy_order` SECONDARY) reads Secondary. */
export const payerOrderLabel = (claim: { payer_order: string; policy_order?: string }) =>
  (claim.policy_order === 'SECONDARY' ? 'Secondary' : (PAYER_ORDER_LABEL[claim.payer_order] ?? claim.payer_order));

/** A claim a secondary claim may follow: a processed primary that billed the primary policy — one already billed to
 *  the secondary has no other payer after it (the API refuses it, `NO_SECONDARY_POLICY`). */
export const canCreateSecondary = (claim: { status: string; payer_order: string; policy_order?: string }) =>
  ['processed', 'closed'].includes(claim.status) && claim.payer_order === 'primary' && claim.policy_order !== 'SECONDARY';

/** The claim's road, left to right, as the Claim Progress card draws it. */
export const CLAIM_STAGES = ['Created', 'Ready', 'Submitted', 'Clearing House', 'Payer', 'Adjudicated', 'Closed'] as const;

/** Where each status sits on that road, and whether it is stuck there (needs the biller). */
const STAGE_OF: Record<ClaimStatusEnum, [number, boolean]> = {
  new: [0, false],
  scrub_error: [1, true],
  ready: [1, false],
  submitted: [2, false],
  ch_accepted: [3, false],
  resubmitted: [2, false], // sent again: the clearing house's answer is still to come
  ch_rejected: [3, true],
  accepted: [4, false],
  rejected: [4, true],
  no_response: [4, true],
  processed: [5, false],
  denied: [5, true],
  corrected: [5, false],
  appeal_1: [5, false],
  closed: [6, false],
};

/** `{ step, stuck }`: the stage the claim has reached and whether it needs the biller there. */
export const claimProgress = (status: ClaimStatusEnum) => {
  const [step, stuck] = STAGE_OF[status];
  return { step, stuck };
};

/** An event with no recorded status sits at the stage its kind belongs to. */
const STAGE_OF_KIND: Record<string, number> = {
  created: 0, scrubbed: 1, submitted: 2, clearinghouse: 3, payer: 4, era: 5, posted: 5, corrected: 5, appeal: 5,
};

/**
 * The timeline split by stage, oldest first in each: an event belongs to the stage of the status it
 * left the claim in (a note with none to the claim's current stage).
 */
export function eventsByStage<T extends { status: string; kind: string }>(newestFirst: readonly T[], current: ClaimStatusEnum): T[][] {
  const stages: T[][] = CLAIM_STAGES.map(() => []);
  for (const event of [...newestFirst].reverse()) {
    const step = event.status in STAGE_OF ? STAGE_OF[event.status as ClaimStatusEnum][0]
      : STAGE_OF_KIND[event.kind] ?? STAGE_OF[current][0];
    stages[step].push(event);
  }
  return stages;
}

/** A timeline entry's kind in words. */
export const CLAIM_EVENT_LABEL: Record<string, string> = {
  created: 'Created',
  scrubbed: 'Scrubbed',
  submitted: 'Submitted',
  clearinghouse: 'Clearing House',
  payer: 'Payer',
  era: 'ERA Received',
  posted: 'Payment Posted',
  corrected: 'Corrected',
  appeal: 'Appeal',
  note: 'Note',
};

/** What a clearing house / payer / ERA says about a send, as opposed to work on the claim. */
const ANSWER_KINDS = ['clearinghouse', 'payer', 'era', 'posted'];
/** An answer that sends the claim back to the biller: what follows is the fix for the next attempt. */
const TURNED_AWAY = ['ch_rejected', 'rejected'];

/**
 * The timeline as submission attempts, oldest first, each oldest first: a send and what it was answered,
 * with the edits and scrubs that led to it. After a rejection, the work on the claim belongs to the next
 * attempt — the last one has no `submitted` event when it is not sent yet.
 */
export function eventsByAttempt<T extends { status: string; kind: string }>(newestFirst: readonly T[]): T[][] {
  const attempts: T[][] = [[]];
  let sent = false;
  let turnedAway = false;
  let next: T[] = [];
  for (const event of [...newestFirst].reverse()) {
    if (event.kind === 'submitted') {
      if (sent) attempts.push([]);
      attempts[attempts.length - 1].push(...next, event);
      next = [];
      sent = true;
      turnedAway = false;
    } else if (sent && turnedAway && !ANSWER_KINDS.includes(event.kind)) {
      next.push(event);
    } else {
      attempts[attempts.length - 1].push(event);
      // The upload's own echo (still Submitted) is no verdict; the clearing house's or payer's is.
      if (ANSWER_KINDS.includes(event.kind) && event.status && event.status !== 'submitted') turnedAway = TURNED_AWAY.includes(event.status);
    }
  }
  if (next.length) attempts.push(next);
  return attempts;
}

type EobAdjustment = { group: string; code: string; amount: string | number };

/** One line of a secondary claim's Primary Payer (EOB) section: what the primary paid and left. */
export interface PrimaryEobRow {
  uuid: string;
  code: string;
  /** What the primary claim billed for the code (null when the primary's ERA is not known here). */
  billedOnPrimary: number | null;
  /** What did not go on to the secondary (CO-45), and the text for it ("CO-45 $190.00"). */
  notSent: number;
  notSentText: string;
  /** What this secondary claim raises for the code: the primary's charge less what is not sent. */
  charge: number;
  paid: number;
  /** CO / OA / PI: contractual and other adjustments — not billed on. */
  adjusted: number;
  /** PR: the patient's share on the primary's EOB, the amount the secondary is asked to cover. */
  patientResponsibility: number;
  /** charge − paid − adjusted: what this secondary claim bills for the line. */
  billedToSecondary: number;
  /** "CO-45 $15.00, PR-2 $10.00" */
  reasons: string;
}

/**
 * The primary's EOB carried on a secondary claim's lines (`primary_paid`, `primary_adjustments`), with totals.
 * `eraLines` (the claim's `primary_claim.era_lines`) adds, per code, what the primary billed and what was not sent.
 */
export function primaryEob(lines: readonly {
  uuid: string; line_number?: number; procedure_code: string; charge: string; primary_paid: string | null; primary_adjustments: unknown;
}[], eraLines: readonly { line_number: number; charge: string; not_sent: readonly EobAdjustment[] }[] = []) {
  const era = new Map(eraLines.map((line) => [line.line_number, line]));
  const rows: PrimaryEobRow[] = lines.map((line) => {
    const primary = line.line_number === undefined ? undefined : era.get(line.line_number);
    const dropped = primary?.not_sent ?? [];
    const notSent = dropped.reduce((total, a) => total + Number(a.amount), 0);
    const adjustments = (Array.isArray(line.primary_adjustments) ? line.primary_adjustments : []) as EobAdjustment[];
    const sum = (pick: (a: EobAdjustment) => boolean) => adjustments.filter(pick).reduce((total, a) => total + Number(a.amount), 0);
    const charge = Number(line.charge);
    const paid = Number(line.primary_paid ?? 0);
    const adjusted = sum((a) => a.group !== 'PR');
    return {
      uuid: line.uuid,
      code: line.procedure_code,
      billedOnPrimary: primary ? Number(primary.charge) + notSent : null,
      notSent,
      notSentText: dropped.map((a) => `${a.group}-${a.code} $${Number(a.amount).toFixed(2)}`).join(', '),
      charge,
      paid,
      adjusted,
      patientResponsibility: sum((a) => a.group === 'PR'),
      billedToSecondary: Math.max(charge - paid - adjusted, 0),
      reasons: adjustments.map((a) => `${a.group}-${a.code} $${Number(a.amount).toFixed(2)}`).join(', '),
    };
  });
  const total = (key: 'charge' | 'paid' | 'adjusted' | 'patientResponsibility' | 'billedToSecondary' | 'notSent') =>
    rows.reduce((sum, row) => sum + row[key], 0);
  return {
    rows,
    totals: {
      billedOnPrimary: rows.reduce((sum, row) => sum + (row.billedOnPrimary ?? row.charge), 0),
      notSent: total('notSent'),
      charge: total('charge'), paid: total('paid'), adjusted: total('adjusted'),
      patientResponsibility: total('patientResponsibility'), billedToSecondary: total('billedToSecondary'),
    },
  };
}
