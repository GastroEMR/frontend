import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import { msg } from '../../../../lib/field-schemas';
import {
  emptyPatientAddValues,
  emptyPolicy,
  isMinor,
  patientAddSchema,
  type PatientAddValues,
} from './patient-add-schema';

/** The smallest form a registrar could actually save. */
const validValues = (): PatientAddValues => ({
  ...emptyPatientAddValues(),
  firstName: 'Jane',
  lastName: 'Roe',
  dob: '1990-01-01',
  birthSex: 'Female',
  addressLine1: '1 Main St',
  city: 'Fargo',
  state: 'ND',
  zip: '58102',
  mobilePhone: '(701) 555-0100',
  email: 'jane.roe@example.com',
  policies: [emptyPolicy({ payerUuid: 'payer-1', memberId: 'M12345' })],
});

/** A minor whose guarantor block is filled in, and who has an email of their own. */
const completeMinor = (): PatientAddValues => ({
  ...validValues(),
  dob: dayjs().subtract(10, 'year').format('YYYY-MM-DD'),
  guarantorRelationship: 'Parent',
  guarantorFirst: 'Pat',
  guarantorLast: 'Roe',
  guarantorAddress1: '1 Main St',
  guarantorCity: 'Fargo',
  guarantorZip: '58102',
  guarantorEmail: 'pat.roe@example.com',
});

