import dayjs from '../../../lib/dayjs';
import { usePatientsRetrieve } from '../../../sdk/patients';
import { isForbidden } from '../../../api/error-message';
import type { PatientDetail, PatientAddress } from '../../../sdk/schemas';
import { formatDate, formatMoney, formatPhone, maskSSN } from '../../../lib/formatters';
import { isMinor } from '../components/patient-add-components/patient-add-schema';
import { COVERAGE_ORDER_OPTIONS, languageName } from '../constants/patient-add-constants';
import { BLANK } from '../constants/patient-chart-constants';
import { portalAccessFromApi } from '../constants/patient-directory-constants';
import type {
  ApiPolicy,
  ChartInsurance,
  ChartPatient,
  ChartProvider,
  PatientDetailRelations,
  PatientStatus,
} from '../types';

/** Blank → —, so every label/value pair renders something. */
export const dash = (value: string | null | undefined): string => (value?.trim() ? value : BLANK);

export function ageOf(dobIso: string | null | undefined, today = dayjs()): number | null {
  if (!dobIso) return null;
  const dob = dayjs(dobIso);
  return dob.isValid() ? today.diff(dob, 'year') : null;
}

/** "12 Main St, Apt 2, Fargo, ND 58102" — skips the blanks. */
export function addressLine(address: PatientAddress | null | undefined): string {
  if (!address) return BLANK;
  const cityState = [address.city, address.state].filter(Boolean).join(', ');
  const parts = [address.line1, address.line2, [cityState, address.zip].filter(Boolean).join(' ')];
  return dash(parts.filter(Boolean).join(', '));
}

/**
 * The provider whose role is primary care, else none. No fallback to the first
 * row: a Referring provider shown as "Primary Provider" in the banner would
 * contradict the Role the desk chose (KAN-694).
 */
export function primaryProviderOf(providers: ChartProvider[]): ChartProvider | null {
  return providers.find((p) => p.role.toLowerCase().includes('primary')) ?? null;
}

const yesNo = (value: boolean | undefined) => (value ? 'Yes' : 'No');

/** "start – end", "start – Present", or — when neither is set. */
function dateRange(start: string | null, end: string | null): string {
  if (!start && !end) return BLANK;
  return `${start ? formatDate(start) : BLANK} – ${end ? formatDate(end) : 'Present'}`;
}

/** `self` is the patient: a Self policy keeps no subscriber columns, so it reads off the chart. */
function toInsurance(row: ApiPolicy, self: { name: string; dob: string; sex: string }): ChartInsurance {
  const isSelf = row.relationship_to_insured === 'Self';
  const relationship =
    row.relationship_to_insured === 'Other' && row.relationship_other
      ? row.relationship_other
      : row.relationship_to_insured;
  return {
    uuid: row.uuid,
    coverageOrder: dash(row.coverage_order),
    payerName: dash(row.payer_name),
    otherPayerId: row.other_payer_id,
    payerType: dash(row.payer_type),
    memberId: dash(row.member_id),
    groupNumber: dash(row.group_number),
    dateRange: dateRange(row.effective_start, row.effective_end),
    relationship: dash(relationship),
    subscriberName: isSelf ? self.name : dash(`${row.subscriber_first_name} ${row.subscriber_last_name}`.trim()),
    subscriberDob: isSelf ? self.dob : row.subscriber_dob ? formatDate(row.subscriber_dob) : BLANK,
    subscriberSex: isSelf ? self.sex : dash(row.subscriber_sex),
    subscriberAddress: isSelf || row.subscriber_same_address
      ? 'Same as patient'
      : addressLine({
          line1: row.subscriber_line1, line2: row.subscriber_line2, city: row.subscriber_city,
          state: row.subscriber_state, zip: row.subscriber_zip, country: '',
        }),
    cardFrontUrl: row.card_front_url ?? '',
    cardBackUrl: row.card_back_url ?? '',
  };
}

/** `{ debit: '$42.00', credit: '$5.00' }` (credit null when none); null when the API sends none (no `billing.view_patient_account`). */
export function balanceParts(due?: string | null, credit?: string | null): ChartPatient['balance'] {
  if (due === null || due === undefined) return null;
  return {
    debit: formatMoney(Number(due), { symbol: true }),
    credit: Number(credit) > 0 ? formatMoney(Number(credit), { symbol: true }) : null,
    creditAmount: Number(credit) || 0,
  };
}

/** The detail endpoint's shape into what the chart renders. */
/** A contact field skipped with a note at registration. */
const NOT_PROVIDED = 'Not provided';

