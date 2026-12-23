import { z } from 'zod';
import { modifierValid, ndcNormalized, procedureValid } from '../../../../lib/billing-formats';
import dayjs from '../../../../lib/dayjs';
import { msg, requiredDate } from '../../../../lib/field-schemas';

/** One dated price. A new price is a new row; the one it replaces stays. */
export interface FeeScheduleRowValues {
  /** ISO date, or blank while the row is still being filled in. */
  effectiveDate: string;
  professionalFee: string;
  facilityFee: string;
}

/**
 * One payer's allowed amount for this procedure — the payer contract (`FeeSchedule`), saved with the procedure.
 * What is billed is the procedure's own Professional Fee, so it is not asked here.
 */
export interface PayerRateRowValues {
  /** The saved rate's uuid; blank for a new row. */
  id: string;
  /** Narrows the payer search; not saved — it is the payer's own type. */
  payerType: string;
  payerId: string;
  /** Shown in the payer box before its search has run. */
  payerName: string;
  providerId: string;
  allowedAmount: string;
  /** Blank = the payer allows the same in a facility. */
  facilityAllowedAmount: string;
  fromDate: string;
  endDate: string;
  /** The saved payer was taken out of the payer list (a re-import): it may stay, but cannot be picked anew. */
  payerRemoved: boolean;
}

export const emptyPayerRate = (): PayerRateRowValues => ({
  id: '', payerType: '', payerId: '', payerName: '', providerId: '', allowedAmount: '', facilityAllowedAmount: '', fromDate: '', endDate: '',
  payerRemoved: false,
});

const mdY = (iso: string) => dayjs(iso).format('MM-DD-YYYY');

/**
 * Rows that repeat an earlier row: the same payer and provider in an overlapping period — the API's rule, caught as
 * they are picked. {row index: what it repeats}; the first row of a pair is the one kept.
 */
export function duplicateRates(rows: readonly Pick<PayerRateRowValues, 'payerId' | 'payerName' | 'providerId' | 'fromDate' | 'endDate'>[]) {
  const found = new Map<number, string>();
  const dated = (iso: string) => Boolean(iso) && dayjs(iso).isValid();
  rows.forEach((row, index) => {
    if (!row.payerId || !row.providerId || !dated(row.fromDate) || !dated(row.endDate)) return;
    const earlier = rows.findIndex((other, at) => at < index && other.payerId === row.payerId && other.providerId === row.providerId
      && dated(other.fromDate) && dated(other.endDate)
      && !dayjs(other.fromDate).isAfter(row.endDate, 'day') && !dayjs(row.fromDate).isAfter(other.endDate, 'day'));
    if (earlier >= 0) {
      const other = rows[earlier];
      found.set(index, `Duplicate of rate ${earlier + 1}: ${row.payerName || 'this payer'} with the same provider, `
        + `${mdY(other.fromDate)} to ${mdY(other.endDate)} overlaps. Change the dates or remove one.`);
    }
  });
  return found;
}

/**
 * The Professional Fee in force today among the drawer's dated rows — the server's `current_fee` rule: the newest row
 * dated on or before today, else the soonest still to come. Null when nothing is priced. Payer rates bill it.
 */
export function currentProfessionalFee(rows: FeeScheduleRowValues[], today = dayjs()): number | null {
  const priced = rows.filter((row) => row.effectiveDate && row.professionalFee !== '' && !Number.isNaN(Number(row.professionalFee)));
  const started = priced
    .filter((row) => !dayjs(row.effectiveDate).isAfter(today, 'day'))
    .sort((a, b) => dayjs(b.effectiveDate).valueOf() - dayjs(a.effectiveDate).valueOf());
  const upcoming = priced
    .filter((row) => dayjs(row.effectiveDate).isAfter(today, 'day'))
    .sort((a, b) => dayjs(a.effectiveDate).valueOf() - dayjs(b.effectiveDate).valueOf());
  const row = started[0] ?? upcoming[0];
  return row ? Number(row.professionalFee) : null;
}

/** The values the Add Procedure drawer collects. */
export interface AddCptCodeValues {
  code: string;
  /** Up to four two-character modifiers, one per box, blanks allowed between. */
  modifier: string[];
  description: string;
  category: string;
  ndcNumber: string;
  quantity: string;
  unitOfMeasure: string;
  baseUnits: string;
  /** Work RVU; blank is sent as null. */
  workRvu: string;
  feeSchedule: FeeScheduleRowValues[];
  payerRates: PayerRateRowValues[];
}

