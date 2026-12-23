import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import type { PatientDetail } from '../../../sdk/schemas';
import { addressLine, ageOf, balanceParts, primaryProviderOf, toChartPatient } from './use-patient-chart';
import { sectionFromParam } from './use-chart-section';
import type { ChartProvider } from '../types';

const TODAY = dayjs('2026-09-07');

const detail = (over: Record<string, unknown> = {}): PatientDetail =>
  ({
    uuid: 'p-1', mrn: '100001', first_name: 'Jane', last_name: 'Roe', email: 'jane@example.com',
    dob: '1990-01-15', birth_sex: 'Female', address: null, status: 'Active',
    patient_type: 'Outpatient', protect_data: 'No', medication_history_consent: 'Patient consents',
    cahps_state_restriction: 'No', has_insurance: 'Yes', insurances: [], pharmacies: [],
    providers: [], support_persons: [], created_at: '2026-09-01T10:00:00Z',
    ...over,
  }) as unknown as PatientDetail;

const provider = (role: string, name = role): ChartProvider => ({
  uuid: name, name, role, specialty: '—', phone: '—', email: '—', status: 'Active',
});

describe('ageOf', () => {
  it('counts whole years, and is null without a date', () => {
    expect(ageOf('1990-01-15', TODAY)).toBe(36);
    expect(ageOf('2010-09-08', TODAY)).toBe(15);
    expect(ageOf(null, TODAY)).toBeNull();
  });
});

describe('addressLine', () => {
  it('joins the parts that exist', () => {
    expect(addressLine(null)).toBe('—');
    expect(addressLine({ line1: '12 Main St', line2: '', city: 'Fargo', state: 'ND', zip: '58102', country: 'US' }))
      .toBe('12 Main St, Fargo, ND 58102');
  });
});

describe('primaryProviderOf', () => {
  it('is the primary-care role only, else null (KAN-694)', () => {
    expect(primaryProviderOf([provider('Referring'), provider('Primary care')])?.name).toBe('Primary care');
    expect(primaryProviderOf([provider('Referring')])).toBeNull();
    expect(primaryProviderOf([])).toBeNull();
  });
});

describe('toChartPatient', () => {
  it('builds the full name with prefix and suffix', () => {
    const patient = toChartPatient(detail({ prefix: 'Dr.', middle_name: 'Q', suffix: 'Jr.' }), TODAY);
    expect(patient.fullName).toBe('Dr. Jane Q Roe Jr.');
  });

  it('flags a minor and labels the DOB with the age', () => {
    const patient = toChartPatient(detail({ dob: '2015-03-01' }), TODAY);
    expect(patient.isMinor).toBe(true);
    expect(patient.dobLabel).toBe('03-01-2015 (11 yrs)');
  });

  it('masks the SSN, expands the language code and maps booleans to Yes/No', () => {
    const patient = toChartPatient(
      detail({ ssn: '123456789', preferred_language: 'en', privacy_policy_accepted: true }),
      TODAY,
    );
    expect(patient.ssnMasked).toBe('•••-••-6789');
    // The name only — the code is the form's business, not the chart's.
    expect(patient.language).toBe('English');
    expect(patient.sharing.privacyPolicy).toBe('Yes');
    expect(patient.sharing.declinesReminders).toBe('No');
  });

  it('locks every action off an inactive chart, and shows Resend only while the invite is pending', () => {
    expect(toChartPatient(detail({ portal_invite_pending: true }), TODAY)).toMatchObject({ locked: false, invitePending: true });
    expect(toChartPatient(detail({ status: 'Inactive' }), TODAY)).toMatchObject({ locked: true, invitePending: false });
    expect(toChartPatient(detail({ status: 'Archived' }), TODAY).locked).toBe(true);
  });

  it('shows the portal Inactive on any chart that is not Active (KAN-2083)', () => {
    const portal = (portal_status: string, status = 'Active') =>
      toChartPatient(detail({ status, portal_status } as never), TODAY).portal;
    expect(portal('active')).toBe('Active');
    expect(portal('invited')).toBe('Invited');
    expect(portal('not_invited')).toBe('Not Invited');
    expect(portal('no_email')).toBe('No Email');
    expect(portal('active', 'Inactive')).toBe('Inactive');
    expect(toChartPatient(detail({ status: 'Inactive' }), TODAY).portal).toBe('Inactive');
    expect(toChartPatient(detail({ status: 'Archived' }), TODAY).portal).toBe('Inactive');
  });

  it('dashes every blank and leaves empty lists empty', () => {
    const patient = toChartPatient(detail(), TODAY);
    expect(patient.address).toBe('—');
    expect(patient.ssnMasked).toBe('—');
    expect(patient.homePhone).toBe('—');
    expect(patient.race).toBe('—');
    expect(patient.providers).toEqual([]);
    expect(patient.primaryProvider).toBeNull();
    expect(patient.insurances).toEqual([]);
  });

  it('shapes a policy: open-ended range, same-address, other relationship', () => {
    const patient = toChartPatient(
      detail({
        insurances: [{
          payer_uuid: 'x', payer_name: 'BCBS ND', payer_type: 'Commercial', coverage_order: 'Primary',
          member_id: 'M1', group_number: '', effective_start: '2026-01-01', effective_end: null,
          relationship_to_insured: 'Other', relationship_other: 'Legal ward',
          subscriber_first_name: 'Pat', subscriber_last_name: 'Roe', subscriber_dob: null,
          subscriber_sex: '', subscriber_same_address: true, subscriber_line1: '', subscriber_line2: '',
          subscriber_city: '', subscriber_state: '', subscriber_zip: '',
        }],
      }),
      TODAY,
    );
    const [policy] = patient.insurances;
    expect(policy.dateRange).toBe('01-01-2026 – Present');
    expect(policy.relationship).toBe('Legal ward');
    expect(policy.subscriberName).toBe('Pat Roe');
    expect(policy.subscriberAddress).toBe('Same as patient');
    expect(policy.groupNumber).toBe('—');
  });
});

