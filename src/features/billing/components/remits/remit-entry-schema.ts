import dayjs from '../../../../lib/dayjs';
import { z } from 'zod';
import { formatMoney } from '../../../../lib/formatters';
import { msg, optionalDate, optionalShape, required, requiredDate, requiredSelect, text } from '../../../../lib/field-schemas';
import {
  ManualAdjustmentGroupEnum, type EraDraft, PaymentMethodEnum, StatusCodeEnum, type ClaimLine, type ManualRemit,
} from '../../../../sdk/schemas';
import { isMoney } from '../billing-format';
import { PAYMENT_METHOD_LABEL } from './remits-data';

/**
 * A required money field. Not `requiredShape`: its "required" aborts, which skips the claim's own checks (Patient
 * Name, CPT Code) until Allowed / Paid are filled — the biller then saw the errors one group per Save.
 */
const amount = (label: string) =>
  z.string().trim().min(1, msg.required(label))
    .refine((value) => !value || isMoney(value), msg.invalid(label))
    .refine((value) => !isMoney(value) || Number(value) <= MAX_AMOUNT, msg.max(label, MAX_AMOUNT_LABEL));

/** The most a check or a line may carry — the API refuses more with the same figure (`MANUAL_REMIT_MAX`). */
export const MAX_AMOUNT = 9_999_999.99;
const MAX_AMOUNT_LABEL = formatMoney(MAX_AMOUNT, { symbol: true });
const cents = (value: string) => Math.round(Number(value) * 100);

/** Bank details, as the API checks them too: an ABA routing number is 9 digits, a US account number 4 to 17. */
export const ROUTING_DIGITS = 9;
export const ACCOUNT_MAX_DIGITS = 17;
const isRoutingNumber = (value: string) => /^\d{9}$/.test(value);
const isAccountNumber = (value: string) => /^\d{4,17}$/.test(value);

export const CHECK_LABEL = 'ERA Control Number / Cheque No.';

/** CARC group codes: who the adjustment is on. */
export const ADJUSTMENT_GROUPS: { value: ManualAdjustmentGroupEnum; label: string }[] = [
  { value: 'CO', label: 'CO — Contractual Obligation' },
  { value: 'PR', label: 'PR — Patient Responsibility' },
  { value: 'OA', label: 'OA — Other Adjustment' },
  { value: 'PI', label: 'PI — Payer Initiated' },
  { value: 'CR', label: 'CR — Correction / Reversal' },
];

/** The claim status the EOB reports (CLP02). */
export const CLAIM_STATUS_CODES: { value: StatusCodeEnum; label: string }[] = [
  { value: '1', label: 'Processed as Primary' },
  { value: '2', label: 'Processed as Secondary' },
  { value: '3', label: 'Processed as Tertiary' },
  { value: '4', label: 'Denied' },
];

/** Add Remit's Status choices: a biller keying in an EOB does not pick Tertiary (KAN-2620); an 835 may still report it. */
export const REMIT_STATUS_OPTIONS = CLAIM_STATUS_CODES.filter((status) => status.value !== '3');

export const PAYMENT_METHODS = Object.values(PaymentMethodEnum).map((value) => ({
  value,
  label: `${PAYMENT_METHOD_LABEL[value] ?? value} (${value})`,
}));

/** Rule 10: the check must equal what its lines paid — the API refuses it otherwise (`REMIT_TOTAL_MISMATCH`). */
export const totalMismatch = (linesTotal: number) =>
  `Amount must equal the total paid on the lines (${formatMoney(linesTotal, { symbol: true })}).`;

const adjustmentSchema = z.object({
  group: requiredSelect('Group').refine((value) => (Object.values(ManualAdjustmentGroupEnum) as string[]).includes(value), msg.select('Group')),
  code: required('Code').max(8, msg.maxLength('Code', 8)),
  amount: amount('Amount'),
});

const lineSchema = z.object({
  claimLine: z.string(),
  /** "1. 45378 · $1,200.00" — shown, not sent. */
  label: z.string(),
  /** A claim not in the system: the CPT and charge as the EOB prints them (matched to ours later). */
  procCode: text('CPT Code', 8),
  charge: z.string(),
  /** A line of ours: what we billed for it — shown in the label, not sent; Allowed and Paid may not pass it. */
  billed: z.string(),
  allowed: amount('Allowed'),
  paid: amount('Paid'),
  adjustments: z.array(adjustmentSchema),
});

