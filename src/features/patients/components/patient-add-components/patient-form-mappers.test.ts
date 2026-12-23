import { describe, expect, it } from 'vitest';
import type { PatientDetail } from '../../../../sdk/schemas';
import type { ApiPolicy } from '../../types';
import {
  draftToFormValues,
  fromApiPolicy,
  relationsToRows,
  toApiPolicy,
  toProfilePayload,
  toRelationsPayload,
} from './patient-form-mappers';
import { emailReplaced } from './patient-form-mappers';

const detail = {
  uuid: 'p-1', mrn: '100001', first_name: 'Jane', last_name: 'Roe', email: 'jane@example.com',
  prefix: 'Ms.', middle_name: '', suffix: '', preferred_name: 'Janie', previous_name: '',
  dob: '1990-01-15', birth_sex: 'Female', ssn: '123456789',
  address: { line1: '12 Main St', line2: '', city: 'Fargo', state: 'ND', zip: '58102', country: 'United States' },
  mobile_phone: '(701) 555-1234', home_phone: '', work_phone: '', contact_preference: 'Email',
  preferred_lab: '', status: 'Active', patient_type: 'Outpatient', nationality: 'Martian',
  marital_status: 'Single', race: '', race_details: '', ethnicity: '', ethnicity_details: '',
  tribal_affiliation: '', preferred_language: 'es', sexual_orientation: '', gender_identity: '',
  pronouns: '', sex_for_clinical_use: '', privacy_policy_accepted: true, protect_data: 'No',
  medication_history_consent: 'Patient consents', cahps_state_restriction: 'No',
  declines_care_reminders: false, exclude_from_clinical_reports: true, has_insurance: 'No',
  insurances: [], pharmacies: [], providers: [], support_persons: [], created_at: '2026-09-01T10:00:00Z',
} as unknown as PatientDetail;

const policy: ApiPolicy = {
  uuid: 'pol-1', payer_uuid: 'payer-1', payer_name: 'BCBS', payer_type: 'Commercial',
  coverage_order: 'Secondary', member_id: 'M1', group_number: 'G1',
  effective_start: '2026-01-01', effective_end: null, relationship_to_insured: 'Spouse',
  relationship_other: '', subscriber_first_name: 'Sam', subscriber_last_name: 'Roe',
  subscriber_dob: '1988-02-02', subscriber_sex: 'Male', subscriber_same_address: false,
  subscriber_line1: '1 A St', subscriber_line2: '', subscriber_city: 'Fargo',
  subscriber_state: 'ND', subscriber_zip: '58102',
};

describe('patient form mappers', () => {
  it('round-trips the list sections: detail → rows → PATCH body (KAN-695)', () => {
    const withSections = {
      ...detail,
      pharmacies: [{
        pharmacy_uuid: 'ph-1', name: 'Walgreens', pharmacy_type: 'Retail', phone: '', address: '', rcopia_id: '4518651',
      }],
      providers: [{
        provider_uuid: 'pr-1', name: 'Ada Okonkwo', email: 'ada@x.example', phone: '',
        specialty: 'GI', status: 'Active', role: 'Primary care',
      }],
      support_persons: [{
        first_name: 'Max', last_name: 'Roe', relationship: 'Spouse', phone: '(701) 555-2222',
        email: '', is_emergency_contact: true, is_hipaa_approved: false,
      }],
    } as unknown as PatientDetail;

    // KAN-693: the pharmacy's RCopia ID reaches the onboarding row.
    expect(relationsToRows(withSections).pharmacies[0].rcopiaId).toBe('4518651');
    expect(toRelationsPayload(relationsToRows(withSections))).toEqual({
      pharmacies: [{ pharmacy_uuid: 'ph-1' }],
      // `role` is display only (the provider's practice role) — never sent (KAN-694).
      providers: [{ provider_uuid: 'pr-1' }],
      support_persons: [{
        first_name: 'Max', last_name: 'Roe', relationship: 'Spouse', phone: '(701) 555-2222',
        email: '', is_emergency_contact: true, is_hipaa_approved: false,
      }],
    });
    expect(relationsToRows(null)).toEqual({ pharmacies: [], providers: [], supportPersons: [] });
  });

  it('round-trips the profile block: detail → form values → PATCH body', () => {
    const body = toProfilePayload(draftToFormValues(detail));
    expect(body).toMatchObject({
      first_name: 'Jane', last_name: 'Roe', email: 'jane@example.com', prefix: 'Ms.',
      preferred_name: 'Janie', dob: '1990-01-15', birth_sex: 'Female', ssn: '123456789',
      mobile_phone: '(701) 555-1234', status: 'Active', patient_type: 'Outpatient',
      // A stored value outside the list was typed under "Other", and goes back as typed.
      nationality: 'Martian',
      // The form holds the label; the server strips it back to the code.
      preferred_language: 'Spanish (es)',
      privacy_policy_accepted: true, exclude_from_clinical_reports: true, has_insurance: 'No',
    });
    // Stored two-letter, shown by name, sent by name (the server accepts both).
    expect(body.address).toMatchObject({ line1: '12 Main St', city: 'Fargo', state: 'North Dakota', zip: '58102' });
  });

  it('round-trips a policy, and blanks the subscriber for Self', () => {
    expect(toApiPolicy(fromApiPolicy(policy))).toMatchObject({
      payer_uuid: 'payer-1', coverage_order: 'Secondary', member_id: 'M1',
      effective_start: '2026-01-01', effective_end: null, relationship_to_insured: 'Spouse',
      subscriber_first_name: 'Sam', subscriber_dob: '1988-02-02', subscriber_same_address: false,
      subscriber_line1: '1 A St', subscriber_state: 'North Dakota',
    });
    const self = toApiPolicy(fromApiPolicy({ ...policy, relationship_to_insured: 'Self' }));
    expect(self).toMatchObject({ subscriber_first_name: '', subscriber_dob: null, subscriber_same_address: true });
  });
});

describe('emailReplaced', () => {
  const detail = { email: 'jane@example.com' };
  it('is true when an address is replaced by another', () => {
    expect(emailReplaced(detail, 'janet@example.com')).toBe(true);
  });
  it('is false for the same email, a case change, or a cleared email', () => {
    expect(emailReplaced(detail, 'jane@example.com')).toBe(false);
    expect(emailReplaced(detail, ' JANE@example.com ')).toBe(false);
    expect(emailReplaced(detail, '')).toBe(false);
  });
  it('is false when the chart had no email before', () => {
    expect(emailReplaced({ email: '' }, 'janet@example.com')).toBe(false);
    expect(emailReplaced({ email: null }, 'janet@example.com')).toBe(false);
  });
});
