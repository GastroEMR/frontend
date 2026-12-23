import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import type { ClaimDetail } from '../../../../sdk/schemas';
import {
  claimCreateSchema, claimEditorSchema, secondaryClaimEditorSchema, CONDITION_DATE_LABEL, emptyLine, fromClaim, MAX_DIAGNOSES, ndcUnitOfMaster, problemsAt, scrubFieldLabel, toClaimPayload, type ClaimEditorValues,
} from './claim-editor-schema';

const diagnosis = (n: number) => ({ uuid: `icd-${n}`, code: `K${n}`, description: `Diagnosis ${n}` });

const line = (overrides: Partial<ClaimEditorValues['lines'][number]> = {}) => ({
  ...emptyLine('2026-06-20', '24', 'icd-1'),
  procedure: 'cpt-1',
  procedureLabel: '43239 - EGD biopsy',
  charge: '850.00',
  ...overrides,
});

const values = (overrides: Partial<ClaimEditorValues> = {}): ClaimEditorValues => ({
  insurance: 'policy-1',
  renderingProvider: 'provider-1',
  orderingProvider: '',
  referringProvider: '',
  referringNpi: '',
  serviceLocation: '',
  serviceDate: '2026-06-20',
  priorAuthorization: '',
  payerClaimNumber: '',
  employmentRelated: false,
  autoAccident: false,
  otherAccident: false,
  autoAccidentState: '',
  conditionDate: '',
  notes: '',
  diagnoses: [diagnosis(1), diagnosis(2), diagnosis(3)],
  lines: [line()],
  ...overrides,
});

/** The messages zod raised, by dotted path. */
const issues = (input: ClaimEditorValues) => {
  const result = claimEditorSchema.safeParse(input);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), issue.message]));
};

describe('claimEditorSchema', () => {
  it('accepts a complete claim', () => {
    expect(issues(values())).toEqual({});
  });

  it('refuses a billed amount of 0', () => {
    expect(issues(values({ lines: [line({ charge: '0.00' })] }))['lines.0.charge']).toBe(msg.min('Billed Amount', '$0.01'));
  });

  it('caps the diagnoses at twelve', () => {
    const twelve = Array.from({ length: MAX_DIAGNOSES }, (_, i) => diagnosis(i + 1));
    expect(issues(values({ diagnoses: twelve }))).toEqual({});
    expect(issues(values({ diagnoses: [...twelve, diagnosis(13)] })).diagnoses).toBe(msg.max('Diagnoses', MAX_DIAGNOSES));
  });

  it('takes one to four pointers per line, each to a diagnosis the claim has', () => {
    const five = Array.from({ length: 5 }, (_, i) => diagnosis(i + 1));
    expect(issues(values({ diagnoses: five, lines: [line({ pointers: ['icd-1', 'icd-2', 'icd-3', 'icd-4'] })] }))).toEqual({});
    expect(issues(values({ diagnoses: five, lines: [line({ pointers: five.map((d) => d.uuid) })] }))['lines.0.pointers'])
      .toBe(msg.max('Diagnosis Pointers', 4));
    expect(issues(values({ lines: [line({ pointers: [] })] }))['lines.0.pointers']).toBe(msg.selectOne);
    expect(issues(values({ lines: [line({ pointers: ['icd-gone'] })] }))['lines.0.pointers']).toBe(msg.selectOne);
  });

  it('takes at most four modifiers, two characters each', () => {
    expect(issues(values({ lines: [line({ modifiers: ['59', 'XS', '', ''] })] }))).toEqual({});
    expect(issues(values({ lines: [line({ modifiers: ['59', 'XS', 'LT', 'RT', '26'] })] }))['lines.0.modifiers'])
      .toBe(msg.max('Modifiers', 4));
    expect(issues(values({ lines: [line({ modifiers: ['595', '', '', ''] })] }))['lines.0.modifiers.0']).toBe(msg.invalid('Modifier'));
  });

  it('needs whole units from 1 to 9999', () => {
    expect(issues(values({ lines: [line({ units: '2' })] }))).toEqual({});
    expect(issues(values({ lines: [line({ units: '0.5' })] }))['lines.0.units']).toBe('Units must be a whole number.');
    expect(issues(values({ lines: [line({ units: '0' })] }))['lines.0.units']).toBe(msg.min('Units', 1));
    expect(issues(values({ lines: [line({ units: '10000' })] }))['lines.0.units']).toBe(msg.max('Units', 9999));
    expect(issues(values({ lines: [line({ units: '' })] }))['lines.0.units']).toBe(msg.required('Units'));
  });

  it('needs a Date of Service that is not in the future', () => {
    expect(issues(values({ serviceDate: '' })).serviceDate).toBe(msg.required('Date of Service'));
    expect(issues(values({ serviceDate: '2999-01-01' })).serviceDate).toBe(msg.notFuture('Date of Service'));
  });

  it('maps a code master unit to an NDC Measure the clearing house takes', () => {
    expect([ndcUnitOfMaster('ML'), ndcUnitOfMaster('mg'), ndcUnitOfMaster('EA'), ndcUnitOfMaster('F2'), ndcUnitOfMaster('XX'), ndcUnitOfMaster(null)])
      .toEqual(['ML', 'ME', 'UN', 'F2', '', '']);
  });

  it('needs the state of an auto accident', () => {
    expect(issues(values({ autoAccident: true })).autoAccidentState).toBe(msg.required('Accident State'));
    expect(issues(values({ autoAccident: true, autoAccidentState: 'mn', conditionDate: '2026-06-18' }))).toEqual({});
  });

  it('needs the date of current illness / injury when the condition is related (box 14)', () => {
    expect(issues(values({ otherAccident: true })).conditionDate).toBe(msg.required(CONDITION_DATE_LABEL));
    expect(issues(values({ employmentRelated: true, conditionDate: '2026-06-20' }))).toEqual({});
    expect(issues(values({ otherAccident: true, conditionDate: '2026-06-21' })).conditionDate)
      .toBe(msg.notAfter(CONDITION_DATE_LABEL, 'Date of Service'));
    expect(issues(values({ conditionDate: '' }))).toEqual({});
  });
});