const claimSchema = z.object({
  /** Ours, picked — or blank when `notInSystem`. */
  claim: z.string(),
  /** The EOB pays a claim we do not have: kept Not matched, to be matched by hand on the remit's page. */
  notInSystem: z.boolean(),
  /** Read from an uploaded 835: the picked claim's label (so the picker shows it) and what the read found. */
  claimLabel: z.string(),
  matchNote: z.string(),
  patientName: text('Patient Name', 128),
  memberId: text('Member ID', 64),
  serviceDate: optionalDate('Date of Service'),
  payerClaimNumber: text('Payer Claim Number', 64),
  statusCode: requiredSelect('Status'),
  lines: z.array(lineSchema),
}).superRefine((claim, ctx) => {
  // A payer does not allow or pay more than the charge: such a line is a keying mistake (the API refuses it too).
  // Ours is checked against what we billed, a claim not in the system against the charge typed, when one is.
  claim.lines.forEach((line, lineIndex) => {
    const limit = claim.notInSystem ? line.charge : line.billed;
    if (!isMoney(limit) || Number(limit) <= 0) return;
    (['allowed', 'paid'] as const).forEach((field) => {
      if (isMoney(line[field]) && cents(line[field]) > cents(limit)) {
        ctx.addIssue({
          code: 'custom', path: ['lines', lineIndex, field],
          message: msg.max(field === 'allowed' ? 'Allowed' : 'Paid', formatMoney(Number(limit), { symbol: true })),
        });
      }
    });
  });
  // A denial needs the payer's ICN / DCN: a Correct (7) or Void (8) points at it (the API refuses it too).
  if (claim.statusCode === '4' && !claim.payerClaimNumber.trim()) {
    ctx.addIssue({ code: 'custom', path: ['payerClaimNumber'], message: msg.required('Payer Claim Number') });
  }
  // On the claim, not the form, so it is reported even while other fields are still blank.
  if (!claim.notInSystem) {
    if (!claim.claim) ctx.addIssue({ code: 'custom', path: ['claim'], message: msg.select('Claim') });
    return;
  }
  if (!claim.patientName.trim()) ctx.addIssue({ code: 'custom', path: ['patientName'], message: msg.required('Patient Name') });
  if (!claim.lines.length) ctx.addIssue({ code: 'custom', path: ['lines'], message: msg.required('Lines') });
  claim.lines.forEach((line, lineIndex) => {
    if (!line.procCode.trim()) ctx.addIssue({ code: 'custom', path: ['lines', lineIndex, 'procCode'], message: msg.required('CPT Code') });
    if (line.charge && !isMoney(line.charge)) ctx.addIssue({ code: 'custom', path: ['lines', lineIndex, 'charge'], message: msg.invalid('Charge') });
    else if (line.charge && Number(line.charge) > MAX_AMOUNT) ctx.addIssue({ code: 'custom', path: ['lines', lineIndex, 'charge'], message: msg.max('Charge', MAX_AMOUNT_LABEL) });
  });
});

export const remitEntrySchema = z
  .object({
    checkNumber: required(CHECK_LABEL).max(64, msg.maxLength(CHECK_LABEL, 64)),
    paymentMethod: requiredSelect('Payment Method'),
    paidDate: requiredDate('Paid Date'),
    receivedDate: optionalDate('Received Date'),
    // $0.00 is allowed: a paper EOB that denies the whole claim (payment method No Payment) is still recorded.
    amount: amount('Amount'),
    payer: requiredSelect('Payer'),
    billingPractice: z.string(),
    payerRouting: optionalShape(isRoutingNumber, 'Payer Routing Number'),
    payerAccount: optionalShape(isAccountNumber, 'Payer Account Number'),
    provRouting: optionalShape(isRoutingNumber, 'Receiver Routing Number'),
    provAccount: optionalShape(isAccountNumber, 'Receiver Account Number'),
    claims: z.array(claimSchema).min(1, msg.required('Claims')),
  })
  .superRefine((values, ctx) => {
    // A check cannot arrive before the payer issued it; the same day is fine. Both are YYYY-MM-DD, so they sort as text.
    if (values.paidDate && values.receivedDate && values.receivedDate < values.paidDate) {
      ctx.addIssue({ code: 'custom', path: ['receivedDate'], message: msg.after('Received Date', 'Paid Date') });
    }
    const seen = new Set<string>();
    values.claims.forEach((claim, index) => {
      if (claim.notInSystem) return;  // checked on the claim itself
      if (claim.claim && seen.has(claim.claim)) {
        ctx.addIssue({ code: 'custom', path: ['claims', index, 'claim'], message: msg.exists('Claim') });
      }
      seen.add(claim.claim);
      if (claim.claim && !claim.lines.length) {
        ctx.addIssue({ code: 'custom', path: ['claims', index, 'lines'], message: msg.required('Lines') });
      }
    });
    const paid = values.claims.flatMap((claim) => claim.lines).reduce((sum, line) => sum + (isMoney(line.paid) ? cents(line.paid) : 0), 0);
    if (isMoney(values.amount) && Number(values.amount) <= MAX_AMOUNT && paid !== cents(values.amount)) {
      ctx.addIssue({ code: 'custom', path: ['amount'], message: totalMismatch(paid / 100) });
    }
  });

