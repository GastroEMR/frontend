import { useQueryClient } from '@tanstack/react-query';
import {
  getPatientsInterviewDiffRetrieveQueryKey,
  getPatientsInterviewRetrieveQueryKey,
  getPatientsRetrieveQueryKey,
  usePatientsInterviewCreate,
  usePatientsInterviewDiffRetrieve,
  usePatientsInterviewPartialUpdate,
  usePatientsInterviewRetrieve,
  usePatientsInterviewReviewCreate,
} from '../../../sdk/patients';
import type { PatientInterview } from '../../../sdk/schemas';
import { parseAnswers, type InterviewAnswers, type InterviewSubject } from '../../../lib/patient-interview';
import type { ChartPatient } from '../types';
import type { PatientChipTone } from '../components/patient-add-components/patient-tone-chip';

/** One proposed change from `GET …/interview/diff/`. */
export interface InterviewChange {
  field: string;
  label: string;
  record: string | boolean | null;
  proposed: string | boolean;
}

/**
 * The chart's view of the Patient Interview Form, and every desk action on it.
 *
 * `interview` is `null` when none has been sent — the API's 404 — which the
 * Forms tab turns into a "Send" call to action rather than an error.
 *
 * Every write invalidates the form, its diff and the chart itself (a review
 * may have changed the record's demographics).
 */
export function usePatientInterview(patientUuid: string) {
  const queryClient = useQueryClient();
  const query = usePatientsInterviewRetrieve(patientUuid, { query: { retry: false } });
  const missing = query.isError && (query.error as { status?: number } | null)?.status === 404;
  const interview = (query.data?.status === 200 ? query.data.data : null) as PatientInterview | null;

  const refresh = () =>
    Promise.all(
      [
        getPatientsInterviewRetrieveQueryKey(patientUuid),
        getPatientsInterviewDiffRetrieveQueryKey(patientUuid),
        getPatientsRetrieveQueryKey(patientUuid),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );

  const send = usePatientsInterviewCreate();
  const review = usePatientsInterviewReviewCreate();
  const paper = usePatientsInterviewPartialUpdate();

  const after = <T,>(promise: Promise<T>) => promise.then((result) => refresh().then(() => result));

  return {
    interview,
    isLoading: query.isLoading,
    isError: query.isError && !missing,
    send: () => after(send.mutateAsync({ uuid: patientUuid })),
    review: (accept: Record<string, string | boolean>) =>
      after(review.mutateAsync({ uuid: patientUuid, data: { accept } })),
    /** `signature` (data URL) + `signedName`: the patient signed the pad at the desk (the API requires both). */
    enterFromPaper: (answers: InterviewAnswers, signature = '', signedName = '') =>
      after(paper.mutateAsync({
        uuid: patientUuid,
        data: { answers: parseAnswers(answers), ...(signature && { signature, signed_name: signedName }) },
      })),
    /** The patient filled it in kiosk mode and signed: lands `SUBMITTED`, for the desk to review. */
    submitFromKiosk: (answers: InterviewAnswers, signature: string, signedName: string) =>
      after(paper.mutateAsync({
        uuid: patientUuid,
        data: { answers: parseAnswers(answers), kiosk: true, signature, signed_name: signedName },
      })),
    /** Park the answers `IN_PROGRESS` — nothing reviewed or written through; a signature already drawn is kept (KAN-2109). */
    saveDraft: (answers: InterviewAnswers, signature = '', signedName = '') =>
      after(paper.mutateAsync({
        uuid: patientUuid,
        data: { answers: parseAnswers(answers), draft: true, ...(signature && { signature, signed_name: signedName }) },
      })),
    isSaving: send.isPending || review.isPending || paper.isPending,
  };
}

export function useInterviewDiff(patientUuid: string, enabled: boolean) {
  const query = usePatientsInterviewDiffRetrieve(patientUuid, { query: { enabled } });
  const body = query.data?.data as { changes?: InterviewChange[] } | undefined;
  return { changes: body?.changes ?? [], isLoading: query.isLoading };
}

/** The header block of the form, from the chart. */
export const subjectOf = (patient: ChartPatient): InterviewSubject => ({
  firstName: patient.firstName,
  lastName: patient.lastName,
  mrn: patient.mrn,
  dob: patient.dobLabel,
  age: patient.age === null ? '' : String(patient.age),
  born: patient.born,
});

/** The chip tone per status, shared by the Forms list and the drawer's band. */
export const INTERVIEW_TONE: Record<PatientInterview['status'], PatientChipTone> = {
  SENT: 'warning',
  IN_PROGRESS: 'informative',
  SUBMITTED: 'positive',
  REVIEWED: 'positive',
};
