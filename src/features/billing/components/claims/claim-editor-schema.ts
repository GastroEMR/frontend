import { z } from 'zod';
import { modifierValid } from '../../../../lib/billing-formats';
import { isNotFuture, msg, optionalDate, optionalMatching, optionalShape, requiredDate, requiredDob, requiredShape, text } from '../../../../lib/field-schemas';
import type {
  ClaimDetail,
  ClaimLineWritePrimaryAdjustmentsItem,
  PatchedClaimWrite,
  ScrubProblem,
} from '../../../../sdk/schemas';
import { formatMoney } from '../../../../lib/formatters';
import { asStrings, isMoney } from '../billing-format';
import { cobLineIssues } from '../remits/secondary-cob-schema';

export const MAX_DIAGNOSES = 12;
export const MAX_POINTERS = 4;
export const MAX_MODIFIERS = 4;
export const MAX_LINES = 50;

/** Diagnosis pointer letters: the claim's first diagnosis is A, the twelfth L. */
export const POINTER_LETTERS = 'ABCDEFGHIJKL';

/** A required amount with at most two decimals. */
const amount = (label: string) => requiredShape(isMoney, label);
/** The most units one claim line may bill (the API refuses more). */
const MAX_UNITS = 9999;

/**
 * A secondary claim's line COB: what the primary payer paid, when, and its adjustments (group · reason · amount),
 * edited in Primary Payer (EOB). Empty on a primary claim.
 */
const carrySchema = z.object({
  paid: z.string(),
  paidDate: z.string(),
  adjustments: z.array(z.object({ group: z.string(), code: z.string(), amount: z.string() })),
  /** Never typed: where the line's "does not balance" error is reported. */
  leftOver: z.string().optional(),
});
export type LineCarry = z.infer<typeof carrySchema>;
const NO_CARRY: LineCarry = { paid: '', paidDate: '', adjustments: [] };

const diagnosisSchema = z.object({
  /** The ICD code's uuid in the code master. */
  uuid: z.string(),
  code: z.string(),
  description: z.string(),
});

/** A code master's unit as the claim's NDC Measure (5010: UN, ML, GR, F2, ME): the master's milligram is `MG`, "each" is a unit. */
export const ndcUnitOfMaster = (unit: string | null | undefined): string => {
  const value = ({ MG: 'ME', EA: 'UN' } as Record<string, string>)[(unit ?? '').toUpperCase()] ?? (unit ?? '').toUpperCase();
  return ['UN', 'ML', 'GR', 'F2', 'ME'].includes(value) ? value : '';
};

const lineSchema = z.object({
  procedure: z.string().min(1, msg.select('Procedure')),
  /** What the picker shows for the code before any search ("43239 - EGD biopsy"). */
  procedureLabel: z.string(),
  modifiers: z.array(optionalShape(modifierValid, 'Modifier')).max(MAX_MODIFIERS, msg.max('Modifiers', MAX_MODIFIERS)),
  // Whole units only (1, 2, 3 …): a claim bills a count of services, never part of one.
  units: z.string().trim().min(1, { message: msg.required('Units'), abort: true })
    .refine((value) => /^\d+$/.test(value), { message: 'Units must be a whole number.', abort: true })
    .refine((value) => Number(value) >= 1, msg.min('Units', 1))
    .refine((value) => Number(value) <= MAX_UNITS, msg.max('Units', MAX_UNITS)),
  pos: z.string().trim().regex(/^\d{2}$/, msg.invalid('POS')),
  serviceDate: requiredDate('DOS'),
  charge: amount('Billed Amount').refine((value) => Number(value) > 0, msg.min('Billed Amount', formatMoney(0.01, { symbol: true }))),
  /** Diagnosis uuids, so a reorder or a removal above keeps every line pointing at the same codes. */
  pointers: z.array(z.string()).min(1, msg.selectOne).max(MAX_POINTERS, msg.max('Diagnosis Pointers', MAX_POINTERS)),
  ndcCode: optionalMatching(/^[\d-]{10,13}$/, msg.invalid('NDC')),
  ndcQuantity: optionalMatching(/^\d+(\.\d{1,3})?$/, msg.invalid('NDC Dosage')),
  ndcUnit: text('NDC Measure', 2),
  carry: carrySchema,
});

