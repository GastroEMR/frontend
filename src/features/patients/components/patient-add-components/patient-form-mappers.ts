/**
 * Form values ⇄ API payloads for the patient record — shared by the Add
 * Patient page and the chart's Edit Info / Insurance drawers, so the two
 * never disagree about a field's name or shape.
 */
import { OTHER_PAYER } from '../../../../lib/payer-options';
import dayjs from '../../../../lib/dayjs';
import type {
  PatchedPatientUpdate,
  PatientCreate,
  PatientDetail,
  PatientInsurance,
} from '../../../../sdk/schemas';
import { readPendingImage } from '../../../../lib/pending-image';
import { NATIONALITY_OPTIONS, languageLabel, stateName } from '../../constants/patient-add-constants';
import type {
  ApiGuarantor,
  ApiPolicy,
  PatientDetailRelations,
  PatientPharmacyEntry,
  PatientProviderEntry,
  SupportPerson,
} from '../../types';
import {
  emptyPatientAddValues,
  emptyPolicy,
  isMinor,
  type PatientAddValues,
  type PolicyValues,
} from './patient-add-schema';

export interface SectionRows {
  pharmacies: PatientPharmacyEntry[];
  providers: PatientProviderEntry[];
  supportPersons: SupportPerson[];
}

/** A picker value as the API's date, or null for "not given". */
const isoDate = (value: string) => (value ? dayjs(value).format('YYYY-MM-DD') : null);

/**
 * One policy as the API takes it. The select already holds the payer uuid.
 * "Self" sends blank subscriber columns: the subscriber IS the patient and is
 * read off the chart, so anything typed under an earlier relationship goes.
 */
export function toApiPolicy(policy: PolicyValues): PatientInsurance {
  const self = policy.relationshipToInsured === 'Self';
  const other = policy.payerUuid === OTHER_PAYER;
  return {
    payer_uuid: other ? null : policy.payerUuid || null,
    // "Other": the typed payer, and the type picked for it (a master payer brings its own).
    other_payer_id: other ? policy.otherPayerId : '',
    other_payer_name: other ? policy.otherPayerName : '',
    insurance_type: other ? policy.payerType : '',
    coverage_order: policy.coverageOrder,
    member_id: policy.memberId,
    group_number: policy.groupNumber,
    effective_start: isoDate(policy.effectiveStart),
    effective_end: isoDate(policy.effectiveEnd),
    relationship_to_insured: policy.relationshipToInsured,
    relationship_other: policy.relationshipOther,
    subscriber_first_name: self ? '' : policy.subscriberFirst,
    subscriber_last_name: self ? '' : policy.subscriberLast,
    subscriber_dob: self ? null : isoDate(policy.subscriberDob),
    subscriber_sex: self ? '' : policy.subscriberSex,
    subscriber_same_address: self ? true : policy.sameAddress,
    subscriber_line1: self ? '' : policy.subscriberAddress1,
    subscriber_line2: self ? '' : policy.subscriberAddress2,
    subscriber_city: self ? '' : policy.subscriberCity,
    subscriber_state: self ? '' : policy.subscriberState,
    subscriber_zip: self ? '' : policy.subscriberZip,
    card_front_url: policy.cardFrontUrl,
    card_back_url: policy.cardBackUrl,
  };
}

/**
 * The Guarantor block as the API takes it — or nothing at all.
 *
 * Only sent for a minor, because that is the only time the form asks: an adult
 * IS their own guarantor and the record says so without being told. Sending it
 * unconditionally would write a stale block onto the chart of somebody whose
 * date of birth had just been corrected upward.
 */
export function toApiGuarantor(values: PatientAddValues) {
  return {
    relationship: values.guarantorRelationship,
    first_name: values.guarantorFirst,
    middle_name: values.guarantorMiddle,
    last_name: values.guarantorLast,
    suffix: values.guarantorSuffix,
    dob: isoDate(values.guarantorDob),
    gender: values.guarantorGender,
    ssn: values.guarantorSsn,
    cell_phone: values.guarantorCell,
    home_phone: values.guarantorHome,
    work_phone: values.guarantorWork,
    email: values.guarantorEmail,
    address: {
      line1: values.guarantorAddress1,
      line2: values.guarantorAddress2,
      city: values.guarantorCity,
      state: values.guarantorState,
      zip: values.guarantorZip,
      country: values.guarantorCountry,
    },
    comments: values.guarantorComments,
  };
}