export function toChartPatient(detail: PatientDetail, today = dayjs()): ChartPatient {
  const relations = detail as unknown as PatientDetailRelations;
  const age = ageOf(detail.dob, today);
  const providers: ChartProvider[] = (relations.providers ?? []).map((row) => ({
    uuid: row.provider_uuid, name: dash(row.name), role: dash(row.role),
    specialty: dash(row.specialty), phone: formatPhone(row.phone), email: dash(row.email),
    status: dash(row.status),
  }));
  const withDetails = (value: string | undefined, details: string | undefined) =>
    dash(value && details ? `${value} — ${details}` : value);

  return {
    uuid: detail.uuid,
    userUuid: detail.user_uuid,
    mrn: detail.mrn,
    firstName: detail.first_name ?? '',
    lastName: detail.last_name ?? '',
    fullName: [detail.prefix, detail.first_name, detail.middle_name, detail.last_name, detail.suffix]
      .filter(Boolean)
      .join(' '),
    status: (detail.status as PatientStatus) ?? 'Active',
    // Only an Active chart takes actions; the one exception is the button
    // that makes it Active again (`profile-module.tsx`).
    locked: detail.status !== 'Active',
    invitePending: !!detail.portal_invite_pending,
    lastVisit: detail.last_visit ? formatDate(detail.last_visit) : BLANK,
    lastSigned: dash(relations.last_signed?.name),
    balance: balanceParts(detail.balance_due, detail.credit),
    // An open invoice is with the collection agency: the patient cannot be scheduled.
    inCollections: !!detail.in_collections,
    // KAN-2083: a chart that is not Active has no live portal, whatever its login's state.
    portal: detail.status !== 'Active' ? 'Inactive' : portalAccessFromApi(detail.portal_status),
    age,
    isMinor: isMinor(detail.dob ?? ''),
    dobLabel: detail.dob ? `${formatDate(detail.dob)} (${age} yrs)` : BLANK,
    born: detail.dob ?? '',
    avatarUrl: detail.avatar_url ?? '',
    birthSex: dash(detail.birth_sex),
    genderIdentity: dash(detail.gender_identity),
    pronouns: dash(detail.pronouns),
    language: dash(detail.preferred_language ? languageName(detail.preferred_language) : ''),
    mobilePhone: !detail.mobile_phone && detail.mobile_note ? NOT_PROVIDED : formatPhone(detail.mobile_phone),
    mobileNote: detail.mobile_note ?? '',
    homePhone: formatPhone(detail.home_phone),
    workPhone: formatPhone(detail.work_phone),
    email: !detail.email && detail.email_note ? NOT_PROVIDED : dash(detail.email),
    emailNote: detail.email_note ?? '',
    contactPreference: dash(detail.contact_preference),
    preferredLab: dash(detail.preferred_lab),
    address: addressLine(detail.address),
    ssnMasked: dash(detail.ssn ? maskSSN(detail.ssn) : ''),
    preferredName: dash(detail.preferred_name),
    previousName: dash(detail.previous_name),
    patientType: dash(detail.patient_type),
    nationality: dash(detail.nationality),
    race: withDetails(detail.race, detail.race_details),
    ethnicity: withDetails(detail.ethnicity, detail.ethnicity_details),
    tribalAffiliation: dash(detail.tribal_affiliation),
    maritalStatus: dash(detail.marital_status),
    sexualOrientation: dash(detail.sexual_orientation),
    sexForClinicalUse: dash(detail.sex_for_clinical_use),
    registeredOn: formatDate(detail.created_at),
    sharing: {
      privacyPolicy: yesNo(detail.privacy_policy_accepted),
      protectData: dash(detail.protect_data),
      medicationHistory: dash(detail.medication_history_consent),
      cahps: dash(detail.cahps_state_restriction),
      residesInNursingHome: dash(detail.resides_in_nursing_home),
      incarcerated: dash(detail.incarcerated),
      declinesReminders: yesNo(detail.declines_care_reminders),
      excludedFromReports: yesNo(detail.exclude_from_clinical_reports),
    },
    providers,
    primaryProvider: primaryProviderOf(providers),
    pharmacies: (relations.pharmacies ?? []).map((row) => ({
      uuid: row.pharmacy_uuid, name: dash(row.name), type: dash(row.pharmacy_type),
      phone: formatPhone(row.phone), address: dash(row.address), isPreferred: !!row.is_preferred,
    })),
    supportPersons: (relations.support_persons ?? []).map((row) => ({
      name: dash(`${row.first_name} ${row.last_name}`.trim()), relationship: dash(row.relationship),
      phone: formatPhone(row.phone), email: dash(row.email),
      isEmergency: row.is_emergency_contact, isHipaa: row.is_hipaa_approved,
    })),
    // Primary first, then Secondary, then Tertiary — whatever order they were saved in.
    insurances: [...(relations.insurances ?? [])]
      .sort((a, b) => COVERAGE_ORDER_OPTIONS.indexOf(a.coverage_order) - COVERAGE_ORDER_OPTIONS.indexOf(b.coverage_order))
      .map((row) =>
        toInsurance(row, {
          name: dash(`${detail.first_name ?? ''} ${detail.last_name ?? ''}`.trim()),
          dob: detail.dob ? formatDate(detail.dob) : BLANK,
          sex: dash(detail.birth_sex),
        }),
      ),
    // Minors only, the same test that shows the section in Edit Info: an adult is
    // their own guarantor, even if one is still on file from before the DOB changed.
    guarantor: relations.guarantor && isMinor(detail.dob ?? '')
      ? {
          name: dash(
            [relations.guarantor.first_name, relations.guarantor.middle_name, relations.guarantor.last_name, relations.guarantor.suffix]
              .filter(Boolean)
              .join(' '),
          ),
          relationship: dash(relations.guarantor.relationship),
          dob: relations.guarantor.dob ? formatDate(relations.guarantor.dob) : BLANK,
          phone: formatPhone(relations.guarantor.cell_phone || relations.guarantor.home_phone || relations.guarantor.work_phone),
          email: dash(relations.guarantor.email),
          address: addressLine(relations.guarantor.address),
        }
      : null,
  };
}

/** `GET /api/patients/<uuid>/`, adapted for the chart. */
export function usePatientChart(uuid: string) {
  const query = usePatientsRetrieve(uuid, { query: { enabled: !!uuid } });
  return {
    patient: query.data?.data ? toChartPatient(query.data.data) : null,
    /** The raw record — what the edit drawers prefill from. */
    detail: query.data?.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    /** The role may not open this chart (403): a refusal, not a failure — nothing to retry. */
    isForbidden: isForbidden(query.error),
    refetch: query.refetch,
  };
}