/** Box 14's label, as the editor shows it. */
export const CONDITION_DATE_LABEL = 'Date of Current Illness / Injury';

/** Box 10: any of employment, auto or other accident ticked. */
export const hasCondition = (values: { employmentRelated: boolean; autoAccident: boolean; otherAccident: boolean }) =>
  values.employmentRelated || values.autoAccident || values.otherAccident;

export const claimEditorSchema = z
  .object({
    insurance: z.string().min(1, msg.select('Policy')),
    renderingProvider: z.string(),
    orderingProvider: z.string(),
    referringProvider: text('Referring Provider', 60),
    referringNpi: optionalMatching(/^\d{10}$/, msg.invalid('NPI Number')),
    serviceLocation: z.string(),
    /** The visit's date (the appointment's), editable; every line is sent with it. */
    serviceDate: requiredDob('Date of Service'),
    priorAuthorization: text('Prior Authorization', 64),
    payerClaimNumber: text('Payer Claim Number', 32),
    employmentRelated: z.boolean(),
    autoAccident: z.boolean(),
    otherAccident: z.boolean(),
    autoAccidentState: optionalMatching(/^[A-Za-z]{2}$/, msg.invalid('Accident State')),
    /** Box 14: the accident / injury date. Claim.MD has no separate accident date; it goes as `cond_date`. */
    conditionDate: optionalDate(CONDITION_DATE_LABEL).refine((value) => !value || isNotFuture(value), msg.notFuture(CONDITION_DATE_LABEL)),
    notes: z.string(),
    diagnoses: z.array(diagnosisSchema).max(MAX_DIAGNOSES, msg.max('Diagnoses', MAX_DIAGNOSES)),
    lines: z.array(lineSchema).max(MAX_LINES, msg.max('Lines', MAX_LINES)),
  })
  .superRefine((values, ctx) => {
    if (values.autoAccident && !values.autoAccidentState.trim()) {
      ctx.addIssue({ code: 'custom', path: ['autoAccidentState'], message: msg.required('Accident State') });
    }
    // Box 10 answered Yes: the payer needs the date the illness / injury began (box 14).
    if (hasCondition(values) && !values.conditionDate) {
      ctx.addIssue({ code: 'custom', path: ['conditionDate'], message: msg.required(CONDITION_DATE_LABEL) });
    }
    if (values.conditionDate && values.serviceDate && values.conditionDate > values.serviceDate) {
      ctx.addIssue({ code: 'custom', path: ['conditionDate'], message: msg.notAfter(CONDITION_DATE_LABEL, 'Date of Service') });
    }
    // A pointer must name a diagnosis the claim still has.
    const known = new Set(values.diagnoses.map((diagnosis) => diagnosis.uuid));
    values.lines.forEach((line, index) => {
      if (line.pointers.length && !line.pointers.some((uuid) => known.has(uuid))) {
        ctx.addIssue({ code: 'custom', path: ['lines', index, 'pointers'], message: msg.selectOne });
      }
    });
  });

/** Create Claim: a claim leaves that screen with at least one ICD and one CPT code. */
export const claimCreateSchema = claimEditorSchema.superRefine((values, ctx) => {
  if (!values.diagnoses.length) ctx.addIssue({ code: 'custom', path: ['diagnoses'], message: msg.required('ICD Code') });
  if (!values.lines.length) ctx.addIssue({ code: 'custom', path: ['lines'], message: msg.required('CPT Code') });
});

