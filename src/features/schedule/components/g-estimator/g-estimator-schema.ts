import { z } from 'zod';
import { msg, required, requiredDate, requiredSelect, text } from '../../../../lib/field-schemas';
import type { EstimateNetworkEnum, EstimateProviderRoleEnum, EstimateRatePlaceEnum, GEstimate, PatchedGEstimate } from '../../../../sdk/schemas';
import { ELIGIBILITY_SERVICES, type EligibilityServiceKey } from '../../constants/g-estimator';

const MONEY = /^\d{1,8}(\.\d{1,2})?$/;
const money = (label: string) =>
  z.string().trim().refine((value) => value === '' || MONEY.test(value), msg.invalid(label));

const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;
const percent = (label: string) =>
  z.string().trim().refine((value) => value === '' || (PERCENT.test(value) && Number(value) <= 100), msg.between(label, 0, 100));

const units = z
  .string()
  .trim()
  .min(1, { message: msg.required('Units'), abort: true })
  .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 999, msg.between('Units', 1, 999));

const procedureLine = z.object({
  procedure: requiredSelect('Procedure Code'),
  code: z.string(),
  description: z.string(),
  provider_role: z.enum(['main', 'other1', 'other2', 'other3']),
  units,
  modifier: text('Modifier', 11).refine(
    (value) => modifierSlots(value).every((slot) => slot === '' || /^[A-Z0-9]{2}$/.test(slot)),
    msg.invalid('Modifier'),
  ),
  place: z.enum(['non_facility', 'facility']),
  billed_per_unit: money('Billed Per Unit'),
  allowed_per_unit: money('Allowed Per Unit'),
  percent_of_allowed: z.string(),
  apply_deductible: z.boolean(),
  apply_coinsurance: z.boolean(),
  apply_copay: z.boolean(),
  // Read only, from the server: the charge master's fees and the payer's contract per place.
  professional_fee: z.string().nullable(),
  facility_fee: z.string().nullable(),
  allowed_non_facility: z.string().nullable(),
  allowed_facility: z.string().nullable(),
  rate_status: z.string(),
});

export const gEstimatorSchema = z.object({
  patient_account: text('Patient Account', 64),
  encounter_id: text('Encounter ID', 64),
  diagnosis_code: required('Diagnosis Code').max(64, msg.maxLength('Diagnosis Code', 64)),
  previous_balance: text('Previous Balance', 32),
  patient_insurance: z.string(),
  scheduled_dos: requiredDate('Scheduled DOS'),
  main_provider: requiredSelect('Main Provider'),
  other_provider_1: z.string(),
  other_provider_2: z.string(),
  other_provider_3: z.string(),
  place_of_service: requiredSelect('Place of Service'),
  network: z.enum(['all', 'in', 'out']),
  services: z.record(z.string(), z.boolean()),
  procedures: z.array(procedureLine).min(1, msg.required('Procedures')),
  copay: money('Copay'),
  coinsurance_percent: percent('Coinsurance'),
  deductible: money('Deductible'),
  oop_remaining: money('Out-of-Pocket Remaining'),
  patient_note: text('Note for Patient', 2000),
});

/**
 * Step 2's save: every line needs its expected charge, as a Good Faith Estimate states it. Not step 1's —
 * that save leaves Billed blank on purpose so the server fills it from the charge master.
 */
export const missingBilled = (procedures: { billed_per_unit: string }[]) =>
  procedures.flatMap((line, index) => (line.billed_per_unit.trim() ? [] : [index]));

export type GEstimatorValues = z.infer<typeof gEstimatorSchema>;
export type ProcedureLineValues = GEstimatorValues['procedures'][number];

/** CMS facility places of service bill the facility rate; anything else (office 11, home…) the non-facility one. */
const FACILITY_POS = new Set(['19', '21', '22', '23', '24', '26', '31', '34', '41', '42', '51', '52', '53', '56', '61']);
/** The line's place for a location's Place of Service, stored as `Ambulatory Surgical Center (24)`. */
export const placeFor = (placeOfService: string): ProcedureLineValues['place'] =>
  FACILITY_POS.has(/\((\d{2})\)\s*$/.exec(placeOfService)?.[1] ?? '') ? 'facility' : 'non_facility';

export const emptyLine = (): ProcedureLineValues => ({
  procedure: '', code: '', description: '', provider_role: 'main', units: '1', modifier: '',
  place: 'non_facility', billed_per_unit: '', allowed_per_unit: '', percent_of_allowed: '100',
  apply_deductible: true, apply_coinsurance: true, apply_copay: true,
  professional_fee: null, facility_fee: null, allowed_non_facility: null, allowed_facility: null, rate_status: 'not_found',
});