/** `{ guarantor }` for a minor, nothing for an adult — shared by create and the Edit Info PATCH. */
export function toGuarantorPayload(values: PatientAddValues) {
  return isMinor(values.dob) ? { guarantor: toApiGuarantor(values) } : {};
}

/**
 * The form's display values renamed into the API's contract. All label→stored
 * translation ('Outpatient' → OUTPATIENT, 'Yes — …' → booleans) happens
 * server-side in `patients/serializers.py`, so this stays a flat rename.
 */
/**
 * The Profile Info block — what the chart's Edit Info drawer PATCHes, and
 * the scalar half of the create payload.
 */
export function toProfilePayload(values: PatientAddValues): PatchedPatientUpdate {
  return {
    first_name: values.firstName,
    last_name: values.lastName,
    email: values.email,
    email_note: values.emailNote,
    prefix: values.prefix,
    middle_name: values.middleName,
    suffix: values.suffix,
    preferred_name: values.preferredName,
    previous_name: values.previousName,
    // Normalized here as well as in the picker: form state can hold a value
    // stored before the picker wrote plain dates (or a lead's prefill), and
    // the API accepts only YYYY-MM-DD.
    dob: values.dob ? dayjs(values.dob).format('YYYY-MM-DD') : values.dob,
    birth_sex: values.birthSex,
    ssn: values.ssn,
    address: {
      line1: values.addressLine1,
      line2: values.addressLine2,
      city: values.city,
      state: values.state,
      zip: values.zip,
      country: values.country,
    },
    mobile_phone: values.mobilePhone,
    mobile_note: values.mobileNote,
    home_phone: values.homePhone,
    work_phone: values.workPhone,
    contact_preference: values.contactPreference,
    preferred_lab: values.preferredLab,
    status: values.patientStatus,
    patient_type: values.patientType,
    nationality: values.nationality === 'Other' ? values.nationalityOther.trim() : values.nationality,
    marital_status: values.maritalStatus,
    race: values.race,
    race_details: values.raceDetails,
    ethnicity: values.ethnicity,
    ethnicity_details: values.ethnicityDetails,
    tribal_affiliation: values.tribalAffiliation,
    preferred_language: values.language,
    sexual_orientation: values.sexualOrientation,
    gender_identity: values.genderIdentity,
    pronouns: values.pronouns,
    sex_for_clinical_use: values.sexForClinicalUse,
    privacy_policy_accepted: values.privacyPolicy,
    protect_data: values.protectData,
    medication_history_consent: values.medicationHistoryImport,
    cahps_state_restriction: values.cahps,
    resides_in_nursing_home: values.residesInNursingHome,
    incarcerated: values.incarcerated,
    declines_care_reminders: values.declineReminders,
    exclude_from_clinical_reports: values.excludeClinicalReports,
    has_insurance: values.hasInsurance,
  };
}

export function buildPayload(
  values: PatientAddValues,
  rows: SectionRows,
  leadUuid: string | null,
): PatientCreate {
  return {
    ...(toProfilePayload(values) as PatientCreate),
    ...(leadUuid ? { lead_uuid: leadUuid } : {}),
    ...toGuarantorPayload(values),
    is_draft: false,
    // "No" means self-pay: whatever policies the form still holds are noise.
    insurances: values.hasInsurance === 'Yes' ? values.policies.map(toApiPolicy) : [],
    ...toRelationsPayload(rows),
  };
}

/**
 * The Support Persons / Providers / Pharmacies sections as the API takes them
 * — the create payload's tail, and what the chart's Edit Info drawer PATCHes.
 */
export function toRelationsPayload(rows: SectionRows) {
  return {
    pharmacies: rows.pharmacies.map((row) => ({ pharmacy_uuid: row.id })),
    providers: rows.providers.map((row) =>
      row.providerUuid
        ? { provider_uuid: row.providerUuid }
        : {
            other: {
              name: row.name,
              email: row.email,
              specialty: row.specialty,
              phone: row.phone,
            },
          },
    ),
    support_persons: rows.supportPersons.map((person) => ({
      first_name: person.firstName,
      last_name: person.lastName,
      relationship: person.relationship,
      phone: person.phone,
      email: person.email,
      is_emergency_contact: person.emergency,
      is_hipaa_approved: person.hipaa,
    })),
  };
}

/**
 * A draft is the same payload with the blanks left out instead of failed on:
 * the API relaxes dob / birth sex / phone / address when `is_draft`, and an
 * omitted optional beats an empty string it would still validate. The
 * `lead_uuid` rides along so the draft stays findable from its lead — the
 * API links without converting, and the lead stays open in the inbox.
 */