/**
 * A secondary claim also checks each line's COB as Post ERA's dialog does: the primary's paid amount, complete
 * adjustments, no CO-45, and charge − paid − adjustments = $0.00 (`cobLineIssues`).
 */
export const secondaryClaimEditorSchema = claimEditorSchema.superRefine((values, ctx) => {
  values.lines.forEach((line, index) => {
    cobLineIssues({ charge: lineTotal(line).toFixed(2), ...line.carry }).forEach(({ path, message }) => {
      ctx.addIssue({ code: 'custom', path: ['lines', index, 'carry', ...path], message });
    });
  });
});

export type ClaimEditorValues = z.infer<typeof claimEditorSchema>;
export type ClaimLineValues = ClaimEditorValues['lines'][number];

const asNumbers = (value: unknown): number[] => (Array.isArray(value) ? value.map(Number) : []);

/** Always four boxes, the claim's modifiers first. */
export const fourBoxes = (modifiers: string[]) => [...modifiers, '', '', '', ''].slice(0, MAX_MODIFIERS);

/** A new, empty service line on the claim's date of service. */
export const emptyLine = (serviceDate: string, pos: string, firstDiagnosis?: string): ClaimLineValues => ({
  procedure: '',
  procedureLabel: '',
  modifiers: fourBoxes([]),
  units: '1',
  pos,
  serviceDate,
  charge: '',
  pointers: firstDiagnosis ? [firstDiagnosis] : [],
  ndcCode: '',
  ndcQuantity: '',
  ndcUnit: '',
  carry: { ...NO_CARRY, adjustments: [] },
});

/** The claim as the editor holds it — diagnoses and lines already in claim order (the API sorts by sequence / line number). */
export function fromClaim(claim: ClaimDetail): ClaimEditorValues {
  const diagnoses = claim.diagnoses.map((d) => ({ uuid: d.code_uuid, code: d.code, description: d.description }));
  return {
    insurance: claim.insurance.uuid,
    renderingProvider: claim.rendering_provider?.uuid ?? '',
    orderingProvider: claim.ordering_provider?.uuid ?? '',
    referringProvider: claim.referring_provider_name,
    referringNpi: claim.referring_provider_npi,
    serviceLocation: claim.service_location?.uuid ?? '',
    serviceDate: claim.service_date,
    priorAuthorization: claim.prior_authorization,
    payerClaimNumber: claim.payer_claim_number,
    employmentRelated: claim.employment_related,
    autoAccident: claim.auto_accident,
    otherAccident: claim.other_accident,
    autoAccidentState: claim.auto_accident_state,
    conditionDate: claim.condition_date ?? '',
    notes: claim.notes,
    diagnoses,
    lines: claim.lines.map((line) => ({
      procedure: line.procedure_uuid,
      procedureLabel: `${line.procedure_code} - ${line.procedure_description}`,
      modifiers: fourBoxes(asStrings(line.modifiers)),
      units: String(Math.max(1, Math.round(Number(line.units)))),
      pos: line.place_of_service,
      serviceDate: line.service_date,
      charge: perUnit(line.charge, line.units),
      pointers: asNumbers(line.diagnosis_pointers).flatMap((n) => (diagnoses[n - 1] ? [diagnoses[n - 1].uuid] : [])),
      ndcCode: line.ndc_code,
      ndcQuantity: line.ndc_quantity ?? '',
      ndcUnit: line.ndc_unit,
      carry: {
        paid: line.primary_paid == null ? '' : Number(line.primary_paid).toFixed(2),
        paidDate: line.primary_paid_date ?? '',
        adjustments: (Array.isArray(line.primary_adjustments) ? line.primary_adjustments : []).map((a: Record<string, unknown>) => ({
          group: String(a.group ?? ''), code: String(a.code ?? ''), amount: Number(a.amount ?? 0).toFixed(2),
        })),
      },
    })),
  };
}

/** The API keeps a line's total charge; the form edits the Billed Amount per unit. */
export const perUnit = (charge: string, units: string) =>
  (Number(units) > 0 ? Number(charge) / Number(units) : Number(charge)).toFixed(2);