/** Keeps the counter under the field and the rule in the schema from drifting apart. */
export const CPT_DESCRIPTION_MAX_LENGTH = 250;
export const CPT_CODE_LENGTH = 5;
/** Modifiers are two characters, and a claim carries at most four of them. */
export const CPT_MODIFIER_LENGTH = 2;
export const CPT_MODIFIER_SLOTS = 4;
export const NDC_INVALID = 'Enter a valid NDC number (e.g. 12345-6789-01)';

/** The fee columns' cap: the server stores 10 digits, 2 of them cents. */
export const FEE_MAX = 99_999_999.99;
export const FEE_MAX_LABEL = '$99,999,999.99';

/** Blank, or an amount the server can store — said on its own box, by its name. */
const fee = (label: string) => z.string().trim()
  .refine((value) => value === '' || /^\d+(\.\d{1,2})?$/.test(value), { message: `${msg.invalid(label).slice(0, -1)} (up to 2 decimal places).`, abort: true })
  .refine((value) => value === '' || Number(value) <= FEE_MAX, msg.max(label, FEE_MAX_LABEL));

/** One row of the fee schedule. Every column is optional until one is filled. */
const feeScheduleRowSchema = z
  .object({
    effectiveDate: z.string().trim(),
    professionalFee: fee('Professional Fee'),
    facilityFee: fee('Facility Fee'),
  })
  .superRefine((row, ctx) => {
    // A price with no date cannot be applied to a claim — the date of service is
    // what picks the row — so the date is required as soon as an amount is typed.
    const priced = row.professionalFee !== '' || row.facilityFee !== '';
    if (priced && row.effectiveDate === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['effectiveDate'],
        message: msg.required('Effective Date'),
      });
    }
  });

const allowedAmount = (label: string, required: boolean) => z.string().trim()
  .refine((value) => !required || value !== '', { message: msg.required(label), abort: true })
  .refine((value) => value === '' || /^\d+(\.\d{1,2})?$/.test(value), { message: msg.invalid(label), abort: true })
  .refine((value) => value === '' || Number(value) <= FEE_MAX, msg.max(label, FEE_MAX_LABEL));

/** One payer rate row: who and what the payer allows, over which period. Overlaps are the server's to judge. */
const payerRateRowSchema = z
  .object({
    id: z.string(),
    payerType: z.string(),
    payerId: z.string().min(1, msg.select('Payer')),
    payerName: z.string(),
    providerId: z.string().min(1, msg.select('Provider')),
    allowedAmount: allowedAmount('Allowed Amount', true),
    facilityAllowedAmount: allowedAmount('Facility Allowed Amount', false),
    fromDate: requiredDate('From Date'),
    endDate: requiredDate('End Date'),
    payerRemoved: z.boolean(),
  })
  .superRefine((row, ctx) => {
    if (row.fromDate && row.endDate && !dayjs(row.endDate).isAfter(dayjs(row.fromDate), 'day')) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: msg.after('End Date', 'From Date') });
    }
  });

/**
 * Validation for the Procedure create form: required, max length, and the code
 * and modifier shapes a claim needs (CPT or HCPCS Level II; two-character
 * modifiers) — the same rules as the API's `billing_formats`. The number inputs
 * accept digits only, so they need no format message of their own.
 *
 * Kept out of the drawer component so a component file only exports components
 * (the repo's fast-refresh lint rule), and so the rules read in one place.
 *
 * Only the code and description are required. The modifier, the medication
 * block, base units and the fee schedule are all optional: the backend does not
 * carry them yet, and a required field with nowhere to be saved would block the
 * form for no gain. Tighten them when the columns land.
 *
 * Uniqueness is not checked here. The list is paginated, so the client only ever
 * holds one page and cannot know whether a code exists elsewhere in the set —
 * the API's `(code_type, code)` constraint owns that, and its rejection is shown
 * on the form.
 */
