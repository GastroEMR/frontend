import { z } from 'zod';
import dayjs from '../../../../lib/dayjs';
import {
  hasLetter, isName, msg, optionalDate, optionalDob, optionalEmail, optionalPhone, optionalShape, optionalSsn,
  optionalZip, requiredSelect, text,
} from '../../../../lib/field-schemas';
import { NOTE_MAX } from '../../../../components/common/skippable-field/skip-note';
import { OTHER_PAYER } from '../../../../lib/payer-options';

export const ADULT_AGE = 18;

/** A minor needs a guarantor; an adult IS their own and is not asked. */
export function isMinor(dobIso: string): boolean {
  if (!dobIso) return false;
  const dob = dayjs(dobIso);
  return dob.isValid() && dayjs().diff(dob, 'year') < ADULT_AGE;
}

/** One insurance policy. Insurance is not persisted yet — see `buildPayload`. */
export const policySchema = z.object({
  coverageOrder: z.string(),
  payerType: z.string(),
  /** A `payers` master row — "insurance" means the payer the claim goes to — or `OTHER_PAYER`. */
  payerUuid: z.string(),
  /** The picked payer's name — display only, so a saved policy's pick reads by name before any search finds it. */
  payerName: z.string(),
  /** "Other": an insurer not in the payer master, as its card prints it. */
  otherPayerId: z.string(),
  otherPayerName: z.string(),
  memberId: z.string(),
  groupNumber: z.string(),
  effectiveStart: optionalDate('Effective Start Date'),
  effectiveEnd: optionalDate('Effective End Date'),
  relationshipToInsured: z.string(),
  relationshipOther: z.string(),
  subscriberFirst: z.string(),
  subscriberLast: z.string(),
  subscriberDob: optionalDob('Subscriber Date of Birth'),
  subscriberSex: z.string(),
  sameAddress: z.boolean(),
  subscriberAddress1: z.string(),
  subscriberAddress2: z.string(),
  subscriberCity: z.string(),
  subscriberState: z.string(),
  subscriberZip: optionalZip('ZIP Code'),
  /** Card photos: a stored URL, or a `blob:` preview until save (see `lib/pending-image`). */
  cardFrontUrl: z.string(),
  cardBackUrl: z.string(),
});

export type PolicyValues = z.infer<typeof policySchema>;

/**
 * The registration form's fields, unrefined. The rules that depend on other
 * answers live in the `refine*` functions below, so a drawer that shows only
 * part of the form (the chart's Edit Info, one insurance policy) can run
 * only the rules for what it shows — on the same value type.
 */
/**
 * Required, but never aborting. `requiredDob` / `requiredPhone` / `requiredZip`
 * abort on a blank, and in zod 4 one aborted field skips every `superRefine`
 * on the object — so the conditional rules below (an adult's Email, the
 * guarantor, the policies) stayed hidden until the rest was filled (KAN-692).
 * Same messages: blank says required, anything typed gets the shape check.
 */
const filled = (label: string) => [(value: string) => value !== '', msg.required(label)] as const;