const str = (value: string | null | undefined) => value ?? '';

/** Modifiers are stored comma separated (the CPT master's column) and shown dash separated: `26,LT` ↔ `26-LT`. */
export const showModifiers = (stored: string | null | undefined) => (stored ?? '').split(',').join('-');
const storeModifiers = (shown: string) => shown.split('-').filter(Boolean).join(',');
/** A line carries up to four modifiers (CMS-1500 24D). */
export const MODIFIER_SLOTS = 4;
/** The four boxes of a shown value: `26--LT` → `['26', '', 'LT', '']`. */
export const modifierSlots = (shown: string | null | undefined) =>
  Array.from({ length: MODIFIER_SLOTS }, (_, i) => (shown ?? '').split('-')[i] ?? '');

/** The API's estimate (or the unsaved draft) as the form holds it. */
export function toFormValues(estimate: GEstimate): GEstimatorValues {
  const services = Object.fromEntries(
    ELIGIBILITY_SERVICES.map(({ key }) => [key, Boolean(estimate[key as EligibilityServiceKey])]),
  );
  const lines = estimate.procedures ?? [];
  return {
    patient_account: str(estimate.patient_account),
    encounter_id: str(estimate.encounter_id),
    diagnosis_code: str(estimate.diagnosis_code),
    previous_balance: str(estimate.previous_balance),
    patient_insurance: str(estimate.insurance?.uuid),
    scheduled_dos: str(estimate.scheduled_dos),
    main_provider: str(estimate.main_provider),
    other_provider_1: str(estimate.other_provider_1),
    other_provider_2: str(estimate.other_provider_2),
    other_provider_3: str(estimate.other_provider_3),
    place_of_service: str(estimate.place_of_service),
    network: estimate.network ?? 'all',
    services,
    procedures: lines.length
      ? lines.map((line) => ({
          procedure: line.procedure,
          code: line.code,
          description: line.description,
          provider_role: line.provider_role ?? 'main',
          units: String(line.units ?? 1),
          modifier: showModifiers(line.modifier),
          place: line.place ?? 'non_facility',
          billed_per_unit: str(line.billed_per_unit),
          allowed_per_unit: str(line.allowed_per_unit),
          percent_of_allowed: String(Number(line.percent_of_allowed ?? 100)),
          apply_deductible: line.apply_deductible ?? true,
          apply_coinsurance: line.apply_coinsurance ?? true,
          apply_copay: line.apply_copay ?? true,
          professional_fee: line.professional_fee,
          facility_fee: line.facility_fee,
          allowed_non_facility: line.allowed_non_facility,
          allowed_facility: line.allowed_facility,
          rate_status: line.rate_status,
        }))
      : [emptyLine()],
    copay: str(estimate.copay),
    coinsurance_percent: estimate.coinsurance_percent == null ? '' : String(Number(estimate.coinsurance_percent)),
    deductible: str(estimate.deductible),
    oop_remaining: str(estimate.oop_remaining),
    patient_note: str(estimate.patient_note),
  };
}

const ROLE_FIELD = {
  main: 'main_provider', other1: 'other_provider_1', other2: 'other_provider_2', other3: 'other_provider_3',
} as const;

/**
 * Each line is priced from its own provider's contract with the policy's payer, and the server fills only a blank
 * allowed. So when the insurance, or the provider a line's role points at, changed since the last save, that line's
 * allowed is cleared to be priced again — an amount for the old payer or provider would otherwise stay.
 */
