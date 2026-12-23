import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import {
  addCardSchema,
  addInsuranceSchema,
  changePasswordSchema,
  editProfileSchema,
} from './profile-schemas';

const insurance = (overrides: Record<string, unknown> = {}) => ({
  payer_uuid: 'a-uuid', other_payer_id: '', other_payer_name: '', coverage_order: 'PRIMARY', insurance_type: '', member_id: 'M123',
  insurance_plan: '', insured_group_name: '', group_number: '',
  effective_start: '', effective_end: '', relationship_to_insured: 'SELF', relationship_other: '',
  subscriber_first_name: '', subscriber_last_name: '', subscriber_dob: '',
  subscriber_sex: '', subscriber_same_address: true,
  subscriber_line1: '', subscriber_line2: '', subscriber_city: '', subscriber_state: '',
  subscriber_zip: '',
  // Most policies carry no photographs of the card.
  card_front_url: '', card_back_url: '', ...overrides,
});

const errorPaths = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((issue) => issue.path.join('.')) ?? [];

describe('addInsuranceSchema', () => {
  it('accepts a minimal self-insured policy', () => {
    expect(addInsuranceSchema.safeParse(insurance()).success).toBe(true);
  });

  it('requires an insurer', () => {
    const result = addInsuranceSchema.safeParse(insurance({ payer_uuid: '' }));
    expect(errorPaths(result)).toContain('payer_uuid');
    // "Other" asks for the card's Payer ID and name instead.
    const other = addInsuranceSchema.safeParse(insurance({ payer_uuid: 'other', other_payer_name: 'Prairie Mutual' }));
    expect(errorPaths(other)).toEqual(['other_payer_id']);
  });

  it('rejects an end date before the start', () => {
    const result = addInsuranceSchema.safeParse(
      insurance({ effective_start: '2025-01-01', effective_end: '2024-01-01' }),
    );
    expect(errorPaths(result)).toContain('effective_end');
  });

  it('allows an end date with no start', () => {
    expect(addInsuranceSchema.safeParse(insurance({ effective_end: '2024-01-01' })).success).toBe(
      true,
    );
  });

  it('needs the subscriber named when it is not you', () => {
    const result = addInsuranceSchema.safeParse(
      insurance({ relationship_to_insured: 'SPOUSE' }),
    );
    expect(errorPaths(result)).toEqual(
      expect.arrayContaining(['subscriber_first_name', 'subscriber_last_name']),
    );
  });

  it('does not ask for a subscriber name when it is you', () => {
    expect(addInsuranceSchema.safeParse(insurance()).success).toBe(true);
  });

  it('needs a member ID', () => {
    expect(errorPaths(addInsuranceSchema.safeParse(insurance({ member_id: '' })))).toContain('member_id');
  });

  it('asks which relationship when it is "Other"', () => {
    const result = addInsuranceSchema.safeParse(insurance({
      relationship_to_insured: 'OTHER', subscriber_first_name: 'A', subscriber_last_name: 'B',
    }));
    expect(errorPaths(result)).toEqual(['relationship_other']);
  });

  it('needs a whole address once "same address" is unticked', () => {
    const spouse = {
      relationship_to_insured: 'SPOUSE', subscriber_first_name: 'A', subscriber_last_name: 'B',
      subscriber_same_address: false,
    };
    expect(errorPaths(addInsuranceSchema.safeParse(insurance(spouse)))).toEqual([
      'subscriber_line1', 'subscriber_city', 'subscriber_state', 'subscriber_zip',
    ]);
    expect(addInsuranceSchema.safeParse(insurance({
      ...spouse, subscriber_line1: '9 Elm', subscriber_city: 'Fargo',
      subscriber_state: 'North Dakota', subscriber_zip: '58102',
    })).success).toBe(true);
  });
});

describe('changePasswordSchema', () => {
  const valid = {
    current_password: 'Old!Passw0rd',
    new_password: 'New!Passw0rd',
    confirm_password: 'New!Passw0rd',
  };

  it('accepts a well-formed change', () => {
    expect(changePasswordSchema.safeParse(valid).success).toBe(true);
  });

  it('catches a mistyped confirmation', () => {
    const result = changePasswordSchema.safeParse({ ...valid, confirm_password: 'Different!1' });
    expect(errorPaths(result)).toContain('confirm_password');
  });

  it('refuses reusing the current password', () => {
    const result = changePasswordSchema.safeParse({
      current_password: 'Same!Passw0rd',
      new_password: 'Same!Passw0rd',
      confirm_password: 'Same!Passw0rd',
    });
    expect(errorPaths(result)).toContain('new_password');
  });

  it('asks for at least eight characters', () => {
    const result = changePasswordSchema.safeParse({
      ...valid, new_password: 'short', confirm_password: 'short',
    });
    expect(errorPaths(result)).toContain('new_password');
  });
});


const profile = (overrides: Record<string, unknown> = {}) => ({
  // Blank is the ordinary case — most records have no photograph.
  avatar_url: '',
  mobile_phone: '(808) 555-0111', home_phone: '', work_phone: '',
  preferred_language: 'English', pronouns: '', gender_identity: '',
  line1: '8502 Preston Rd.', line2: '', city: 'Inglewood', state: 'Maine', zip: '98380',
  ec_first_name: '', ec_last_name: '', ec_relationship: '', ec_phone: '', ec_email: '',
  ...overrides,
});