const patientFields = z
  .object({
    // Patient basic details
    prefix: z.string(),
    firstName: optionalShape(isName, 'First Name').refine(...filled('First Name')),
    middleName: optionalShape(isName, 'Middle Name'),
    lastName: optionalShape(isName, 'Last Name').refine(...filled('Last Name')),
    suffix: z.string(),
    preferredName: z.string(),
    dob: optionalDob('Date of Birth').refine(...filled('Date of Birth')),
    birthSex: requiredSelect('Sex at Birth'),
    ssn: optionalSsn('Social Security Number'),
    country: requiredSelect('Country'),
    addressLine1: optionalShape(hasLetter, 'Address Line 1').refine(...filled('Address Line 1')),
    addressLine2: z.string(),
    city: optionalShape(isName, 'City').refine(...filled('City')),
    state: requiredSelect('State'),
    zip: optionalZip('ZIP Code').refine(...filled('ZIP Code')),
    // Required unless a "Skip & add note" note says why it is missing — see `refineProfile`.
    mobilePhone: optionalPhone('Mobile Phone'),
    mobileNote: text('Note', NOTE_MAX),
    homePhone: optionalPhone('Home Phone'),
    workPhone: optionalPhone('Work Phone'),
    // Optional HERE, and conditionally required in `superRefine` below: a
    // patient under 18 usually has no address of their own, and the guarantor's
    // becomes the contact of record. Every chart still carries a login-less
    // user row — the API fills the column with a non-routable placeholder and
    // flags it, so the unique-email constraint is satisfied without inventing
    // an address anybody could be reached at.
    email: optionalEmail('Email'),
    emailNote: text('Note', NOTE_MAX),
    contactPreference: z.string(),
    preferredLab: z.string(),

    // Additional details
    patientType: z.string(),
    nationality: z.string(),
    /** Typed only when nationality is "Other". */
    nationalityOther: z.string(),
    maritalStatus: z.string(),
    patientStatus: z.string(),
    race: z.string(),
    raceDetails: z.string(),
    ethnicity: z.string(),
    ethnicityDetails: z.string(),
    tribalAffiliation: z.string(),
    language: z.string(),
    sexualOrientation: z.string(),
    genderIdentity: z.string(),
    pronouns: z.string(),
    sexForClinicalUse: z.string(),
    previousName: z.string(),

    // Information sharing
    privacyPolicy: z.boolean(),
    protectData: z.string(),
    medicationHistoryImport: z.string(),
    cahps: z.string(),
    residesInNursingHome: z.string(),
    incarcerated: z.string(),
    /** Read-only "No" until restrictions management exists. */
    patientDataRestrictions: z.string(),
    declineReminders: z.boolean(),
    excludeClinicalReports: z.boolean(),

    // Insurance
    hasInsurance: z.enum(['Yes', 'No']),
    policies: z.array(policySchema),

    // Guarantor (minors only)
    guarantorRelationship: z.string(),
    guarantorFirst: z.string(),
    guarantorMiddle: z.string(),
    guarantorLast: z.string(),
    guarantorSuffix: z.string(),
    // The guarantor answers for the bill, so must be an adult themselves.
    guarantorDob: optionalDob('Date of Birth').refine((value) => !isMinor(value), msg.minAge('Guarantor', ADULT_AGE)),
    guarantorGender: z.string(),
    guarantorSsn: optionalSsn('Social Security Number'),
    guarantorCell: optionalPhone('Cell Phone'),
    guarantorHome: optionalPhone('Home Phone'),
    guarantorWork: optionalPhone('Work Phone'),
    guarantorEmail: optionalEmail('Email'),
    guarantorCountry: z.string(),
    // Same shape rule as the API's address block, which the guarantor's address shares.
    guarantorAddress1: optionalShape(hasLetter, 'Address Line 1'),
    guarantorAddress2: z.string(),
    guarantorCity: optionalShape(isName, 'City'),
    guarantorState: z.string(),
    guarantorZip: optionalZip('ZIP Code'),
    guarantorComments: z.string(),
  });

export type PatientAddValues = z.infer<typeof patientFields>;
type Ctx = z.RefinementCtx;

const need = (values: PatientAddValues, ctx: Ctx) => (path: keyof PatientAddValues, message: string) => {
  if (!String(values[path]).trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  }
};

/** The Profile Info block: what the chart's Edit Info drawer validates. */
function refineProfile(values: PatientAddValues, ctx: Ctx) {
  const needField = need(values, ctx);
  if (values.nationality === 'Other') {
    needField('nationalityOther', msg.required('Nationality'));
  }
  // An adult IS the contact of record, so their address is the one thing the
  // chart cannot be created without. Asked here rather than on the field, so
  // the requirement can depend on an answer given further up the form.
  // Either one may be skipped with a note saying why (`SkippableField`).
  if (!isMinor(values.dob) && !values.emailNote.trim()) {
    needField('email', msg.required('Email'));
  }
  if (!values.mobileNote.trim()) {
    needField('mobilePhone', msg.required('Mobile Phone'));
  }
}

/** Every policy on the form, while "Yes" is selected. */
function refinePolicies(values: PatientAddValues, ctx: Ctx) {
  if (values.hasInsurance === 'Yes') {
    values.policies.forEach((policy, index) => {
      const needIn = (field: keyof PolicyValues, message: string) => {
        if (!String(policy[field]).trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom, path: ['policies', index, field], message,
          });
        }
      };
      needIn('payerUuid', msg.select('Insurance Name'));
      if (policy.payerUuid === OTHER_PAYER) {
        needIn('otherPayerId', msg.required('Payer ID'));
        needIn('otherPayerName', msg.required('Payer Name'));
      }
      needIn('memberId', msg.required('Member ID'));
      // "Self" reads the subscriber off the patient — nothing to type.
      if (policy.relationshipToInsured !== 'Self') {
        needIn('subscriberFirst', msg.required('Subscriber First Name'));
        needIn('subscriberLast', msg.required('Subscriber Last Name'));
        // Unticking "same address" is a promise to give one — half an address is no better than none.
        if (!policy.sameAddress) {
          needIn('subscriberAddress1', msg.required('Address Line 1'));
          needIn('subscriberCity', msg.required('City'));
          needIn('subscriberState', msg.select('State'));
          needIn('subscriberZip', msg.required('ZIP Code'));
        }
      }
      if (policy.relationshipToInsured === 'Other') {
        // "Other" with no way to say WHICH is an answer no claim builds on.
        needIn('relationshipOther', msg.required('Relationship'));
      }
      // Mirrors the API: a policy that ends before it starts covers nothing.
      if (policy.effectiveStart && policy.effectiveEnd && policy.effectiveEnd < policy.effectiveStart) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom, path: ['policies', index, 'effectiveEnd'],
          message: msg.after('Effective End Date', 'Effective Start Date'),
        });
      }
    });
  }
}