export const buildAddCptCodeSchema = () =>
  z.object({
    code: z
      .string()
      .trim()
      // Category II and III codes end in a letter, written upper-case, so the
      // stored value is normalised rather than kept exactly as typed.
      .transform((value) => value.toUpperCase())
      .pipe(
        z
          .string()
          .min(1, { message: msg.required('Procedure Code'), abort: true })
          .max(CPT_CODE_LENGTH, msg.maxLength('Procedure Code', CPT_CODE_LENGTH))
          .refine(procedureValid, msg.invalid('Procedure Code')),
      ),
    modifier: z.array(
      z
        .string()
        .trim()
        .transform((value) => value.toUpperCase())
        .pipe(
          z
            .string()
            .max(CPT_MODIFIER_LENGTH, { message: msg.maxLength('Modifier', CPT_MODIFIER_LENGTH), abort: true })
            .refine((value) => value === '' || modifierValid(value), msg.invalid('Modifier')),
        ),
    ),
    description: z
      .string()
      .trim()
      .min(1, msg.required('Description'))
      .max(CPT_DESCRIPTION_MAX_LENGTH, msg.maxLength('Description', CPT_DESCRIPTION_MAX_LENGTH)),
    // Required because the API requires it: `CodeSerializer.validate` refuses a
    // CPT row with no category.
    category: z.string().min(1, msg.select('Category')),
    // Optional; when filled, a valid NDC, sent as 11-digit 5-4-2 (KAN-1734).
    ndcNumber: z
      .string()
      .trim()
      .refine((value) => value === '' || ndcNormalized(value) !== '', NDC_INVALID)
      .transform((value) => value && ndcNormalized(value)),
    quantity: z.string().trim(),
    unitOfMeasure: z.string(),
    baseUnits: z.string().trim(),
    workRvu: z.string().trim(),
    feeSchedule: z.array(feeScheduleRowSchema),
    payerRates: z.array(payerRateRowSchema),
  })
  .superRefine((values, ctx) => {
    // A drug code: its claim line carries the NDC with a dosage and a measure, or the clearing house rejects it (5010).
    if (values.ndcNumber && ndcNormalized(values.ndcNumber)) {
      if (!(Number(values.quantity) > 0)) ctx.addIssue({ code: 'custom', path: ['quantity'], message: msg.required('Quantity') });
      if (!values.unitOfMeasure) ctx.addIssue({ code: 'custom', path: ['unitOfMeasure'], message: msg.select('Unit of Measure') });
    }
    // The same payer and provider twice in an overlapping period: shown on the later row, as the API refuses it.
    duplicateRates(values.payerRates).forEach((message, index) => {
      ctx.addIssue({ code: 'custom', path: ['payerRates', index, 'payerId'], message });
    });
    // A payer rate bills the procedure's Professional Fee: it needs one, and no payer allows more than is billed.
    if (!values.payerRates.length) return;
    const fee = currentProfessionalFee(values.feeSchedule);
    if (fee === null) {
      // The Fee Schedule turns required: its first row's blank boxes say so. No row at all → said under the rates.
      const first = values.feeSchedule[0];
      if (!first) {
        ctx.addIssue({ code: 'custom', path: ['payerRates'], message: 'Add a Professional Fee in the Fee Schedule first — payer rates bill it.' });
        return;
      }
      if (!first.effectiveDate) ctx.addIssue({ code: 'custom', path: ['feeSchedule', 0, 'effectiveDate'], message: msg.required('Effective Date') });
      if (!first.professionalFee) ctx.addIssue({ code: 'custom', path: ['feeSchedule', 0, 'professionalFee'], message: msg.required('Professional Fee') });
      return;
    }
    values.payerRates.forEach((row, index) => {
      (['allowedAmount', 'facilityAllowedAmount'] as const).forEach((field) => {
        if (row[field] !== '' && Number(row[field]) > fee) {
          const label = field === 'allowedAmount' ? 'Allowed Amount' : 'Facility Allowed Amount';
          ctx.addIssue({ code: 'custom', path: ['payerRates', index, field], message: msg.max(label, `the Professional Fee ($${fee.toFixed(2)})`) });
        }
      });
    });
  });

/** The API's payer rate fields, as the drawer's row fields name them. */
const RATE_FIELD: Record<string, keyof PayerRateRowValues> = {
  payer: 'payerId', provider: 'providerId', allowed_amount: 'allowedAmount', rate: 'allowedAmount',
  facility_allowed_amount: 'facilityAllowedAmount', from_date: 'fromDate', end_date: 'endDate',
};

/**
 * A save's `payer_rates` refusals ({payer_rates: [{}, {payer: ["…"]}, …]}) as row field errors, so each shows under
 * the box it is about instead of one message at the top. Empty when the body has none per row.
 */
export function payerRateErrors(body: unknown): { index: number; field: keyof PayerRateRowValues; message: string }[] {
  const rows = (body as { payer_rates?: unknown } | null)?.payer_rates;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row, index) => (row && typeof row === 'object' && !Array.isArray(row)
    ? Object.entries(row as Record<string, unknown>).flatMap(([key, value]) => {
      const message = Array.isArray(value) ? value.find((v) => typeof v === 'string') : typeof value === 'string' ? value : undefined;
      return message ? [{ index, field: RATE_FIELD[key] ?? 'payerId', message }] : [];
    })
    : []));
}