/**
 * Add Card. The rules are the desk's own, deliberately — a patient recording
 * their card and a registrar recording it answer the same questions.
 */
const card = (overrides: Record<string, unknown> = {}) => ({
  // A Visa test number that satisfies Luhn.
  card_number: '4242 4242 4242 4242',
  cardholder_name: 'Henna West',
  expiry: dayjs().add(2, 'year').format('MM/YY'),
  is_default: false,
  ...overrides,
});

describe('addCardSchema', () => {
  it('accepts a card somebody is holding', () => {
    expect(addCardSchema.safeParse(card()).success).toBe(true);
  });

  it('accepts a card that is not sixteen digits long', () => {
    // Amex prints 15, Diners 14 — both were refused as "invalid" (KAN-682).
    expect(addCardSchema.safeParse(card({ card_number: '3782 822463 10005' })).success).toBe(true);
    expect(addCardSchema.safeParse(card({ card_number: '3056 9309 0259 04' })).success).toBe(true);
  });

  it('refuses a half-typed number', () => {
    expect(errorPaths(addCardSchema.safeParse(card({ card_number: '4242 4242' }))))
      .toContain('card_number');
  });

  it('catches a transposed pair with the check digit', () => {
    // Right length, wrong number — the fault Luhn exists to find, and the one
    // a patient cannot see by looking.
    const result = addCardSchema.safeParse(card({ card_number: '4242 4242 4242 4243' }));
    expect(errorPaths(result)).toContain('card_number');
  });

  it('refuses a card that has already expired', () => {
    const lastYear = dayjs().subtract(1, 'year').format('MM/YY');
    expect(errorPaths(addCardSchema.safeParse(card({ expiry: lastYear }))))
      .toContain('expiry');
  });

  it('accepts a card expiring this month, which is still good', () => {
    // A card is valid to the END of its expiry month.
    expect(addCardSchema.safeParse(card({ expiry: dayjs().format('MM/YY') })).success).toBe(true);
  });

  it('needs the name printed on the card', () => {
    expect(errorPaths(addCardSchema.safeParse(card({ cardholder_name: '   ' }))))
      .toContain('cardholder_name');
  });

  it('needs an expiry at all', () => {
    expect(errorPaths(addCardSchema.safeParse(card({ expiry: '' })))).toContain('expiry');
  });
});

describe('addInsuranceSchema — photographs of the card', () => {
  it('accepts a policy with no photographs', () => {
    expect(addInsuranceSchema.safeParse(insurance()).success).toBe(true);
  });

  it('accepts previews the picker just handed over', () => {
    expect(
      addInsuranceSchema.safeParse(
        insurance({ card_front_url: 'blob:http://x/f', card_back_url: 'blob:http://x/b' }),
      ).success,
    ).toBe(true);
  });

  it('accepts URLs already in the bucket, so editing is not a re-upload', () => {
    expect(
      addInsuranceSchema.safeParse(
        insurance({ card_front_url: 'https://bucket.s3.amazonaws.com/insurance-cards/f.png' }),
      ).success,
    ).toBe(true);
  });
});

describe('editProfileSchema — the profile picture', () => {
  it('accepts a record with no photograph', () => {
    expect(editProfileSchema.safeParse(profile()).success).toBe(true);
  });

  it('accepts a preview the picker just handed over', () => {
    // `blob:` is what the browser holds before save; `readPendingImage` turns
    // it into the `data:` URL the record carries.
    expect(
      editProfileSchema.safeParse(profile({ avatar_url: 'blob:http://x/abc' })).success,
    ).toBe(true);
  });

  it('accepts a URL already in the bucket, so re-saving is not a re-upload', () => {
    expect(
      editProfileSchema.safeParse(
        profile({ avatar_url: 'https://bucket.s3.amazonaws.com/avatars/a.png' }),
      ).success,
    ).toBe(true);
  });
});

describe('editProfileSchema — emergency contact is all or nothing', () => {
  it('accepts a profile with no contact at all', () => {
    expect(editProfileSchema.safeParse(profile()).success).toBe(true);
  });

  it('accepts a complete contact', () => {
    const result = editProfileSchema.safeParse(
      profile({
        ec_first_name: 'Frankie', ec_last_name: 'Francis',
        ec_relationship: 'Sister', ec_phone: '(543) 568-6547',
      }),
    );
    expect(result.success).toBe(true);
  });

  it('refuses a contact with a name and no phone', () => {
    // The one thing an emergency contact must not be.
    const result = editProfileSchema.safeParse(profile({ ec_first_name: 'Frankie' }));
    expect(errorPaths(result)).toEqual(
      expect.arrayContaining(['ec_last_name', 'ec_relationship', 'ec_phone']),
    );
  });

  it('treats an email alone as starting a contact', () => {
    const result = editProfileSchema.safeParse(profile({ ec_email: 'a@b.test' }));
    expect(result.success).toBe(false);
  });

  it('does not require the contact email', () => {
    const result = editProfileSchema.safeParse(
      profile({
        ec_first_name: 'Frankie', ec_last_name: 'Francis',
        ec_relationship: 'Sister', ec_phone: '(543) 568-6547', ec_email: '',
      }),
    );
    expect(result.success).toBe(true);
  });

  it('still requires the patient own contact number', () => {
    expect(errorPaths(editProfileSchema.safeParse(profile({ mobile_phone: '' })))).toContain(
      'mobile_phone',
    );
  });
});
