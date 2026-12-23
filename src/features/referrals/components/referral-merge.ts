import dayjs from '../../../lib/dayjs';
import type { InsuranceInput, PatchedPatientUpdate, PatientDetail } from '../../../sdk/schemas';
import type { ApiPolicy } from '../../patients/types';
import { OTHER_PAYER } from '../../../lib/payer-options';
import { isMinorDob, type ProcessFormValues } from './referral-process-form-schema';

/** One field of a merge: what the chart holds now, what the reviewed fax says. */
export interface MergeRow {
  label: string;
  current: string;
  incoming: string;
  /** The fax's value will overwrite the chart's. */
  changes: boolean;
}

const digits = (value: string) => value.replace(/\D/g, '');
const isoDate = (value: string) => (value ? dayjs(value).format('YYYY-MM-DD') : '');

/** Chart value → fax value, per field the Process form holds. `same` compares ignoring formatting. */
function fields(values: ProcessFormValues, chart: PatientDetail) {
  const address = chart.address;
  return [
    { label: 'Prefix', current: chart.prefix ?? '', incoming: values.prefix },
    { label: 'First name', current: chart.first_name, incoming: values.firstName },
    { label: 'Middle name', current: chart.middle_name ?? '', incoming: values.middleName },
    { label: 'Last name', current: chart.last_name, incoming: values.lastName },
    { label: 'Preferred name', current: chart.preferred_name ?? '', incoming: values.preferredName },
    { label: 'Date of birth', current: chart.dob ?? '', incoming: isoDate(values.dob) },
    { label: 'Sex at birth', current: chart.birth_sex, incoming: values.gender },
    { label: 'Mobile number', current: chart.mobile_phone ?? '', incoming: values.phone, same: (a: string, b: string) => digits(a) === digits(b) },
    { label: 'Email', current: chart.email, incoming: values.email },
    { label: 'Address line 1', current: address?.line1 ?? '', incoming: values.address1 },
    { label: 'Address line 2', current: address?.line2 ?? '', incoming: values.address2 },
    { label: 'City', current: address?.city ?? '', incoming: values.city },
    { label: 'State', current: address?.state ?? '', incoming: values.state },
    { label: 'ZIP code', current: address?.zip ?? '', incoming: values.zip },
    { label: 'Country', current: address?.country ?? '', incoming: values.country },
    ...(isMinorDob(values.dob)
      ? [
          { label: 'Guarantor relationship', current: guarantorOf(chart).relationship ?? '', incoming: values.guarantorRelationship },
          { label: 'Guarantor first name', current: guarantorOf(chart).first_name ?? '', incoming: values.guarantorFirst },
          { label: 'Guarantor last name', current: guarantorOf(chart).last_name ?? '', incoming: values.guarantorLast },
          {
            label: 'Guarantor cell phone',
            current: guarantorOf(chart).cell_phone ?? '',
            incoming: values.guarantorPhone,
            same: (a: string, b: string) => digits(a) === digits(b),
          },
          { label: 'Guarantor email', current: guarantorOf(chart).email ?? '', incoming: values.guarantorEmail },
        ]
      : []),
  ];
}

/**
 * A minor's guarantor as the patient API takes it (create and PATCH), or
 * nothing for an adult — who is their own guarantor. "Same address" copies
 * the patient's.
 */
export function guarantorPayload(values: ProcessFormValues) {
  if (!isMinorDob(values.dob)) return undefined;
  const same = values.guarantorSameAddress;
  return {
    relationship: values.guarantorRelationship,
    first_name: values.guarantorFirst,
    last_name: values.guarantorLast,
    cell_phone: values.guarantorPhone,
    email: values.guarantorEmail,
    address: {
      line1: same ? values.address1 : values.guarantorAddress1,
      line2: same ? values.address2 : '',
      city: same ? values.city : values.guarantorCity,
      state: same ? values.state : values.guarantorState,
      zip: same ? values.zip : values.guarantorZip,
      country: (same && values.country) || 'United States',
    },
  };
}

/** The chart's guarantor as a string lookup — the API sends it loosely typed. */
const guarantorOf = (chart: PatientDetail) => (chart.guarantor ?? {}) as Record<string, string>;

/**
 * The merge review: every field the fax filled in, and whether it changes the
 * chart. A blank on the fax never erases what the chart already holds.
 */
export function compareRows(values: ProcessFormValues, chart: PatientDetail): MergeRow[] {
  return fields(values, chart)
    .filter((field) => field.incoming.trim())
    .map(({ label, current, incoming, same }) => ({
      label,
      current,
      incoming,
      changes: !(same ?? ((a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()))(current, incoming),
    }));
}

/**
 * The PATCH that overrides the chart with the reviewed fax: only fields the
 * fax filled in; the address is sent whole, the chart's own parts kept where
 * the fax left one blank.
 */
export function mergePayload(values: ProcessFormValues, chart: PatientDetail): PatchedPatientUpdate {
  const filled = (value: string) => (value.trim() ? value : undefined);
  const address = chart.address;
  const payload: Record<string, unknown> = {
    prefix: filled(values.prefix),
    first_name: filled(values.firstName),
    middle_name: filled(values.middleName),
    last_name: filled(values.lastName),
    preferred_name: filled(values.preferredName),
    dob: filled(isoDate(values.dob)),
    birth_sex: filled(values.gender),
    mobile_phone: filled(values.phone),
    email: filled(values.email),
  };
  if ([values.address1, values.address2, values.city, values.state, values.zip, values.country].some((v) => v.trim())) {
    payload.address = {
      line1: filled(values.address1) ?? address?.line1 ?? '',
      line2: filled(values.address2) ?? address?.line2 ?? '',
      city: filled(values.city) ?? address?.city ?? '',
      state: filled(values.state) ?? address?.state ?? '',
      zip: filled(values.zip) ?? address?.zip ?? '',
      country: filled(values.country) ?? address?.country ?? 'United States',
    };
  }
  // The guarantor block is replaced whole; the schema has made it complete.
  payload.guarantor = guarantorPayload(values);
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined)) as PatchedPatientUpdate;
}