export type RemitEntryValues = z.infer<typeof remitEntrySchema>;
export type RemitEntryClaim = RemitEntryValues['claims'][number];

export const emptyRemitClaim = (): RemitEntryClaim => ({
  claim: '', notInSystem: false, claimLabel: '', matchNote: '', patientName: '', memberId: '', serviceDate: '', payerClaimNumber: '',
  statusCode: '1', lines: [],
});

/** A blank EOB line for a claim not in the system: the biller types its CPT and charge. */
export const emptyUnmatchedLine = (): RemitEntryClaim['lines'][number] => ({
  claimLine: '', label: '', procCode: '', charge: '', billed: '', allowed: '', paid: '', adjustments: [],
});

export const emptyRemitEntry = (): RemitEntryValues => ({
  checkNumber: '',
  paymentMethod: 'CHK',
  paidDate: '',
  receivedDate: dayjs().format('YYYY-MM-DD'),
  amount: '',
  payer: '',
  billingPractice: '',
  payerRouting: '',
  payerAccount: '',
  provRouting: '',
  provAccount: '',
  claims: [emptyRemitClaim()],
});

/** A picked claim's lines, blank for the biller to key in from the EOB. */
export const linesFrom = (lines: readonly ClaimLine[]): RemitEntryClaim['lines'] => lines.map((line) => ({
  claimLine: line.uuid,
  label: `${line.line_number}. ${line.procedure_code} · ${formatMoney(Number(line.charge), { symbol: true })}`,
  procCode: '',
  charge: '',
  billed: String(line.charge),
  allowed: '',
  paid: '',
  adjustments: [],
}));

/** The POST `remits/` body (W7 manual remit). */
export const toManualRemit = (values: RemitEntryValues): ManualRemit => ({
  check_number: values.checkNumber.trim(),
  payment_method: values.paymentMethod as PaymentMethodEnum,
  paid_amount: values.amount,
  paid_date: values.paidDate,
  // A date-only field on screen; the API keeps an instant — local midnight of that day.
  received_at: values.receivedDate ? dayjs(values.receivedDate).toISOString() : null,
  payer: values.payer,
  billing_practice: values.billingPractice || null,
  payer_routing: values.payerRouting.trim(),
  payer_account: values.payerAccount.trim(),
  prov_routing: values.provRouting.trim(),
  prov_account: values.provAccount.trim(),
  claims: values.claims.map((claim) => ({
    // Not in the system: no claim, the EOB's own patient and lines — the API keeps it Not matched.
    claim: claim.notInSystem ? null : claim.claim,
    ...(claim.notInSystem ? {
      patient_name: claim.patientName.trim(), member_id: claim.memberId.trim(), service_date: claim.serviceDate || null,
    } : {}),
    payer_claim_number: claim.payerClaimNumber.trim(),
    status_code: claim.statusCode as StatusCodeEnum,
    lines: claim.lines.map((line) => ({
      ...(claim.notInSystem
        ? { claim_line: null, proc_code: line.procCode.trim().toUpperCase(), charge: line.charge || '0.00' }
        : { claim_line: line.claimLine }),
      allowed: line.allowed,
      paid: line.paid,
      adjustments: line.adjustments.map((adjustment) => ({
        group: adjustment.group as ManualAdjustmentGroupEnum,
        code: adjustment.code.trim().toUpperCase(),
        amount: adjustment.amount,
      })),
    })),
  })),
});

