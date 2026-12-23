import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import type { GEstimate } from '../../../../sdk/schemas';
import { allowedFor, billedFor, clearStaleAllowed, emptyLine, placeFor, estimateBreakdown, gEstimatorSchema, missingBilled, modifierSlots, showModifiers, toFormValues, toPayload } from './g-estimator-schema';

const line = (units: string, billed: string, allowed: string) => ({ ...emptyLine(), units, billed_per_unit: billed, allowed_per_unit: allowed });

const shares = (procedures: ReturnType<typeof line>[], amounts: Partial<Record<'copay' | 'coinsurance_percent' | 'deductible' | 'oop_remaining', string>> = {}) =>
  estimateBreakdown({ procedures, copay: '', coinsurance_percent: '', deductible: '', oop_remaining: '', ...amounts });

describe('estimateBreakdown', () => {
  it('the deductible is used up line by line, then coinsurance on what is left, the patient never past the allowed', () => {
    const totals = shares([line('2', '250', '100'), line('1', '400', '')], { copay: '30', deductible: '500' });
    expect(totals).toMatchObject({ allowed: 200, deductible: 200, coinsurance: 0, copay: 0, patientDue: 200, insurancePayment: 0 });
  });

  it('charges the copay once per visit, on the first line that applies it', () => {
    const totals = shares([line('1', '300', '158.55'), line('1', '400', '225.87')], { copay: '20' });
    expect(totals.lines.map((share) => share.copay)).toEqual([20, 0]);
    expect(totals).toMatchObject({ allowed: 384.42, patientDue: 20, insurancePayment: 364.42 });
  });

  it('a waived share is not charged on that line', () => {
    const waived = { ...line('1', '300', '158.55'), apply_copay: false, apply_deductible: false };
    const totals = shares([waived, line('1', '400', '225.87')], { copay: '20', deductible: '50', coinsurance_percent: '20' });
    // Line 1: 20 % × 158.55 = 31.71. Line 2: deductible 50, 20 % × 175.87 = 35.17, the copay 20.
    expect(totals.lines.map((share) => share.patient)).toEqual([31.71, 105.17]);
    expect(totals.patientDue).toBe(136.88);
  });

  it('prices a line at its % of allowed (multiple-procedure reduction)', () => {
    const totals = shares([line('1', '900', '1000'), { ...line('1', '600', '400'), percent_of_allowed: '50' }], { coinsurance_percent: '10' });
    expect(totals).toMatchObject({ allowed: 1200, coinsurance: 120, patientDue: 120, insurancePayment: 1080 });
  });

  it('caps the patient due at the out-of-pocket left; blank = no cap', () => {
    const procedures = [line('1', '900', '1000')];
    const amounts = { copay: '15', coinsurance_percent: '50', deductible: '500' };
    expect(shares(procedures, amounts).patientDue).toBe(765); // 500 + 50 % × 500 + 15
    expect(shares(procedures, { ...amounts, oop_remaining: '300' })).toMatchObject({ patientDue: 300, insurancePayment: 700 });
    expect(shares(procedures, { ...amounts, oop_remaining: '0' }).patientDue).toBe(0);
  });
});

describe('reference gEstimator (fixture rates, 99213 + 99214, deductible and coinsurance waived)', () => {
  const reference = (allowed13: string, allowed14: string) => [
    { ...line('1', '300', allowed13), apply_deductible: false, apply_coinsurance: false, apply_copay: false },
    { ...line('1', '400', allowed14), apply_deductible: false, apply_coinsurance: false, apply_copay: false },
  ];
  const amounts = { deductible: '500', coinsurance_percent: '20' };

  it('Non-Facility: $158.55 + $225.87 = $384.42 allowed, all of it insurance', () => {
    const totals = shares(reference('158.55', '225.87'), amounts);
    expect(totals).toMatchObject({ allowed: 384.42, patientDue: 0, insurancePayment: 384.42 });
    expect(totals.lines.map((share) => share.insurance)).toEqual([158.55, 225.87]);
  });

  it('Facility: $107.67 + $158.50 = $266.17 allowed', () => {
    expect(shares(reference('107.67', '158.50'), amounts).allowed).toBe(266.17);
  });

  it('picks each place\'s contracted allowed, and none when the contract has no row', () => {
    const contract = { allowed_non_facility: '158.55', allowed_facility: '107.67' };
    expect([allowedFor('non_facility', contract), allowedFor('facility', contract)]).toEqual(['158.55', '107.67']);
    expect(allowedFor('facility', { allowed_non_facility: null, allowed_facility: null })).toBeNull();
  });

  it('uses up the out-of-pocket cap line by line; insurance pays the rest of each line', () => {
    const lines = [line('1', '300', '150'), line('1', '400', '225.87')];
    const totals = shares(lines, { deductible: '100', coinsurance_percent: '20', oop_remaining: '120' });
    expect(totals.lines.map((share) => [share.patient, share.insurance])).toEqual([[110, 40], [10, 215.87]]);
    expect(totals).toMatchObject({ patientDue: 120, insurancePayment: 255.87 });
  });

  it('a line with no allowed adds nothing to either side', () => {
    const totals = shares([line('1', '300', ''), line('1', '400', '225.87')], { copay: '20' });
    expect(totals.lines[0]).toEqual({ allowed: 0, deductible: 0, coinsurance: 0, copay: 0, patient: 0, insurance: 0 });
    expect(totals).toMatchObject({ allowed: 225.87, copay: 20, patientDue: 20 });
  });
});