export function buildDraftPayload(
  values: PatientAddValues,
  rows: SectionRows,
  leadUuid: string | null,
): PatientCreate {
  const { dob, birth_sex, mobile_phone, address, ...rest } = buildPayload(values, rows, leadUuid);
  const hasAddress = Object.values(address).some(Boolean);
  return {
    ...rest,
    is_draft: true,
    ...(dob ? { dob } : {}),
    ...(birth_sex ? { birth_sex } : {}),
    ...(mobile_phone ? { mobile_phone } : {}),
    ...(hasAddress ? { address } : {}),
  } as PatientCreate;
}

/**
 * The card previews (`blob:` URLs) become the bytes the record carries — call
 * before building a payload, so the policy and its photos are one request.
 */
export async function withCardImages<T extends { policies: PolicyValues[] }>(values: T): Promise<T> {
  const policies = await Promise.all(
    values.policies.map(async (policy) => ({
      ...policy,
      cardFrontUrl: await readPendingImage(policy.cardFrontUrl),
      cardBackUrl: await readPendingImage(policy.cardBackUrl),
    })),
  );
  return { ...values, policies };
}

/** The reverse of `toRelationsPayload`: a record's sections as the rows they edit in. */
export function relationsToRows(detail: PatientDetail | null): SectionRows {
  const relations = (detail ?? {}) as unknown as PatientDetailRelations;
  return {
    pharmacies: (relations.pharmacies ?? []).map((row) => ({
      id: row.pharmacy_uuid, name: row.name, type: row.pharmacy_type,
      address: row.address, phone: row.phone, rcopiaId: row.rcopia_id ?? '',
    })),
    providers: (relations.providers ?? []).map((row) => ({
      id: row.provider_uuid, providerUuid: row.provider_uuid, name: row.name,
      role: row.role, specialty: row.specialty, institution: '',
      phone: row.phone, email: row.email, status: row.status,
    })),
    supportPersons: (relations.support_persons ?? []).map((row, index) => ({
      id: `SP-${index}`, firstName: row.first_name, lastName: row.last_name,
      relationship: row.relationship, phone: row.phone, email: row.email,
      emergency: row.is_emergency_contact, hipaa: row.is_hipaa_approved,
    })),
  };
}

/** The reverse of `toApiPolicy`. */
export function fromApiPolicy(row: ApiPolicy): PolicyValues {
  return emptyPolicy({
    coverageOrder: row.coverage_order, payerType: row.payer_type,
    payerUuid: row.payer_uuid ?? (row.other_payer_name ? OTHER_PAYER : ''),
    payerName: row.payer_uuid ? row.payer_name : '',
    otherPayerId: row.other_payer_id, otherPayerName: row.other_payer_name,
    memberId: row.member_id, groupNumber: row.group_number,
    effectiveStart: row.effective_start ?? '', effectiveEnd: row.effective_end ?? '',
    relationshipToInsured: row.relationship_to_insured, relationshipOther: row.relationship_other,
    subscriberFirst: row.subscriber_first_name, subscriberLast: row.subscriber_last_name,
    subscriberDob: row.subscriber_dob ?? '', subscriberSex: row.subscriber_sex,
    sameAddress: row.subscriber_same_address, subscriberAddress1: row.subscriber_line1,
    subscriberAddress2: row.subscriber_line2, subscriberCity: row.subscriber_city,
    subscriberState: stateName(row.subscriber_state), subscriberZip: row.subscriber_zip,
    cardFrontUrl: row.card_front_url, cardBackUrl: row.card_back_url,
  });
}

/**
 * The reverse of `toApiGuarantor`. Nothing on a chart without one, so the
 * blanks from `emptyPatientAddValues()` stand.
 *
 * A saved draft that came back with its guarantor dropped used to make the
 * registrar re-type all six required answers on the way back in.
 */
function guarantorFields(
  guarantor: ApiGuarantor | null | undefined,
): Partial<PatientAddValues> {
  if (!guarantor) return {};
  // Null on a draft saved before the address was reached.
  const address = guarantor.address;
  return {
    guarantorRelationship: guarantor.relationship || 'Parent',
    guarantorFirst: guarantor.first_name ?? '',
    guarantorMiddle: guarantor.middle_name ?? '',
    guarantorLast: guarantor.last_name ?? '',
    guarantorSuffix: guarantor.suffix ?? '',
    guarantorDob: guarantor.dob ?? '',
    guarantorGender: guarantor.gender ?? '',
    guarantorSsn: guarantor.ssn ?? '',
    guarantorCell: guarantor.cell_phone ?? '',
    guarantorHome: guarantor.home_phone ?? '',
    guarantorWork: guarantor.work_phone ?? '',
    guarantorEmail: guarantor.email ?? '',
    guarantorCountry: address?.country || 'United States',
    guarantorAddress1: address?.line1 ?? '',
    guarantorAddress2: address?.line2 ?? '',
    guarantorCity: address?.city ?? '',
    // Stored two-letter, shown by name — the same translation the patient's
    // own address gets one block up.
    guarantorState: stateName(address?.state),
    guarantorZip: address?.zip ?? '',
    guarantorComments: guarantor.comments ?? '',
  };
}