// shortcut: a stored total that does not divide evenly by its units (100 / 3) saves back a cent off; keep the total in the form if that matters.
export const lineTotal = (line: { charge: string; units: string }) => (Number(line.charge) || 0) * (Number(line.units) || 0);

/**
 * The PATCH body: header fields, the diagnoses in claim order (ICD uuids), and
 * every line — the API replaces both lists whole and re-scrubs.
 */
export function toClaimPayload(values: ClaimEditorValues): PatchedClaimWrite {
  const position = new Map(values.diagnoses.map((diagnosis, index) => [diagnosis.uuid, index + 1]));
  return {
    insurance: values.insurance,
    rendering_provider: values.renderingProvider || null,
    ordering_provider: values.orderingProvider || null,
    referring_provider_name: values.referringProvider.trim(),
    referring_provider_npi: values.referringNpi.trim(),
    service_location: values.serviceLocation || null,
    service_date: values.serviceDate,
    prior_authorization: values.priorAuthorization.trim(),
    payer_claim_number: values.payerClaimNumber.trim(),
    employment_related: values.employmentRelated,
    auto_accident: values.autoAccident,
    other_accident: values.otherAccident,
    auto_accident_state: values.autoAccident ? values.autoAccidentState.trim().toUpperCase() : '',
    // Only kept while box 10 says the condition is related; unticking them all clears it.
    condition_date: hasCondition(values) && values.conditionDate ? values.conditionDate : null,
    notes: values.notes,
    diagnoses: values.diagnoses.map((diagnosis) => diagnosis.uuid),
    lines: values.lines.map((line) => ({
      procedure: line.procedure,
      modifiers: line.modifiers.map((modifier) => modifier.trim().toUpperCase()).filter(Boolean),
      units: line.units.trim(),
      place_of_service: line.pos.trim(),
      // One date of service per claim: the lines follow the header's.
      service_date: values.serviceDate,
      charge: lineTotal(line).toFixed(2),
      // Ticked boxes carry no order: A before B, as the claim prints them.
      diagnosis_pointers: line.pointers.flatMap((uuid) => position.get(uuid) ?? []).sort((a, b) => a - b),
      ndc_code: line.ndcCode.trim(),
      ndc_quantity: line.ndcQuantity.trim() || null,
      ndc_unit: line.ndcUnit.trim().toUpperCase(),
      primary_paid: line.carry.paid.trim() ? Number(line.carry.paid).toFixed(2) : null,
      primary_paid_date: line.carry.paidDate || null,
      primary_adjustments: line.carry.adjustments.map((a): ClaimLineWritePrimaryAdjustmentsItem => ({
        group: a.group.toUpperCase(), code: a.code.trim().toUpperCase(), amount: Number(a.amount).toFixed(2),
      })),
    })),
  };
}

/** The scrub problems the API filed under one editor key (`payer`, `lines.2`, `diagnoses.1`…). */
export const problemsAt = (problems: readonly ScrubProblem[], field: string) =>
  problems.filter((problem) => problem.field === field);

/** A scrub key as the summary names it: `lines.2` → "Line 2", `diagnoses.3` → "Diagnosis C". */
export function scrubFieldLabel(field: string): string {
  const [head, index] = field.split('.');
  if (head === 'lines') return index ? `Line ${index}` : 'Lines';
  if (head === 'diagnoses') return index ? `Diagnosis ${POINTER_LETTERS[Number(index) - 1] ?? index}` : 'Diagnoses';
  return head.split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

/** A note on the claim (`POST claims/<uuid>/notes/`). */
export const claimNoteSchema = z.object({
  message: z.string().trim().min(1, msg.required('Note')).max(2000, msg.maxLength('Note', 2000)),
});

export type ClaimNoteValues = z.infer<typeof claimNoteSchema>;