/**
 * The referral's coverage as a primary policy, or nothing when the referral has none (self-pay).
 * The form has already made it whole (`refineCoverage`): a payer-master uuid, or "Other" with its
 * Payer ID and Name typed; a Member ID; the subscriber when it is not the patient.
 */
export function policyPayload(values: ProcessFormValues): InsuranceInput | undefined {
  if (!values.insurer) return undefined;
  const other = values.insurer === OTHER_PAYER;
  // "Self" reads the subscriber off the patient: nothing of theirs is stored.
  const notSelf = values.relationshipToInsured !== 'Self';
  const typed = notSelf && !values.subscriberSameAddress;
  const date = (value: string) => (value ? isoDate(value) : null);
  return {
    payer_uuid: other ? null : values.insurer,
    other_payer_id: other ? values.otherPayerId.trim() : '',
    other_payer_name: other ? values.otherPayerName.trim() : '',
    insurance_type: other ? values.payerType : '',
    coverage_order: values.coverageOrder || 'Primary',
    member_id: values.memberId.trim(),
    group_number: values.groupNumber.trim(),
    effective_start: date(values.effectiveStart),
    effective_end: date(values.effectiveEnd),
    relationship_to_insured: values.relationshipToInsured,
    relationship_other: values.relationshipToInsured === 'Other' ? values.relationshipOther.trim() : '',
    subscriber_first_name: notSelf ? values.subscriberFirst.trim() : '',
    subscriber_last_name: notSelf ? values.subscriberLast.trim() : '',
    subscriber_dob: notSelf ? date(values.subscriberDob) : null,
    subscriber_sex: notSelf ? values.subscriberSex : '',
    subscriber_same_address: !typed,
    subscriber_line1: typed ? values.subscriberAddress1.trim() : '',
    subscriber_line2: typed ? values.subscriberAddress2.trim() : '',
    subscriber_city: typed ? values.subscriberCity.trim() : '',
    subscriber_state: typed ? values.subscriberState : '',
    subscriber_zip: typed ? values.subscriberZip.trim() : '',
  };
}

/** The carrier as a person reads it: the master payer's name, or "Other"'s typed name and ID. */
export const carrierLabel = (values: Pick<ProcessFormValues, 'insurer' | 'insurerName' | 'otherPayerId' | 'otherPayerName'>) =>
  values.insurer === OTHER_PAYER
    ? `${values.otherPayerName} (Insurance ID ${values.otherPayerId || '—'})`
    : values.insurerName;

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The chart already holds the referral's policy: the same payer and the same Member ID. */
export function chartHasPolicy(values: ProcessFormValues, policies: readonly ApiPolicy[]): boolean {
  const other = values.insurer === OTHER_PAYER;
  return policies.some((policy) =>
    sameText(policy.member_id, values.memberId)
    && (other ? !policy.payer_uuid && sameText(policy.other_payer_id, values.otherPayerId) : policy.payer_uuid === values.insurer));
}

/** One coverage field: the chart's primary policy beside the referral's. */
export function coverageRows(values: ProcessFormValues, primary: ApiPolicy | undefined): MergeRow[] {
  const subscriber = (first: string, last: string) => `${first} ${last}`.trim();
  const rows = [
    { label: 'Insurance carrier', current: primary?.payer_name ?? '', incoming: carrierLabel(values) },
    { label: 'Member ID', current: primary?.member_id ?? '', incoming: values.memberId },
    { label: 'Group number', current: primary?.group_number ?? '', incoming: values.groupNumber },
    { label: 'Coverage order', current: primary?.coverage_order ?? '', incoming: values.coverageOrder },
    { label: 'Effective start', current: primary?.effective_start ?? '', incoming: values.effectiveStart ? isoDate(values.effectiveStart) : '' },
    { label: 'Effective end', current: primary?.effective_end ?? '', incoming: values.effectiveEnd ? isoDate(values.effectiveEnd) : '' },
    { label: 'Relationship to insured', current: primary?.relationship_to_insured ?? '', incoming: values.relationshipToInsured },
    {
      label: 'Subscriber',
      current: primary ? subscriber(primary.subscriber_first_name, primary.subscriber_last_name) : '',
      incoming: values.relationshipToInsured === 'Self' ? '' : subscriber(values.subscriberFirst, values.subscriberLast),
    },
  ];
  return rows
    .filter((row) => row.current.trim() || row.incoming.trim())
    .map((row) => ({ ...row, changes: !sameText(row.current, row.incoming) }));
}