/** A stored nationality outside the list was typed under "Other". */
function nationalityFields(stored: string | undefined): Pick<PatientAddValues, 'nationality' | 'nationalityOther'> {
  if (!stored || NATIONALITY_OPTIONS.includes(stored)) return { nationality: stored ?? '', nationalityOther: '' };
  return { nationality: 'Other', nationalityOther: stored };
}

/**
 * The detail shape back into form values — the reverse of `buildPayload`.
 * A draft may omit what a full record must carry, so the `??` fallbacks on
 * typed-required fields are real.
 */
export function draftToFormValues(draft: PatientDetail): PatientAddValues {
  const policies = (draft as unknown as PatientDetailRelations).insurances ?? [];
  return {
    ...emptyPatientAddValues(),
    prefix: draft.prefix ?? '',
    firstName: draft.first_name ?? '',
    middleName: draft.middle_name ?? '',
    lastName: draft.last_name ?? '',
    suffix: draft.suffix ?? '',
    preferredName: draft.preferred_name ?? '',
    previousName: draft.previous_name ?? '',
    dob: draft.dob ?? '',
    birthSex: draft.birth_sex ?? '',
    ssn: draft.ssn ?? '',
    country: draft.address?.country || 'United States',
    addressLine1: draft.address?.line1 ?? '',
    addressLine2: draft.address?.line2 ?? '',
    city: draft.address?.city ?? '',
    state: stateName(draft.address?.state),
    zip: draft.address?.zip ?? '',
    mobilePhone: draft.mobile_phone ?? '',
    mobileNote: draft.mobile_note ?? '',
    homePhone: draft.home_phone ?? '',
    workPhone: draft.work_phone ?? '',
    email: draft.email ?? '',
    emailNote: draft.email_note ?? '',
    contactPreference: draft.contact_preference ?? '',
    preferredLab: draft.preferred_lab ?? '',
    patientType: draft.patient_type ?? 'Outpatient',
    ...nationalityFields(draft.nationality),
    maritalStatus: draft.marital_status ?? '',
    patientStatus: draft.status ?? 'Active',
    race: draft.race ?? '',
    raceDetails: draft.race_details ?? '',
    ethnicity: draft.ethnicity ?? '',
    ethnicityDetails: draft.ethnicity_details ?? '',
    tribalAffiliation: draft.tribal_affiliation ?? '',
    language: languageLabel(draft.preferred_language ?? 'en'),
    sexualOrientation: draft.sexual_orientation ?? '',
    genderIdentity: draft.gender_identity ?? '',
    pronouns: draft.pronouns ?? '',
    sexForClinicalUse: draft.sex_for_clinical_use ?? '',
    privacyPolicy: draft.privacy_policy_accepted ?? false,
    protectData: draft.protect_data,
    medicationHistoryImport: draft.medication_history_consent,
    cahps: draft.cahps_state_restriction,
    residesInNursingHome: draft.resides_in_nursing_home || 'No',
    incarcerated: draft.incarcerated || 'No',
    declineReminders: draft.declines_care_reminders ?? false,
    excludeClinicalReports: draft.exclude_from_clinical_reports ?? false,
    hasInsurance: draft.has_insurance === 'No' ? 'No' : 'Yes',
    // A blank policy stays on screen for "Yes" with nothing saved yet.
    policies: policies.length ? policies.map(fromApiPolicy) : [emptyPolicy()],
    ...guarantorFields((draft as unknown as PatientDetailRelations).guarantor),
  };
}

/**
 * Edit Info asks "Inform the patient?" only when an address is REPLACED by
 * another (a change of case is no change). An address added to a chart that had
 * none needs no question: the server mails the first portal invite on its own.
 */
export function emailReplaced(detail: { email?: string | null }, newEmail: string): boolean {
  const before = (detail.email ?? '').trim().toLowerCase();
  const after = newEmail.trim().toLowerCase();
  return !!before && !!after && before !== after;
}