const failedPaths = (values: PatientAddValues): string[] => {
  const result = patientAddSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('patientAddSchema', () => {
  it('accepts a complete adult registration', () => {
    expect(failedPaths(validValues())).toEqual([]);
  });

  it('rejects names, city and address made of digits / symbols (KAN-2039)', () => {
    const result = patientAddSchema.safeParse({
      ...validValues(), firstName: 'J4ne', lastName: '123@@', middleName: '9999', addressLine1: '@@@', city: '12345',
    });
    const messages = Object.fromEntries(
      (result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]),
    );
    expect(messages).toEqual({
      firstName: msg.invalid('First Name'),
      lastName: msg.invalid('Last Name'),
      middleName: msg.invalid('Middle Name'),
      addressLine1: msg.invalid('Address Line 1'),
      city: msg.invalid('City'),
    });
    expect(failedPaths({
      ...validValues(), firstName: 'Mary-Jo', lastName: "O'Brien", middleName: 'St. John', city: 'Winston-Salem',
    })).toEqual([]);
  });

  it('requires an email, well-formed', () => {
    expect(failedPaths({ ...validValues(), email: '' })).toContain('email');
    expect(failedPaths({ ...validValues(), email: 'not-an-email' })).toContain('email');
  });

  it('flags the email on a blank form alongside everything else (KAN-692)', () => {
    // Self-pay, so the blank policy's own rules stay out of this list.
    const result = patientAddSchema.safeParse({ ...emptyPatientAddValues(), hasInsurance: 'No' });
    const messages = Object.fromEntries(
      (result.error?.issues ?? []).map((issue) => [issue.path.join('.'), issue.message]),
    );
    expect(Object.keys(messages).sort()).toEqual([
      'addressLine1', 'birthSex', 'city', 'dob', 'email', 'firstName', 'lastName',
      'mobilePhone', 'state', 'zip',
    ]);
    // One message per blank field: required, never the shape rule on top.
    expect(result.error?.issues).toHaveLength(10);
    expect(messages.email).toBe(msg.required('Email'));
    expect(messages.dob).toBe(msg.required('Date of Birth'));
    expect(messages.zip).toBe(msg.required('ZIP Code'));
    expect(messages.mobilePhone).toBe(msg.required('Mobile Phone'));
    // The other conditional rules are no longer held back either.
    const insured = patientAddSchema.safeParse(emptyPatientAddValues());
    expect(insured.error?.issues.map((issue) => issue.path.join('.'))).toContain('policies.0.payerUuid');
  });

  it('rejects a phone or ZIP the mask left incomplete', () => {
    expect(failedPaths({ ...validValues(), mobilePhone: '70155501' })).toContain('mobilePhone');
    expect(failedPaths({ ...validValues(), zip: '581' })).toContain('zip');
  });

  it('rejects a policy that ends before it starts', () => {
    const policy = emptyPolicy({
      payerUuid: 'payer-1', memberId: 'M1', effectiveStart: '2026-03-01', effectiveEnd: '2026-02-01',
    });
    expect(failedPaths({ ...validValues(), policies: [policy] })).toContain('policies.0.effectiveEnd');
  });

  it('still rejects a malformed email for a minor', () => {
    // Optional is not the same as unchecked.
    expect(failedPaths({ ...completeMinor(), email: 'not-an-email' })).toContain('email');
  });

  it('requires insurance fields only while insurance is Yes', () => {
    const withoutPolicy: PatientAddValues = { ...validValues(), policies: [emptyPolicy()] };
    expect(failedPaths(withoutPolicy)).toEqual(
      expect.arrayContaining(['policies.0.payerUuid', 'policies.0.memberId']),
    );
    expect(failedPaths({ ...withoutPolicy, hasInsurance: 'No' })).toEqual([]);
  });

  it('checks every policy, and asks for a subscriber only when it is not the patient', () => {
    const second = emptyPolicy({ coverageOrder: 'Secondary', relationshipToInsured: 'Spouse' });
    const values = { ...validValues(), policies: [...validValues().policies, second] };
    expect(failedPaths(values)).toEqual(
      expect.arrayContaining([
        'policies.1.payerUuid', 'policies.1.memberId',
        'policies.1.subscriberFirst', 'policies.1.subscriberLast',
      ]),
    );
    expect(failedPaths(values)).not.toContain('policies.0.subscriberFirst');
  });

  it('demands a whole subscriber address once "same as patient" is unticked', () => {
    const spouse = { relationshipToInsured: 'Spouse', subscriberFirst: 'Pat', subscriberLast: 'Roe' };
    const withAddress = validValues();
    withAddress.policies = [emptyPolicy({ ...withAddress.policies[0], ...spouse, sameAddress: false })];
    expect(failedPaths(withAddress)).toEqual([
      'policies.0.subscriberAddress1', 'policies.0.subscriberCity', 'policies.0.subscriberState', 'policies.0.subscriberZip',
    ]);
    const sameAddress = validValues();
    sameAddress.policies = [emptyPolicy({ ...sameAddress.policies[0], ...spouse })];
    expect(failedPaths(sameAddress)).toEqual([]);
  });

  it('demands the actual relationship when "Other" is chosen', () => {
    const policy = { ...validValues().policies[0], relationshipToInsured: 'Other', subscriberFirst: 'Pat', subscriberLast: 'Roe' };
    expect(failedPaths({ ...validValues(), policies: [policy] })).toContain('policies.0.relationshipOther');
    expect(failedPaths({ ...validValues(), policies: [{ ...policy, relationshipOther: 'Legal ward' }] })).toEqual([]);
  });

  it('demands the nationality when "Other" is chosen', () => {
    expect(failedPaths({ ...validValues(), nationality: 'Other' })).toContain('nationalityOther');
    expect(failedPaths({ ...validValues(), nationality: 'Other', nationalityOther: 'Kenyan' })).toEqual([]);
  });

  it('refuses a guarantor under 18', () => {
    const guarantorDob = (years: number) => dayjs().subtract(years, 'year').format('YYYY-MM-DD');
    const minor = { ...validValues(), dob: guarantorDob(10), guarantorFirst: 'Pat', guarantorLast: 'Roe',
      guarantorAddress1: '1 Main St', guarantorCity: 'Fargo', guarantorZip: '58102' };
    const issue = patientAddSchema.safeParse({ ...minor, guarantorDob: guarantorDob(17) }).error?.issues
      .find((i) => i.path[0] === 'guarantorDob');
    expect(issue?.message).toBe(msg.minAge('Guarantor', 18));
    expect(failedPaths({ ...minor, guarantorDob: guarantorDob(18) })).not.toContain('guarantorDob');
    expect(failedPaths({ ...minor, guarantorDob: '' })).not.toContain('guarantorDob');
  });

  it('requires a guarantor only for a minor', () => {
    const minorDob = dayjs().subtract(10, 'year').format('YYYY-MM-DD');
    // Relationship defaults to Parent, so name and address are what's missing.
    const minor = { ...validValues(), dob: minorDob };
    expect(failedPaths(minor)).toEqual(
      expect.arrayContaining(['guarantorFirst', 'guarantorLast', 'guarantorAddress1']),
    );
    expect(
      failedPaths({
        ...minor,
        guarantorRelationship: 'Parent',
        guarantorFirst: 'Pat',
        guarantorLast: 'Roe',
        guarantorAddress1: '1 Main St',
        guarantorCity: 'Fargo',
        guarantorZip: '58102',
        guarantorEmail: 'pat.roe@example.com',
      }),
    ).toEqual([]);
  });

  /*
   * Who has to be reachable, and where. A minor usually has no email of their
   * own, so the requirement moves to the guarantor rather than disappearing —
   * a chart nobody can be written to is a dead letter, whatever the age.
   */
  it('does not demand an email from a minor', () => {
    expect(failedPaths({ ...completeMinor(), email: '' })).toEqual([]);
  });

  it('demands the guarantor email instead, when the minor has none', () => {
    expect(failedPaths({ ...completeMinor(), email: '', guarantorEmail: '' }))
      .toContain('guarantorEmail');
  });

  it('demands the guarantor email even when the minor has their own', () => {
    expect(failedPaths({ ...completeMinor(), guarantorEmail: '' })).toEqual(['guarantorEmail']);
  });

  it('still demands an email from an adult', () => {
    // The case the whole rule hinges on: one day older and the answer flips.
    const eighteen = dayjs().subtract(18, 'year').format('YYYY-MM-DD');
    expect(failedPaths({ ...validValues(), dob: eighteen, email: '' })).toContain('email');
  });
});