describe('toChartPatient self policy', () => {
  it('reads the subscriber off the patient when the relationship is Self', () => {
    const patient = toChartPatient(
      detail({
        insurances: [{
          payer_uuid: 'x', payer_name: 'BCBS ND', payer_type: 'Commercial', coverage_order: 'Primary',
          member_id: 'M1', group_number: '', effective_start: null, effective_end: null,
          relationship_to_insured: 'Self', relationship_other: '', subscriber_first_name: '',
          subscriber_last_name: '', subscriber_dob: null, subscriber_sex: '', subscriber_same_address: false,
          subscriber_line1: '', subscriber_line2: '', subscriber_city: '', subscriber_state: '', subscriber_zip: '',
        }],
      }),
      TODAY,
    );
    const [policy] = patient.insurances;
    expect(policy.subscriberName).toBe('Jane Roe');
    expect(policy.subscriberDob).toBe('01-15-1990');
    expect(policy.subscriberSex).toBe('Female');
    expect(policy.subscriberAddress).toBe('Same as patient');
    expect(policy.dateRange).toBe('—');
  });

  it('reads back a saved guarantor, and has none on a chart without one (KAN-703)', () => {
    expect(toChartPatient(detail(), TODAY).guarantor).toBeNull();
    const patient = toChartPatient(
      detail({
        dob: '2014-03-02',
        guarantor: {
          uuid: 'g-1', relationship: 'Parent', first_name: 'Mary', middle_name: '', last_name: 'Roe', suffix: '',
          dob: '1985-06-20', gender: 'Female', ssn: '', cell_phone: '', home_phone: '7015550100', work_phone: '',
          email: 'mary@example.com', comments: '',
          address: { line1: '12 Main St', line2: '', city: 'Fargo', state: 'ND', zip: '58102', country: 'US' },
        },
      }),
      TODAY,
    );
    expect(patient.guarantor).toEqual({
      name: 'Mary Roe', relationship: 'Parent', dob: '06-20-1985', phone: '(701) 555-0100',
      email: 'mary@example.com', address: '12 Main St, Fargo, ND 58102',
    });
  });

  it('hides a guarantor left on an adult chart', () => {
    const minor = detail({ dob: '2014-03-02', guarantor: { uuid: 'g-1', first_name: 'Mary', last_name: 'Roe', address: null } });
    expect(toChartPatient(minor, TODAY).guarantor).not.toBeNull();
    expect(toChartPatient({ ...minor, dob: '1990-01-15' }, TODAY).guarantor).toBeNull();
  });

  it('lists policies Primary, Secondary, Tertiary regardless of saved order', () => {
    const base = {
      payer_uuid: 'x', payer_name: 'P', payer_type: 'Commercial', member_id: 'M', group_number: '',
      effective_start: null, effective_end: null, relationship_to_insured: 'Self', relationship_other: '',
      subscriber_first_name: '', subscriber_last_name: '', subscriber_dob: null, subscriber_sex: '',
      subscriber_same_address: false, subscriber_line1: '', subscriber_line2: '', subscriber_city: '',
      subscriber_state: '', subscriber_zip: '',
    };
    const patient = toChartPatient(
      detail({ insurances: ['Tertiary', 'Primary', 'Secondary'].map((coverage_order) => ({ ...base, coverage_order })) }),
      TODAY,
    );
    expect(patient.insurances.map((row) => row.coverageOrder)).toEqual(['Primary', 'Secondary', 'Tertiary']);
  });
});

describe('sectionFromParam', () => {
  it('reads a known section and falls back to Profile', () => {
    expect(sectionFromParam('profile')).toBe('profile');
    expect(sectionFromParam('vitals')).toBe('vitals');
    expect(sectionFromParam(undefined)).toBe('profile');
    expect(sectionFromParam('nope')).toBe('profile');
    // Off the menu, so the URL no longer reaches it.
    expect(sectionFromParam('profile-clinical')).toBe('profile');
  });
});

describe('balanceParts', () => {
  it('shows what is owed, the credit when there is one, and nothing when the role may not see it', () => {
    expect(balanceParts('42.00', '0.00')).toEqual({ debit: '$42.00', credit: null, creditAmount: 0 });
    expect(balanceParts('0.00', '15.00')).toEqual({ debit: '$0.00', credit: '$15.00', creditAmount: 15 });
    expect(balanceParts(null, null)).toBeNull();
  });
});

describe('contact skipped with a note', () => {
  it('reads "Not provided" and carries the reason', () => {
    const p = toChartPatient(detail({ email: '', email_note: 'No email', mobile_phone: '', mobile_note: 'No phone' }), TODAY);
    expect([p.email, p.emailNote, p.mobilePhone, p.mobileNote]).toEqual(['Not provided', 'No email', 'Not provided', 'No phone']);
    expect(toChartPatient(detail(), TODAY).emailNote).toBe('');
  });
});