describe('toClaimPayload', () => {
  it('sends the header, the diagnoses in order and each line with its pointers as positions', () => {
    const payload = toClaimPayload(values({
      autoAccident: true,
      autoAccidentState: 'mn',
      conditionDate: '2026-06-18',
      diagnoses: [diagnosis(3), diagnosis(1), diagnosis(2)],
      lines: [line({ pointers: ['icd-2', 'icd-3'], modifiers: ['59', ' xs', '', ''], ndcQuantity: '' })],
    }));
    expect(payload).toEqual({
      insurance: 'policy-1',
      rendering_provider: 'provider-1',
      ordering_provider: null,
      referring_provider_name: '',
      referring_provider_npi: '',
      service_location: null,
      service_date: '2026-06-20',
      prior_authorization: '',
      payer_claim_number: '',
      employment_related: false,
      auto_accident: true,
      other_accident: false,
      auto_accident_state: 'MN',
      condition_date: '2026-06-18',
      notes: '',
      diagnoses: ['icd-3', 'icd-1', 'icd-2'],
      lines: [{
        procedure: 'cpt-1',
        modifiers: ['59', 'XS'],
        units: '1',
        place_of_service: '24',
        service_date: '2026-06-20',
        charge: '850.00',
        diagnosis_pointers: [1, 3],
        ndc_code: '',
        ndc_quantity: null,
        ndc_unit: '',
        primary_paid: null,
        primary_paid_date: null,
        primary_adjustments: [],
      }],
    });
  });

  it('sends the line total: Billed Amount per unit × Qty', () => {
    expect(toClaimPayload(values({ lines: [line({ charge: '200.00', units: '2' })] })).lines?.[0].charge).toBe('400.00');
  });

  it('sends the header Date of Service on every line', () => {
    const payload = toClaimPayload(values({ serviceDate: '2026-06-18', lines: [line(), line()] }));
    expect([payload.service_date, ...(payload.lines ?? []).map((l) => l.service_date)]).toEqual(['2026-06-18', '2026-06-18', '2026-06-18']);
  });

  it('drops the accident state when the box is clear', () => {
    expect(toClaimPayload(values({ autoAccidentState: 'MN' })).auto_accident_state).toBe('');
  });

  it('sends the condition date only while box 10 has a Yes', () => {
    expect(toClaimPayload(values({ otherAccident: true, conditionDate: '2026-06-18' })).condition_date).toBe('2026-06-18');
    expect(toClaimPayload(values({ conditionDate: '2026-06-18' })).condition_date).toBeNull();
  });
});