/** A scanned EOB (PDF / image) cannot be read by the system: Upload ERA hands it to Add Remit to key in from. */
export const isScannedEob = (file: { name: string; type: string }) =>
  /\.(pdf|png|jpe?g)$/i.test(file.name) || /^(application\/pdf|image\/)/.test(file.type);

/** What an uploaded 835 pre-fills, and what the dialog tells the biller about it. */
export interface EraPrefill {
  values: RemitEntryValues;
  /** The payer as the 835 names it, when it is not in our payer master (the biller picks it). */
  unknownPayer: string | null;
  /** The payer picked from the master, so the payer picker can show its name. */
  payerOption: { key: string; value: string } | null;
  /** The payee on the 835 (name, NPI) when none of our billing providers matches it (the biller picks one). */
  unknownPractice: string | null;
  /** Ours, and nothing against the match. */
  matched: number;
  /** Ours by claim number, but billed to another payer than the 835's or never submitted: saved as Needs Review. */
  needsReview: number;
  notMatched: number;
}

const groupOf = (group: string) => ((Object.values(ManualAdjustmentGroupEnum) as string[]).includes(group) ? group : 'OA');

/** `POST remits/read/` → Add Remit's values: our claims picked with their lines, the rest as Not matched. */
export function fromEraDraft(draft: EraDraft): EraPrefill {
  const adjustments = (list: EraDraft['claims'][number]['adjustments']) =>
    list.map((a) => ({ group: groupOf(a.group), code: a.code, amount: String(a.amount) }));
  const claims = draft.claims.map((claim): RemitEntryClaim => {
    const ours = claim.claim;
    return {
      ...emptyRemitClaim(),
      claim: ours ? String(ours.uuid) : '',
      notInSystem: !ours,
      claimLabel: ours ? `${ours.claim_number} · ${ours.patient_name}` : '',
      matchNote: claim.message,
      patientName: ours ? '' : claim.patient_name,
      memberId: ours ? '' : claim.member_id,
      serviceDate: ours ? '' : claim.service_date ?? '',
      payerClaimNumber: claim.payer_claim_number,
      statusCode: claim.status_code,
      // On a claim of ours, a line the 835 has but our claim does not is left out — its note names it.
      lines: claim.lines.filter((line) => !ours || line.claim_line).map((line) => ({
        // A line of ours is titled like a picked claim's; a stranger's (or one not on our claim) is typed as the EOB has it.
        claimLine: ours && line.claim_line ? String(line.claim_line) : '',
        label: ours && line.claim_line
          ? `${line.proc_code}${line.modifiers.length ? ` · ${line.modifiers.join(' ')}` : ''} · ${formatMoney(Number(line.charge), { symbol: true })}`
          : '',
        procCode: ours && line.claim_line ? '' : line.proc_code,
        charge: ours && line.claim_line ? '' : String(line.charge),
        billed: ours && line.claim_line ? String(line.charge) : '',
        allowed: String(line.allowed),
        paid: String(line.paid),
        adjustments: adjustments(line.adjustments),
      })),
    };
  });
  return {
    values: {
      ...emptyRemitEntry(),
      checkNumber: draft.check_number,
      paymentMethod: draft.payment_method,
      paidDate: draft.paid_date ?? '',
      amount: String(draft.paid_amount),
      payer: draft.payer ? String(draft.payer.uuid) : '',
      // The 835's payee (N1*PE) found among our billing providers by NPI, else name.
      billingPractice: draft.practice ? String(draft.practice.uuid) : '',
      claims,
    },
    unknownPayer: draft.payer ? null : draft.payer_name || null,
    unknownPractice: draft.practice ? null : [draft.payee_name, draft.payee_npi && `NPI ${draft.payee_npi}`].filter(Boolean).join(', ') || 'the payee',
    payerOption: draft.payer ? { key: String(draft.payer.uuid), value: draft.payer.name } : null,
    matched: draft.claims.filter((claim) => claim.claim && !claim.needs_review).length,
    needsReview: draft.claims.filter((claim) => claim.claim && claim.needs_review).length,
    notMatched: claims.filter((claim) => claim.notInSystem).length,
  };
}
