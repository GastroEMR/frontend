import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import type { PatientDetail } from '../../../sdk/schemas';
import { chartHasPolicy, compareRows, coverageRows, guarantorPayload, mergePayload, policyPayload } from './referral-merge';
import type { ApiPolicy } from '../../patients/types';
import type { ProcessFormValues } from './referral-process-form-schema';

const chart = {
  uuid: 'p1',
  mrn: '326486',
  prefix: '',
  first_name: 'Henna',
  middle_name: '',
  last_name: 'West',
  preferred_name: '',
  dob: '1961-02-20',
  birth_sex: 'Female',
  mobile_phone: '(202) 555-0188',
  email: 'henna@old.example',
  address: { line1: '1 Old Road', line2: 'Apt 2', city: 'Fargo', state: 'North Dakota', zip: '58102', country: 'United States' },
} as unknown as PatientDetail;

const values: ProcessFormValues = {
  prefix: '',
  firstName: 'Henna',
  lastName: 'West',
  middleName: 'J',
  preferredName: '',
  dob: '1992-09-14',
  gender: 'Female',
  phone: '202-555-0188',
  mobileNote: '',
  email: '',
  emailNote: '',
  address1: '8642 Yule Street',
  address2: '',
  country: 'United States',
  state: 'North Dakota',
  city: 'Williston',
  zip: '58801',
  reason: '',
  diagnosis: '',
  coverageOrder: 'Primary',
  payerType: '',
  insurer: '',
  insurerName: '',
  insurerPayerId: '',
  otherPayerId: '',
  otherPayerName: '',
  memberId: '',
  groupNumber: '',
  effectiveStart: '',
  relationshipToInsured: 'Self',
  relationshipOther: '',
  subscriberFirst: '',
  subscriberLast: '',
  effectiveEnd: '',
  subscriberDob: '',
  subscriberSex: '',
  subscriberSameAddress: true,
  subscriberAddress1: '',
  subscriberAddress2: '',
  subscriberCity: '',
  subscriberState: '',
  subscriberZip: '',
  guarantorRelationship: '',
  guarantorFirst: '',
  guarantorLast: '',
  guarantorPhone: '',
  guarantorEmail: '',
  guarantorSameAddress: true,
  guarantorAddress1: '',
  guarantorCity: '',
  guarantorState: '',
  guarantorZip: '',
};

describe('merging a fax into an existing chart', () => {
  it('shows every field the fax filled in, and which of them change the chart', () => {
    const rows = compareRows(values, chart);
    const changed = rows.filter((row) => row.changes).map((row) => row.label);
    expect(changed).toEqual(['Middle name', 'Date of birth', 'Address line 1', 'City', 'ZIP code']);
    // Same number in another format is not a change; a blank on the fax is not shown.
    expect(rows.find((row) => row.label === 'Mobile number')?.changes).toBe(false);
    expect(rows.some((row) => row.label === 'Email')).toBe(false);
  });

  it('overrides with what the fax filled in and never erases the rest', () => {
    const payload = mergePayload(values, chart);
    expect(payload).not.toHaveProperty('email');
    expect(payload).not.toHaveProperty('prefix');
    expect(payload).toMatchObject({ first_name: 'Henna', middle_name: 'J', dob: '1992-09-14', birth_sex: 'Female' });
    // The address goes whole: the fax's parts, the chart's where the fax was blank.
    expect(payload.address).toEqual({
      line1: '8642 Yule Street',
      line2: 'Apt 2',
      city: 'Williston',
      state: 'North Dakota',
      zip: '58801',
      country: 'United States',
    });
  });
});

describe('guarantorPayload', () => {
  it('is sent for a minor only, copying the patient address when it is the same', () => {
    expect(guarantorPayload(values)).toBeUndefined();
    const child = {
      ...values,
      dob: dayjs().subtract(9, 'year').format('YYYY-MM-DD'),
      guarantorRelationship: 'Parent',
      guarantorFirst: 'Mary',
      guarantorLast: 'West',
      guarantorPhone: '555-010-7788',
      guarantorEmail: 'mary@example.com',
      guarantorSameAddress: true,
    };
    expect(guarantorPayload(child)).toMatchObject({
      relationship: 'Parent',
      first_name: 'Mary',
      email: 'mary@example.com',
      address: { line1: values.address1, city: values.city, zip: values.zip },
    });
    expect(mergePayload(child, chart).guarantor).toMatchObject({ last_name: 'West' });
  });
});

describe('the referral\'s insurance', () => {
  const humana = { ...values, insurer: 'pay-1', insurerName: 'Humana Medicare Advantage', memberId: ' H48219037 ', groupNumber: 'MA-55021' };

  it('becomes the primary policy with the master payer', () => {
    expect(policyPayload(humana)).toMatchObject({
      payer_uuid: 'pay-1', other_payer_id: '', other_payer_name: '', coverage_order: 'Primary',
      member_id: 'H48219037', group_number: 'MA-55021', relationship_to_insured: 'Self', subscriber_first_name: '',
    });
  });

  it('is an "Other" payer, typed, when the list does not have it, with the subscriber when it is not the patient', () => {
    const other = { ...humana, insurer: 'other', otherPayerId: 'HUM01', otherPayerName: 'Cigna Health', payerType: 'Commercial',
      coverageOrder: 'Secondary', relationshipToInsured: 'Child', subscriberFirst: 'Ravi', subscriberLast: 'Mehta',
      subscriberDob: '1984-06-15', subscriberSex: 'Male', effectiveStart: '2026-01-01', effectiveEnd: '2026-12-31',
      subscriberSameAddress: false, subscriberAddress1: '1 Elm St', subscriberCity: 'Fargo', subscriberState: 'North Dakota', subscriberZip: '58102' };
    expect(policyPayload(other)).toMatchObject({
      payer_uuid: null, other_payer_id: 'HUM01', other_payer_name: 'Cigna Health', insurance_type: 'Commercial',
      coverage_order: 'Secondary', relationship_to_insured: 'Child', subscriber_first_name: 'Ravi', subscriber_last_name: 'Mehta',
      subscriber_dob: '1984-06-15', subscriber_sex: 'Male', effective_start: '2026-01-01', effective_end: '2026-12-31',
      subscriber_same_address: false, subscriber_line1: '1 Elm St', subscriber_city: 'Fargo', subscriber_zip: '58102',
    });
    // "Self": nothing of a subscriber's is sent, whatever was typed before switching back.
    expect(policyPayload({ ...other, relationshipToInsured: 'Self' })).toMatchObject({
      subscriber_first_name: '', subscriber_dob: null, subscriber_same_address: true, subscriber_line1: '',
    });
  });

  it('is nothing for a self-pay referral', () => {
    expect(policyPayload(values)).toBeUndefined();
  });

  it('is already on the chart when the payer and Member ID match, and shows what differs otherwise', () => {
    const policy = { payer_uuid: 'pay-1', payer_name: 'Humana Medicare Advantage', coverage_order: 'Primary', effective_end: null, other_payer_id: '', member_id: 'h48219037',
      group_number: '', effective_start: null, relationship_to_insured: 'Self', subscriber_first_name: '', subscriber_last_name: '' } as unknown as ApiPolicy;
    expect(chartHasPolicy(humana, [policy])).toBe(true);
    expect(chartHasPolicy({ ...humana, memberId: 'X1' }, [policy])).toBe(false);
    const rows = coverageRows({ ...humana, memberId: 'X1' }, policy);
    expect(rows.filter((row) => row.changes).map((row) => row.label)).toEqual(['Member ID', 'Group number']);
  });
});
