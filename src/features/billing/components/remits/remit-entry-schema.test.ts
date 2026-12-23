import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { ManualAdjustmentGroupEnum, StatusCodeEnum } from '../../../../sdk/schemas';
import {
  ADJUSTMENT_GROUPS, CHECK_LABEL, CLAIM_STATUS_CODES, REMIT_STATUS_OPTIONS, emptyRemitClaim, emptyRemitEntry, emptyUnmatchedLine, fromEraDraft, isScannedEob, remitEntrySchema,
  toManualRemit, totalMismatch,
  type RemitEntryValues,
} from './remit-entry-schema';

const line = (paid: string, adjustments: RemitEntryValues['claims'][number]['lines'][number]['adjustments'] = []) => ({
  claimLine: `line-${paid}`, label: '1. 45378', procCode: '', charge: '', billed: '', allowed: '100.00', paid, adjustments,
});

const valid = (): RemitEntryValues => ({
  ...emptyRemitEntry(),
  checkNumber: 'CHK-1001',
  paidDate: '2026-10-01',
  receivedDate: '2026-10-03',
  amount: '150.00',
  payer: 'payer-1',
  claims: [
    {
      ...emptyRemitClaim(), claim: 'claim-1', payerClaimNumber: 'ICN9', statusCode: '1',
      lines: [line('100.00', [{ group: 'CO', code: '45', amount: '20.00' }]), line('50.00')],
    },
  ],
});

const messagesAt = (values: RemitEntryValues, path: string) => {
  const result = remitEntrySchema.safeParse(values);
  return result.success ? [] : result.error.issues.filter((issue) => issue.path.join('.') === path).map((issue) => issue.message);
};