describe('clearStaleAllowed', () => {
  const values = {
    patient_account: '', encounter_id: '', diagnosis_code: '', previous_balance: '', scheduled_dos: '2026-10-06',
    patient_insurance: 'policy-a', main_provider: 'doc', other_provider_1: 'anes-1', other_provider_2: '', other_provider_3: '',
    place_of_service: '', network: 'all' as const, services: {}, copay: '', coinsurance_percent: '', deductible: '', oop_remaining: '',
    patient_note: '',
    procedures: [{ ...emptyLine(), allowed_per_unit: '700' }, { ...emptyLine(), provider_role: 'other1' as const, allowed_per_unit: '400' }],
  };

  it('keeps every allowed when nothing a line is priced from changed', () => {
    expect(clearStaleAllowed(values, values).procedures.map((line) => line.allowed_per_unit)).toEqual(['700', '400']);
  });

  it('clears only the lines of the provider that changed', () => {
    const before = { ...values, other_provider_1: 'anes-2' };
    expect(clearStaleAllowed(values, before).procedures.map((line) => line.allowed_per_unit)).toEqual(['700', '']);
  });

  it('clears every line when the insurance changed', () => {
    const before = { ...values, patient_insurance: 'policy-b' };
    expect(clearStaleAllowed(values, before).procedures.map((line) => line.allowed_per_unit)).toEqual(['', '']);
  });
});

describe('modifiers', () => {
  it('shows the stored list dash separated and stores it back comma separated', () => {
    expect(showModifiers('26,59,LT,RT')).toBe('26-59-LT-RT');
    expect(showModifiers(null)).toBe('');
    const body = toPayload({
      patient_account: '', encounter_id: '', diagnosis_code: '', previous_balance: '', scheduled_dos: '2026-10-06',
      patient_insurance: '', main_provider: 'p', other_provider_1: '', other_provider_2: '', other_provider_3: '', place_of_service: '',
      network: 'all', services: {}, copay: '', coinsurance_percent: '', deductible: '', oop_remaining: '', patient_note: '',
      procedures: [{ ...emptyLine(), procedure: 'c', modifier: '26-LT' }],
    });
    expect(body.procedures?.[0].modifier).toBe('26,LT');
  });

  it('splits into four boxes, keeps a skipped box while editing and stores only the filled ones', () => {
    expect(modifierSlots('26--LT')).toEqual(['26', '', 'LT', '']);
    expect(modifierSlots('')).toEqual(['', '', '', '']);
    const body = toPayload({
      patient_account: '', encounter_id: '', diagnosis_code: '', previous_balance: '', scheduled_dos: '2026-10-06',
      patient_insurance: '', main_provider: 'p', other_provider_1: '', other_provider_2: '', other_provider_3: '', place_of_service: '',
      network: 'all', services: {}, copay: '', coinsurance_percent: '', deductible: '', oop_remaining: '', patient_note: '',
      procedures: [{ ...emptyLine(), procedure: 'c', modifier: '26--LT' }],
    });
    expect(body.procedures?.[0].modifier).toBe('26,LT');
  });
});

describe('placeFor', () => {
  it('bills a facility place of service at the facility rate', () => {
    expect(placeFor('Ambulatory Surgical Center (24)')).toBe('facility');
    expect(placeFor('Outpatient Hospital (22)')).toBe('facility');
    expect(placeFor('Office (11)')).toBe('non_facility');
    expect(placeFor('')).toBe('non_facility');
  });
});

it('keeps a billed amount staff typed when step 1 is saved again', () => {
  const body = toPayload({
    patient_account: '', encounter_id: '', diagnosis_code: '', previous_balance: '', scheduled_dos: '2026-10-06',
    patient_insurance: '', main_provider: 'p', other_provider_1: '', other_provider_2: '', other_provider_3: '', place_of_service: '',
    network: 'all', services: {}, copay: '', coinsurance_percent: '', deductible: '', oop_remaining: '', patient_note: '',
    procedures: [{ ...emptyLine(), procedure: 'c', billed_per_unit: '725.00' }, { ...emptyLine(), procedure: 'd' }],
  });
  expect(body.procedures?.map((line) => line.billed_per_unit)).toEqual(['725.00', null]);
});

describe('billedFor', () => {
  it('bills the professional fee off-site and professional + facility in a facility', () => {
    const fees = { professional_fee: '300.00', facility_fee: '250.00' };
    expect(billedFor('non_facility', fees)).toBe('300.00');
    expect(billedFor('facility', fees)).toBe('550.00');
    expect(billedFor('facility', { professional_fee: '400.00', facility_fee: null })).toBe('400.00');
    expect(billedFor('non_facility', { professional_fee: null, facility_fee: null })).toBeNull();
  });
});

describe('required fields', () => {
  const values = () => ({
    ...toFormValues({ procedures: [], scheduled_dos: '2026-11-10', main_provider: 'p1', network: 'all' } as unknown as GEstimate),
    procedures: [{ ...emptyLine(), procedure: 'c1' }],
  });
  const messages = (v: ReturnType<typeof values>) => {
    const result = gEstimatorSchema.safeParse(v);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it('step 1 needs the diagnosis code and place of service, not the billed amount', () => {
    expect(messages(values())).toEqual([msg.required('Diagnosis Code'), msg.select('Place of Service')]);
    expect(messages({ ...values(), diagnosis_code: 'K21.9', place_of_service: 'Office (11)' })).toEqual([]);
  });

  it('step 2 also needs Billed Per Unit on every line', () => {
    expect(missingBilled([{ billed_per_unit: '300.00' }, { billed_per_unit: ' ' }, { billed_per_unit: '' }])).toEqual([1, 2]);
  });
});