describe('fromClaim', () => {
  it('reads pointers by sequence and carries a secondary line’s primary payment through a save', () => {
    const claim = {
      insurance: { uuid: 'policy-1', payer_name: 'Medica', member_id: 'M1', coverage_order: 'Secondary' },
      rendering_provider: { uuid: 'provider-1', name: 'Dr. Mensah', npi: '1234567893' },
      referring_provider_name: '',
      referring_provider_npi: '',
      service_location: null,
      prior_authorization: '',
      payer_claim_number: '',
      employment_related: false,
      auto_accident: false,
      other_accident: false,
      auto_accident_state: '',
      notes: '',
      // The API's order: by sequence.
      diagnoses: [
        { sequence: 1, code_uuid: 'icd-1', code: 'K1', description: 'One' },
        { sequence: 2, code_uuid: 'icd-2', code: 'K2', description: 'Two' },
      ],
      lines: [{
        uuid: 'l-1', line_number: 1, procedure_uuid: 'cpt-1', procedure_code: '43239', procedure_description: 'EGD biopsy',
        modifiers: ['59'], units: '1.00', place_of_service: '24', service_date: '2026-06-20', charge: '850.00',
        diagnosis_pointers: [2], ndc_code: '', ndc_quantity: null, ndc_unit: '',
        allowed: '0', paid: '0', adjusted: '0', patient_responsibility: '0',
        primary_paid: '600.00', primary_paid_date: '2026-07-01', primary_adjustments: [{ group: 'CO', code: '45', amount: '250.00' }],
      }],
    } as unknown as ClaimDetail;

    const form = fromClaim(claim);
    expect(form.diagnoses.map((d) => d.uuid)).toEqual(['icd-1', 'icd-2']);
    expect(form.lines[0].pointers).toEqual(['icd-2']);
    expect(form.lines[0].modifiers).toEqual(['59', '', '', '']);

    const sent = toClaimPayload(form).lines?.[0];
    expect(sent?.diagnosis_pointers).toEqual([2]);
    expect(sent?.primary_paid).toBe('600.00');
    expect(sent?.primary_adjustments).toEqual([{ group: 'CO', code: '45', amount: '250.00' }]);
  });
});

describe('scrub keys', () => {
  it('names a key the way the summary reads it', () => {
    expect(scrubFieldLabel('lines.2')).toBe('Line 2');
    expect(scrubFieldLabel('diagnoses.3')).toBe('Diagnosis C');
    expect(scrubFieldLabel('rendering_provider')).toBe('Rendering Provider');
  });

  it('picks the problems filed under one key', () => {
    const problems = [
      { field: 'lines.1', message: 'a', severity: 'error' as const },
      { field: 'lines.10', message: 'b', severity: 'warning' as const },
    ];
    expect(problemsAt(problems, 'lines.1')).toEqual([problems[0]]);
  });
});

describe('claimCreateSchema', () => {
  it('needs an ICD and a CPT code before the claim is created', () => {
    const result = claimCreateSchema.safeParse(values({ diagnoses: [], lines: [] }));
    const byPath = result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
    expect(byPath).toMatchObject({ diagnoses: msg.required('ICD Code'), lines: msg.required('CPT Code') });
    expect(claimCreateSchema.safeParse(values()).success).toBe(true);
  });
});

describe('secondaryClaimEditorSchema', () => {
  const secondaryIssues = (input: ClaimEditorValues) => {
    const result = secondaryClaimEditorSchema.safeParse(input);
    return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), issue.message]));
  };
  // 850.00 billed to the secondary = 600.00 primary paid + PR-2 250.00.
  const cob = (adjustments: { group: string; code: string; amount: string }[], paid = '600.00') =>
    values({ lines: [line({ carry: { paid, paidDate: '2026-07-01', adjustments } })] });

  it('saves a line that balances', () => {
    expect(secondaryIssues(cob([{ group: 'PR', code: '2', amount: '250.00' }]))).toEqual({});
  });

  it('refuses one that does not, a CO-45, and a missing paid amount', () => {
    expect(secondaryIssues(cob([{ group: 'PR', code: '2', amount: '200.00' }]))).toEqual({
      'lines.0.carry.leftOver': 'Charge − primary paid − adjustments must be $0.00 ($50.00 left over).',
    });
    expect(secondaryIssues(cob([{ group: 'CO', code: '45', amount: '250.00' }]))['lines.0.carry.adjustments.0.code'])
      .toBe('CO-45 is not sent to the secondary; it comes off the charge. Remove it.');
    expect(secondaryIssues(cob([{ group: 'PR', code: '2', amount: '250.00' }], ''))['lines.0.carry.paid']).toBe(msg.required('Primary Paid'));
  });

  it('is not applied to a primary claim', () => {
    expect(issues(values())).toEqual({});
  });

  it('sends the COB as the API keeps it, and nothing on a primary line', () => {
    const [sent] = toClaimPayload(cob([{ group: 'pr', code: 'b1', amount: '250' }], '600')).lines ?? [];
    expect([sent.primary_paid, sent.primary_paid_date, sent.primary_adjustments]).toEqual(['600.00', '2026-07-01', [{ group: 'PR', code: 'B1', amount: '250.00' }]]);
    const [plain] = toClaimPayload(values()).lines ?? [];
    expect([plain.primary_paid, plain.primary_paid_date, plain.primary_adjustments]).toEqual([null, null, []]);
  });
});