describe('remitEntrySchema', () => {
  it('accepts an EOB whose lines add up to the check', () => {
    expect(remitEntrySchema.safeParse(valid()).success).toBe(true);
  });

  it('requires the payment details, the payer and a claim', () => {
    const blank = emptyRemitEntry();
    expect(messagesAt(blank, 'checkNumber')).toEqual([msg.required(CHECK_LABEL)]);
    expect(messagesAt(blank, 'paidDate')).toEqual([msg.required('Paid Date')]);
    expect(messagesAt(blank, 'amount')).toEqual([msg.required('Amount')]);
    expect(messagesAt(blank, 'payer')).toEqual([msg.select('Payer')]);
    expect(messagesAt(blank, 'claims.0.claim')).toEqual([msg.select('Claim')]);
    expect(messagesAt({ ...valid(), claims: [] }, 'claims')).toEqual([msg.required('Claims')]);
  });

  it('requires the Payer Claim Number (ICN / DCN) on a denial only', () => {
    const denied = (payerClaimNumber: string) => ({ ...valid(), claims: [{ ...valid().claims[0], statusCode: '4', payerClaimNumber }] });
    expect(messagesAt(denied(' '), 'claims.0.payerClaimNumber')).toEqual([msg.required('Payer Claim Number')]);
    expect(messagesAt(denied('ICN9'), 'claims.0.payerClaimNumber')).toEqual([]);
    expect(messagesAt({ ...valid(), claims: [{ ...valid().claims[0], payerClaimNumber: '' }] }, 'claims.0.payerClaimNumber')).toEqual([]);
  });

  it('refuses a Received Date before the Paid Date, and takes the same day', () => {
    expect(messagesAt({ ...valid(), paidDate: '2026-11-26', receivedDate: '2026-11-20' }, 'receivedDate')).toEqual([msg.after('Received Date', 'Paid Date')]);
    expect(messagesAt({ ...valid(), paidDate: '2026-11-26', receivedDate: '2026-11-26' }, 'receivedDate')).toEqual([]);
    expect(messagesAt({ ...valid(), receivedDate: '' }, 'receivedDate')).toEqual([]);
  });

  it('takes bank details as digits only: 9 for a routing number, 4 to 17 for an account number', () => {
    for (const bad of ['123', 'abcdefghi', '12345678901']) {
      expect(messagesAt({ ...valid(), payerRouting: bad }, 'payerRouting')).toEqual([msg.invalid('Payer Routing Number')]);
      expect(messagesAt({ ...valid(), provRouting: bad }, 'provRouting')).toEqual([msg.invalid('Receiver Routing Number')]);
    }
    for (const bad of ['12ab', '123', '123456789012345678']) {
      expect(messagesAt({ ...valid(), payerAccount: bad }, 'payerAccount')).toEqual([msg.invalid('Payer Account Number')]);
      expect(messagesAt({ ...valid(), provAccount: bad }, 'provAccount')).toEqual([msg.invalid('Receiver Account Number')]);
    }
    const filled = { ...valid(), payerRouting: '021000021', payerAccount: '1234', provRouting: '011000015', provAccount: '12345678901234567' };
    expect(remitEntrySchema.safeParse(filled).success).toBe(true);
    expect(remitEntrySchema.safeParse(valid()).success).toBe(true); // all four are optional
  });

  it('refuses a line allowed or paid more than its charge', () => {
    const over = valid();
    over.amount = '218.00';
    over.claims[0].lines = [
      { ...line('210.00'), billed: '104.00', allowed: '210.00' },
      { ...line('8.00'), billed: '48.00', allowed: '8.00' },
    ];
    expect(messagesAt(over, 'claims.0.lines.0.allowed')).toEqual([msg.max('Allowed', '$104.00')]);
    expect(messagesAt(over, 'claims.0.lines.0.paid')).toEqual([msg.max('Paid', '$104.00')]);
    expect(messagesAt(over, 'claims.0.lines.1.paid')).toEqual([]);
    // A claim not in the system is held to the charge typed from the EOB; with none typed there is nothing to hold it to.
    const stranger = valid();
    stranger.claims[0] = { ...emptyRemitClaim(), notInSystem: true, patientName: 'Pat', lines: [{ ...emptyUnmatchedLine(), procCode: '99213', charge: '100.00', allowed: '150.00', paid: '150.00' }] };
    expect(messagesAt(stranger, 'claims.0.lines.0.paid')).toEqual([msg.max('Paid', '$100.00')]);
    stranger.claims[0].lines[0].charge = '';
    expect(messagesAt(stranger, 'claims.0.lines.0.paid')).toEqual([]);
  });

  it('caps the check and each line at $9,999,999.99', () => {
    expect(messagesAt({ ...valid(), amount: '99999999999' }, 'amount')).toEqual(['Amount must be at most $9,999,999.99.']);
    const values = valid();
    values.claims[0].lines[0].paid = '10000000.00';
    expect(messagesAt(values, 'claims.0.lines.0.paid')).toEqual(['Paid must be at most $9,999,999.99.']);
  });

  it('accepts a $0.00 EOB that denies the whole claim', () => {
    const denial = valid();
    denial.amount = '0.00';
    denial.paymentMethod = 'NON';
    denial.claims[0] = { ...denial.claims[0], statusCode: '4', lines: [line('0.00', [{ group: 'CO', code: '50', amount: '100.00' }])] };
    expect(remitEntrySchema.safeParse(denial).success).toBe(true);
  });

  it('refuses a check that is not the sum of the lines paid', () => {
    expect(messagesAt({ ...valid(), amount: '149.99' }, 'amount')).toEqual([totalMismatch(150)]);
  });

  it('refuses the same claim twice and a claim without lines', () => {
    const values = valid();
    expect(messagesAt({ ...values, claims: [...values.claims, { ...values.claims[0], lines: [] }] }, 'claims.1.claim')).toEqual([msg.exists('Claim')]);
    expect(messagesAt({ ...values, claims: [{ ...values.claims[0], lines: [] }] }, 'claims.0.lines')).toEqual([msg.required('Lines')]);
  });

  it('checks each line and adjustment amount', () => {
    const values = valid();
    values.claims[0].lines[1].allowed = 'abc';
    values.claims[0].lines[0].adjustments = [{ group: 'XX', code: '', amount: '' }];
    expect(messagesAt(values, 'claims.0.lines.1.allowed')).toEqual([msg.invalid('Allowed')]);
    expect(messagesAt(values, 'claims.0.lines.0.adjustments.0.group')).toEqual([msg.select('Group')]);
    expect(messagesAt(values, 'claims.0.lines.0.adjustments.0.code')).toEqual([msg.required('Code')]);
    expect(messagesAt(values, 'claims.0.lines.0.adjustments.0.amount')).toEqual([msg.required('Amount')]);
  });
});