export function clearStaleAllowed(values: GEstimatorValues, before: Partial<GEstimatorValues> | undefined): GEstimatorValues {
  if (!before) return values;
  const insuranceChanged = values.patient_insurance !== before.patient_insurance;
  return {
    ...values,
    procedures: values.procedures.map((line) => {
      const field = ROLE_FIELD[line.provider_role];
      return insuranceChanged || values[field] !== before[field] ? { ...line, allowed_per_unit: '' } : line;
    }),
  };
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

/**
 * The form as the API body. A line's billed stays as the form has it (Back → Next keeps what step 2
 * typed); a blank one — a new line, or one whose code was just changed — takes the charge master's price.
 */
export function toPayload(values: GEstimatorValues): PatchedGEstimate {
  return {
    patient_account: values.patient_account,
    encounter_id: values.encounter_id,
    diagnosis_code: values.diagnosis_code,
    previous_balance: values.previous_balance,
    patient_insurance: orNull(values.patient_insurance),
    scheduled_dos: values.scheduled_dos,
    main_provider: values.main_provider,
    other_provider_1: orNull(values.other_provider_1),
    other_provider_2: orNull(values.other_provider_2),
    other_provider_3: orNull(values.other_provider_3),
    place_of_service: values.place_of_service as PatchedGEstimate['place_of_service'],
    network: values.network as EstimateNetworkEnum,
    ...values.services,
    procedures: values.procedures.map((line) => ({
      procedure: line.procedure,
      provider_role: line.provider_role as EstimateProviderRoleEnum,
      units: Number(line.units),
      modifier: storeModifiers(line.modifier),
      place: line.place as EstimateRatePlaceEnum,
      billed_per_unit: orNull(line.billed_per_unit),
      allowed_per_unit: orNull(line.allowed_per_unit),
      percent_of_allowed: line.percent_of_allowed || '100',
      apply_deductible: line.apply_deductible,
      apply_coinsurance: line.apply_coinsurance,
      apply_copay: line.apply_copay,
    })) as PatchedGEstimate['procedures'],
    copay: orNull(values.copay),
    coinsurance_percent: orNull(values.coinsurance_percent),
    deductible: orNull(values.deductible),
    oop_remaining: orNull(values.oop_remaining),
    patient_note: values.patient_note,
  };
}

/**
 * What a place bills per unit, from the code's fees — the server's rule:
 * Non-Facility the professional fee, Facility the professional plus the
 * facility fee. Null when the code has no price.
 */
export function billedFor(place: string, fees: Pick<ProcedureLineValues, 'professional_fee' | 'facility_fee'>): string | null {
  if (fees.professional_fee === null) return null;
  const professional = Number(fees.professional_fee);
  const total = place === 'facility' ? professional + Number(fees.facility_fee ?? 0) : professional;
  return total.toFixed(2);
}

/** The payer's contracted allowed for a place, from the fee schedule (null = no contract row). */
export const allowedFor = (place: string, line: Pick<ProcedureLineValues, 'allowed_non_facility' | 'allowed_facility'>) =>
  place === 'facility' ? line.allowed_facility : line.allowed_non_facility;

const num = (value: string) => (MONEY.test(value.trim()) ? Number(value) : 0);
const cents = (value: number) => Math.round(value * 100) / 100;

export interface LineShare {
  allowed: number;
  deductible: number;
  coinsurance: number;
  copay: number;
  patient: number;
  insurance: number;
}

/**
 * The server's `estimate_breakdown`, live while staff type — line by line, as the payer adjudicates:
 * line allowed = units × allowed × % of allowed; the deductible (Apply) is used up in line order, up to each line's
 * allowed; coinsurance (Apply) = % × (line allowed − its deductible); the copay (Apply) once per visit, up to what is
 * left of the line. The patient's share is capped at the out-of-pocket left, used up in line order (`oop_remaining`
 * blank = no cap known); insurance pays the rest of each line's allowed.
 */
export function estimateBreakdown(
  values: Pick<GEstimatorValues, 'procedures' | 'copay' | 'coinsurance_percent' | 'deductible' | 'oop_remaining'>,
) {
  let deductibleLeft = num(values.deductible);
  let copayLeft = num(values.copay);
  let oopLeft = values.oop_remaining.trim() === '' ? null : num(values.oop_remaining);
  const rate = (Number(values.coinsurance_percent) || 0) / 100;
  const lines: LineShare[] = values.procedures.map((line) => {
    const share = line.percent_of_allowed === '' ? 100 : Number(line.percent_of_allowed);
    const allowed = cents((Number(line.units) || 0) * num(line.allowed_per_unit) * share / 100);
    const deductible = line.apply_deductible ? Math.min(deductibleLeft, allowed) : 0;
    deductibleLeft = cents(deductibleLeft - deductible);
    const coinsurance = line.apply_coinsurance ? cents((allowed - deductible) * rate) : 0;
    const copay = line.apply_copay ? Math.max(0, Math.min(copayLeft, cents(allowed - deductible - coinsurance))) : 0;
    copayLeft = cents(copayLeft - copay);
    let patient = cents(deductible + coinsurance + copay);
    if (oopLeft !== null) {
      patient = Math.min(patient, oopLeft);
      oopLeft = cents(oopLeft - patient);
    }
    return { allowed, deductible, coinsurance, copay, patient, insurance: cents(allowed - patient) };
  });
  const sum = (key: keyof LineShare) => cents(lines.reduce((total, line) => total + line[key], 0));
  const allowed = sum('allowed');
  const patientDue = sum('patient');
  return {
    lines,
    allowed,
    deductible: sum('deductible'),
    coinsurance: sum('coinsurance'),
    copay: sum('copay'),
    patientDue,
    insurancePayment: cents(allowed - patientDue),
  };
}
