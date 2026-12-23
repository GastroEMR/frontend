import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import { PillTabs } from '../../../components/common';
import { ApiError } from '../../../api/client';
import { apiErrorCode, describeApiError } from '../../../lib/api-error';
import type { IncomingFaxPatient, PatientCreate, PatientDetail } from '../../../sdk/schemas';
import { getPatientsListQueryKey, patientsCreate, patientsInsurancesCreate, patientsList, patientsPartialUpdate, patientsRetrieve } from '../../../sdk/patients';
import { faxExtract, faxPatientName, isDecided } from '../hooks/use-referral-faxes';
import type { OcrExtract, Referral } from '../types';
import { guarantorPayload, mergePayload, policyPayload } from './referral-merge';
import type { ProcessFormValues } from './referral-process-form-schema';
import ReferralProcessView from './referral-process-view';

/** One patient's referral inside a document — what a fax entry and an email entry share. */
export type ProcessEntry = Pick<IncomingFaxPatient, 'uuid' | 'extracted' | 'patient' | 'patient_name' | 'patient_mrn' | 'rejected_at'>;

/** What Process document needs from a channel: how to read it, how to file an entry, and the document to show. */
export interface ProcessSource {
  uuid: string;
  /** Read it now (OCR / text extraction) — the entries, one per patient. Rejects with a message when it cannot be read. */
  read: () => Promise<readonly ProcessEntry[]>;
  link: (entryUuid: string, patientUuid: string) => Promise<ProcessEntry>;
  /** The channel's list, refreshed after every decision. */
  listKey: QueryKey;
  /** The document beside the form, for this entry. */
  document: (entry: ProcessEntry | null) => ReactNode;
}

/** The chart whose login is this email, in full — or null when nobody has it. */
async function findByEmail(email: string): Promise<PatientDetail | null> {
  const row = (await patientsList({ email, page_size: 1 })).data.results[0];
  return row ? (await patientsRetrieve(row.uuid)).data : null;
}

/** Create Patient's checks without saving (`validate_only`): the chart this would duplicate, or null
 *  when it would be created. Any other refusal (an email already taken, a missing field) is thrown. */
async function findDuplicate(values: ProcessFormValues): Promise<PatientDetail | null> {
  try {
    await patientsCreate(toPatient(values), { validate_only: true });
    return null;
  } catch (error) {
    if (!(error instanceof ApiError) || apiErrorCode(error) !== 'DUPLICATE_PATIENT') throw error;
    return (await patientsRetrieve(String((error.body as { patient_uuid: string }).patient_uuid))).data;
  }
}

/** The reviewed form as a new chart. The API says what is still missing (an adult's email, say). */
function toPatient(values: ProcessFormValues): PatientCreate {
  const policy = policyPayload(values);
  return {
    insurances: policy ? [policy] : [],
    prefix: values.prefix,
    first_name: values.firstName,
    middle_name: values.middleName,
    last_name: values.lastName,
    preferred_name: values.preferredName,
    email: values.email,
    email_note: values.emailNote,
    dob: values.dob ? dayjs(values.dob).format('YYYY-MM-DD') : values.dob,
    birth_sex: values.gender,
    mobile_phone: values.phone,
    mobile_note: values.mobileNote,
    address: {
      line1: values.address1,
      line2: values.address2,
      city: values.city,
      state: values.state,
      zip: values.zip,
      country: values.country || 'United States',
    },
    guarantor: guarantorPayload(values),
  } as PatientCreate;
}

/**
 * Process document for a received fax or email: it is read now, splits into
 * one tab per patient it names, and each tab is the reference's Process
 * referral screen for that patient — merge into an existing chart, or create
 * a new one. The record stays in its queue; this closes when every patient is done.
 */