describe('a claim not in the system', () => {
  const unmatched = (patientName: string, procCode: string): RemitEntryValues => ({
    ...valid(),
    amount: '100.00',
    claims: [{
      ...emptyRemitClaim(), notInSystem: true, patientName, memberId: 'ZZ-9', serviceDate: '2026-09-30', payerClaimNumber: 'ICN8',
      lines: [{ ...emptyUnmatchedLine(), procCode, charge: '150.00', allowed: '120.00', paid: '100.00' }],
    }],
  });

  it('needs the patient name and each line\'s CPT, not one of our claims', () => {
    expect(remitEntrySchema.safeParse(unmatched('Jane Unknown', '45378')).success).toBe(true);
    expect(messagesAt(unmatched('', '45378'), 'claims.0.patientName')).toEqual([msg.required('Patient Name')]);
    expect(messagesAt(unmatched('Jane Unknown', ''), 'claims.0.lines.0.procCode')).toEqual([msg.required('CPT Code')]);
    expect(messagesAt(unmatched('Jane Unknown', '45378'), 'claims.0.claim')).toEqual([]);
  });

  it('reports every blank field in one Save — the patient and CPT together with Allowed / Paid', () => {
    const blank: RemitEntryValues = { ...emptyRemitEntry(), claims: [{ ...emptyRemitClaim(), notInSystem: true, lines: [emptyUnmatchedLine()] }] };
    expect(messagesAt(blank, 'claims.0.patientName')).toEqual([msg.required('Patient Name')]);
    expect(messagesAt(blank, 'claims.0.lines.0.procCode')).toEqual([msg.required('CPT Code')]);
    expect(messagesAt(blank, 'claims.0.lines.0.allowed')).toEqual([msg.required('Allowed')]);
    expect(messagesAt(blank, 'claims.0.lines.0.paid')).toEqual([msg.required('Paid')]);
  });

  it('is sent without a claim, with the EOB\'s patient and lines', () => {
    const [claim] = toManualRemit(unmatched('Jane Unknown', ' 45378 ')).claims;
    expect(claim).toMatchObject({ claim: null, patient_name: 'Jane Unknown', member_id: 'ZZ-9', service_date: '2026-09-30' });
    expect(claim.lines[0]).toMatchObject({ claim_line: null, proc_code: '45378', charge: '150.00', paid: '100.00' });
  });

  it('still asks for one of our claims when the box is not ticked', () => {
    const values = valid();
    values.claims[0].claim = '';
    expect(messagesAt(values, 'claims.0.claim')).toEqual([msg.select('Claim')]);
  });
});