describe('isMinor', () => {
  it('turns exactly at the 18th birthday', () => {
    expect(isMinor(dayjs().subtract(18, 'year').add(1, 'day').format('YYYY-MM-DD'))).toBe(true);
    expect(isMinor(dayjs().subtract(18, 'year').format('YYYY-MM-DD'))).toBe(false);
    expect(isMinor('')).toBe(false);
  });
});

describe('per-drawer schemas', () => {
  it('the profile schema checks the guarantor but not policies; the policy schema ignores the profile', async () => {
    const { patientProfileSchema, patientPolicySchema, emptyPatientAddValues, emptyPolicy } = await import('./patient-add-schema');
    // A minor with a blank policy: Edit Info asks for the guarantor (KAN-703), never the policy.
    const minor = { ...emptyPatientAddValues(), firstName: 'A', lastName: 'B', dob: '2015-03-01', birthSex: 'Female',
      country: 'United States', addressLine1: '1 A St', city: 'Fargo', state: 'ND', zip: '58102', mobilePhone: '(701) 555-0100',
      hasInsurance: 'Yes' as const, policies: [emptyPolicy()] };
    expect(patientProfileSchema.safeParse(minor).error?.issues.map((i) => i.path.join('.'))).toEqual([
      'guarantorFirst', 'guarantorLast', 'guarantorAddress1', 'guarantorCity', 'guarantorZip', 'guarantorEmail',
    ]);
    const withGuarantor = { ...minor, guarantorFirst: 'Pat', guarantorLast: 'B', guarantorAddress1: '1 A St',
      guarantorCity: 'Fargo', guarantorZip: '58102', guarantorEmail: 'pat@example.com' };
    expect(patientProfileSchema.safeParse(withGuarantor).success).toBe(true);
    // An adult with no email: the profile schema says so, the policy schema
    // only minds the blank policy.
    const adult = { ...minor, dob: '1990-01-15' };
    expect(patientProfileSchema.safeParse(adult).error?.issues.map((i) => i.path.join('.'))).toEqual(['email']);
    expect(patientPolicySchema.safeParse(adult).error?.issues.map((i) => i.path.join('.')))
      .toEqual(['policies.0.payerUuid', 'policies.0.memberId']);
  });
});

describe('Skip & add note', () => {
  it('lets an adult skip Email and anyone skip Mobile Phone with a note', () => {
    expect(failedPaths({ ...validValues(), email: '', mobilePhone: '' })).toEqual(['email', 'mobilePhone']);
    expect(failedPaths({ ...validValues(), email: '', emailNote: 'No email', mobilePhone: '', mobileNote: 'No phone' })).toEqual([]);
  });

});