export default function ReferralProcess({
  source,
  onClose,
  onFinish,
  onSuccess,
  onError,
}: {
  source: ProcessSource;
  onClose: () => void;
  /** Every patient is converted or rejected: close, toast `message`. */
  onFinish: (message: string) => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const readKey = ['referral-process', source.uuid];
  const read = useQuery({ queryKey: readKey, queryFn: source.read, retry: false, gcTime: 0, staleTime: Infinity });
  const [active, setActive] = useState('');
  // After the first scan the tabs switch without the scrim.
  const [scanned, setScanned] = useState(false);

  const entries: readonly ProcessEntry[] = read.data ?? [];
  const entry = entries.find((e) => e.uuid === active) ?? entries.find((e) => !isDecided(e)) ?? entries[0] ?? null;
  const { fields, documents } = faxExtract(entry);

  useEffect(() => {
    if (!read.error) return;
    onError(describeApiError(read.error, 'Could not read this document.'));
    onClose();
  }, [read.error, onError, onClose]);

  const extract: OcrExtract | undefined = read.data && entry ? { fields, documents, match: 'none' } : undefined;
  const name = faxPatientName(entry) || 'Unassigned referral';
  const referral: Referral = {
    id: entry?.uuid ?? source.uuid,
    channel: 'fax',
    unread: false,
    stat: false,
    status: '',
    patient: { name, dob: '', phone: '' },
    referredTo: '',
    source: '',
    reason: '',
  };

  /** A patient is done: keep the tab's new state, then the next one, or close when none is left. */
  const done = (updated: ProcessEntry, message: string) => {
    const patients = entries.map((e) => (e.uuid === updated.uuid ? { ...e, ...updated } : e));
    queryClient.setQueryData<readonly ProcessEntry[]>(readKey, patients);
    void queryClient.invalidateQueries({ queryKey: source.listKey });
    const next = patients.find((e) => !isDecided(e));
    if (!next) {
      onFinish(patients.length > 1 ? `${message} Every patient in this document is done.` : message);
      return;
    }
    onSuccess(message);
    setActive(next.uuid);
  };
  const failed = (fallback: string) => (e: unknown) => onError(describeApiError(e, fallback));

  return (
    <ReferralProcessView
      key={scanned && entry ? entry.uuid : 'first'}
      referral={referral}
      extract={extract}
      reading={read.isPending}
      scanned={scanned}
      doneNote={
        entry?.patient
          ? `Already converted — filed to ${entry.patient_name || 'the patient'}'s chart${entry.patient_mrn ? ` (MRN ${entry.patient_mrn})` : ''}.`
          : entry?.rejected_at
            ? 'Already rejected — nothing left to convert.'
            : undefined
      }
      tabs={
        entries.length > 1 && entry ? (
          <PillTabs
            value={entry.uuid}
            ariaLabel="Patients in this document"
            onChange={setActive}
            options={entries.map((e, i) => ({
              value: e.uuid,
              label: `${i + 1}. ${faxPatientName(e) || 'Unnamed'}${isDecided(e) ? ' ✓' : ''}`,
            }))}
          />
        ) : undefined
      }
      docPanel={source.document(entry)}
      onMerge={(chart, values, useReferralInsurance) => {
        const policy = useReferralInsurance ? policyPayload(values) : undefined;
        return entry
          ? patientsPartialUpdate(chart.uuid, mergePayload(values, chart))
              // A new Primary: the server moves the chart's current primary down a rank.
              .then(() => (policy ? patientsInsurancesCreate(chart.uuid, policy) : undefined))
              .then(() => {
                void queryClient.invalidateQueries({ queryKey: getPatientsListQueryKey() });
                return source.link(entry.uuid, chart.uuid);
              })
              .then((updated) =>
                done(
                  updated,
                  `${values.firstName} ${values.lastName} merged into MRN ${chart.mrn}; the chart is updated from the referral${policy ? `, and its insurance is added as the ${(values.coverageOrder || 'Primary').toLowerCase()} policy` : ''}.`,
                ),
              )
              .catch(failed('Could not merge into that chart.'))
          : Promise.resolve();
      }}
      findByEmail={findByEmail}
      findDuplicate={findDuplicate}
      onCreatePatient={(values) => {
        if (!entry) return Promise.resolve();
        return patientsCreate(toPatient(values))
          .then(({ data: created }) => {
            if (!created) throw new Error('The patient was not created.');
            void queryClient.invalidateQueries({ queryKey: getPatientsListQueryKey() });
            return source
              .link(entry.uuid, created.uuid)
              .then((updated) => done(updated, `New patient ${values.firstName} ${values.lastName} created (MRN ${created.mrn}).`));
          })
          .catch(failed('Could not create the patient.'));
      }}
      onClose={onClose}
      onStatus={() => setScanned(true)}
      onFinish={onFinish}
      onWarn={onError}
    />
  );
}