describe('fromEraDraft', () => {
  const adj = (group: string, code: string, amount: string) => ({ group, code, amount });
  const draft = {
    check_number: 'CHK-835-1', payment_method: 'CHK', paid_amount: '900.00', paid_date: '2026-07-01', payer_name: 'UHC',
    payer: { uuid: 'payer-1', name: 'UnitedHealthcare' },
    payee_name: 'DAKOTA GASTROENTEROLOGY CLINIC', payee_npi: '1111111112',
    practice: { uuid: 'practice-1', name: 'Dakota Gastroenterology Clinic' },
    claims: [
      {
        claim: { uuid: 'claim-1', claim_number: 'CLM-1', patient_name: 'John Doe' }, message: 'Matched to CLM-1.', pcn: 'P-1',
        patient_name: 'John Doe', member_id: 'M1', service_date: '2026-06-15', payer_claim_number: 'ICN-1', status_code: '1',
        charge: '1100.00', paid: '700.00', adjustments: [],
        lines: [
          { claim_line: 'line-1', proc_code: '45378', modifiers: [], service_date: null, charge: '500.00', allowed: '400.00', paid: '300.00', adjustments: [adj('CO', '45', '100.00')] },
          { claim_line: null, proc_code: '99999', modifiers: [], service_date: null, charge: '10.00', allowed: '10.00', paid: '0.00', adjustments: [] },
        ],
      },
      {
        claim: null, message: 'No claim in the system for Jane Roe.', pcn: 'X-9', patient_name: 'Jane Roe', member_id: 'ZZ9',
        service_date: '2026-06-15', payer_claim_number: 'ICN-2', status_code: '4', charge: '300.00', paid: '0.00', adjustments: [],
        lines: [{ claim_line: null, proc_code: '99213', modifiers: ['25'], service_date: null, charge: '300.00', allowed: '0.00', paid: '0.00', adjustments: [adj('XX', '50', '300.00')] }],
      },
    ],
  } as unknown as Parameters<typeof fromEraDraft>[0];

  it('fills the billing provider the payee matches, and says so when none does', () => {
    const found = fromEraDraft(draft);
    expect(found.values.billingPractice).toBe('practice-1');
    expect(found.unknownPractice).toBeNull();
    const missed = fromEraDraft({ ...draft, practice: null } as unknown as Parameters<typeof fromEraDraft>[0]);
    expect(missed.values.billingPractice).toBe('');
    expect(missed.unknownPractice).toBe('DAKOTA GASTROENTEROLOGY CLINIC, NPI 1111111112');
  });

  it('fills the payment, picks our claim with its lines and keeps the stranger as Not matched', () => {
    const { values, matched, notMatched, unknownPayer, payerOption } = fromEraDraft(draft);
    expect(values).toMatchObject({ checkNumber: 'CHK-835-1', amount: '900.00', paidDate: '2026-07-01', payer: 'payer-1' });
    expect([matched, notMatched, unknownPayer, payerOption]).toEqual([1, 1, null, { key: 'payer-1', value: 'UnitedHealthcare' }]);
    const [ours, stranger] = values.claims;
    expect(ours).toMatchObject({ claim: 'claim-1', notInSystem: false, claimLabel: 'CLM-1 · John Doe', matchNote: 'Matched to CLM-1.' });
    expect(ours.lines).toHaveLength(1);  // the line not on our claim is left out (its note names it)
    expect(ours.lines[0]).toMatchObject({ claimLine: 'line-1', allowed: '400.00', paid: '300.00', adjustments: [{ group: 'CO', code: '45', amount: '100.00' }] });
    expect(stranger).toMatchObject({ claim: '', notInSystem: true, patientName: 'Jane Roe', memberId: 'ZZ9', statusCode: '4' });
    expect(stranger.lines[0]).toMatchObject({ claimLine: '', procCode: '99213', charge: '300.00', adjustments: [{ group: 'OA', code: '50', amount: '300.00' }] });
  });

  it('asks for the payer when it is not in the master', () => {
    expect(fromEraDraft({ ...draft, payer: null }).unknownPayer).toBe('UHC');
  });
});

describe('isScannedEob', () => {
  it('tells a scanned EOB from an 835 file', () => {
    expect(isScannedEob({ name: 'eob.PDF', type: '' })).toBe(true);
    expect(isScannedEob({ name: 'scan.jpg', type: 'image/jpeg' })).toBe(true);
    expect(isScannedEob({ name: 'remit.835', type: '' })).toBe(false);
    expect(isScannedEob({ name: 'era.txt', type: 'text/plain' })).toBe(false);
  });
});

describe('remit entry options', () => {
  it('offers every adjustment group the API takes', () => {
    expect(ADJUSTMENT_GROUPS.map((group) => group.value)).toEqual(Object.values(ManualAdjustmentGroupEnum));
  });

  it('offers every claim status code the API takes', () => {
    expect(CLAIM_STATUS_CODES.map((status) => status.value)).toEqual(Object.values(StatusCodeEnum));
  });

  it('does not offer Tertiary on Add Remit', () => {
    expect(REMIT_STATUS_OPTIONS.map((status) => status.label)).toEqual(['Processed as Primary', 'Processed as Secondary', 'Denied']);
  });
});

describe('toManualRemit', () => {
  it('maps the form onto the POST body', () => {
    const body = toManualRemit({ ...valid(), payerRouting: ' 021000021 ' });
    expect(body).toMatchObject({
      check_number: 'CHK-1001',
      payment_method: 'CHK',
      paid_amount: '150.00',
      paid_date: '2026-10-01',
      payer: 'payer-1',
      billing_practice: null,
      payer_routing: '021000021',
      claims: [{
        claim: 'claim-1',
        payer_claim_number: 'ICN9',
        status_code: '1',
        lines: [
          { claim_line: 'line-100.00', allowed: '100.00', paid: '100.00', adjustments: [{ group: 'CO', code: '45', amount: '20.00' }] },
          { claim_line: 'line-50.00', allowed: '100.00', paid: '50.00', adjustments: [] },
        ],
      }],
    });
    expect(typeof body.received_at).toBe('string');
  });
});