/** A minor needs a guarantor; the fields only exist while the DOB says so. */
function refineGuarantor(values: PatientAddValues, ctx: Ctx) {
  const needField = need(values, ctx);
  if (isMinor(values.dob)) {
    needField('guarantorRelationship', msg.select('Patient Relationship'));
    needField('guarantorFirst', msg.required('First Name'));
    needField('guarantorLast', msg.required('Last Name'));
    needField('guarantorAddress1', msg.required('Address Line 1'));
    needField('guarantorCity', msg.required('City'));
    needField('guarantorZip', msg.required('ZIP Code'));
    // Always, even when the minor has an address of their own: the guarantor
    // is who the practice answers to, and with no patient address theirs also
    // receives the portal invite. Same rule as the API's `_check_identity`.
    needField('guarantorEmail', msg.required('Guarantor Email'));
  }
}

/** The whole registration form: every rule. */
export const patientAddSchema = patientFields.superRefine((values, ctx) => {
  refineProfile(values, ctx);
  refinePolicies(values, ctx);
  refineGuarantor(values, ctx);
});

/** The chart's Edit Info drawer: the profile block and, for a minor, the guarantor. */
export const patientProfileSchema = patientFields.superRefine((values, ctx) => {
  refineProfile(values, ctx);
  refineGuarantor(values, ctx);
});

/** The chart's insurance drawer: one policy, on a form that carries the rest of the record for context. */
export const patientPolicySchema = patientFields.superRefine(refinePolicies);

/** A blank policy — the subscriber is the patient until told otherwise. */
export function emptyPolicy(overrides: Partial<PolicyValues> = {}): PolicyValues {
  return {
    coverageOrder: 'Primary', payerType: '', payerUuid: '', payerName: '', otherPayerId: '', otherPayerName: '',
    memberId: '', groupNumber: '', effectiveStart: '', effectiveEnd: '',
    relationshipToInsured: 'Self', relationshipOther: '', subscriberFirst: '', subscriberLast: '',
    subscriberDob: '', subscriberSex: '', sameAddress: true, subscriberAddress1: '',
    subscriberAddress2: '', subscriberCity: '', subscriberState: '', subscriberZip: '',
    cardFrontUrl: '', cardBackUrl: '',
    ...overrides,
  };
}

/** Every field blank, insurance defaulting to Yes the way the desk asks it. */
export function emptyPatientAddValues(): PatientAddValues {
  return {
    prefix: '', firstName: '', middleName: '', lastName: '', suffix: '', preferredName: '',
    dob: '', birthSex: '', ssn: '', country: 'United States', addressLine1: '', addressLine2: '',
    city: '', state: '', zip: '', mobilePhone: '', mobileNote: '', homePhone: '', workPhone: '', email: '', emailNote: '',
    contactPreference: '', preferredLab: '',
    patientType: 'Outpatient', nationality: '', nationalityOther: '', maritalStatus: '',
    patientStatus: 'Active',
    race: '', raceDetails: '', ethnicity: '', ethnicityDetails: '', tribalAffiliation: '',
    language: 'English (en)', sexualOrientation: '', genderIdentity: '', pronouns: '',
    sexForClinicalUse: '', previousName: '',
    privacyPolicy: false, protectData: '', medicationHistoryImport: 'Patient consents',
    cahps: 'No', residesInNursingHome: 'No', incarcerated: 'No', patientDataRestrictions: 'No',
    declineReminders: false, excludeClinicalReports: false,
    hasInsurance: 'Yes', policies: [emptyPolicy()],
    guarantorRelationship: 'Parent', guarantorFirst: '', guarantorMiddle: '', guarantorLast: '',
    guarantorSuffix: '', guarantorDob: '', guarantorGender: '', guarantorSsn: '',
    guarantorCell: '', guarantorHome: '', guarantorWork: '', guarantorEmail: '',
    guarantorCountry: 'United States', guarantorAddress1: '', guarantorAddress2: '',
    guarantorCity: '', guarantorState: '', guarantorZip: '', guarantorComments: '',
  };
}
