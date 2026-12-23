import { useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../../lib/dayjs';
import {
  getPatientPortalFormsInterviewRetrieveQueryKey,
  usePatientPortalFormsInterviewPartialUpdate,
  usePatientPortalFormsInterviewRetrieve,
  usePatientPortalFormsInterviewSubmitCreate,
} from '../../../../sdk/patient-portal';
import { getPatientPortalProfileRetrieveQueryKey } from '../../../../sdk/patient-portal-profile';
import type { PatientMe, PortalInterview } from '../../../../sdk/schemas';
import type { InterviewAnswers, InterviewSubject } from '../../../../lib/patient-interview';
import { parseAnswers } from '../../../../lib/patient-interview';
import { typedSignatureImage, type SignatureDraft } from '../../../../lib/patient-interview/signature-draft';
import { toIsoDate } from '../../../../lib/formatters';


/**
 * The patient's Patient Interview Form.
 *
 * `interview` is `null` — not an error — when the practice has not sent one:
 * the API answers 404 for "nothing to fill", and the Forms page shows an
 * empty state for it rather than a failure.
 *
 * The mutations do not invalidate on their own; the callers do, after the
 * save they care about, so an autosave every few seconds does not refetch
 * the form it just wrote.
 */
export function usePortalInterview() {
  const query = usePatientPortalFormsInterviewRetrieve({ query: { retry: false } });
  const missing = query.isError && (query.error as { status?: number } | null)?.status === 404;
  return {
    interview: (query.data?.status === 200 ? query.data.data : null) as PortalInterview | null,
    isLoading: query.isLoading,
    isError: query.isError && !missing,
  };
}

export function usePortalInterviewMutations() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: getPatientPortalFormsInterviewRetrieveQueryKey() });
  const save = usePatientPortalFormsInterviewPartialUpdate();
  const submit = usePatientPortalFormsInterviewSubmitCreate();
  return {
    // Through the schema on the way out: RHF holds `undefined` for an input
    // never touched, and the API wants `''`.
    save: (answers: InterviewAnswers) => save.mutateAsync({ data: { answers: parseAnswers(answers) } }),
    // The signature is typed; the API keeps signatures as pictures.
    submit: async (answers: InterviewAnswers, signing: SignatureDraft) => {
      const response = await submit.mutateAsync({
        data: {
          answers: parseAnswers(answers),
          signed_name: signing.signedName.trim(),
          signature: signing.useSaved ? '' : typedSignatureImage(signing.signature.trim()),
          use_saved_signature: signing.useSaved,
          save_signature: signing.saveForFuture,
        },
      });
      // The profile too: "save for future use" changes `has_saved_signature`.
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: getPatientPortalProfileRetrieveQueryKey() })]);
      return response;
    },
    isSaving: save.isPending,
    isSubmitting: submit.isPending,
  };
}

/** The header block of the form, from the portal profile. */
export function subjectFrom(profile: PatientMe | undefined): InterviewSubject {
  const [firstName = '', ...rest] = (profile?.name ?? '').split(' ');
  const dob = profile?.dob ? dayjs(profile.dob) : null;
  return {
    firstName,
    lastName: rest.join(' '),
    mrn: profile?.mrn ?? '',
    dob: dob?.isValid() ? dob.format('MM-DD-YYYY') : '',
    age: dob?.isValid() ? `${dayjs().diff(dob, 'year')}` : '',
    born: dob?.isValid() ? toIsoDate(dob) : '',
  };
}

export const answersOf = (interview: PortalInterview | null) => parseAnswers(interview?.answers);

export const INTERVIEW_STATUS_LABEL: Record<PortalInterview['status'], string> = {
  SENT: 'Not started',
  IN_PROGRESS: 'In progress',
  SUBMITTED: 'Submitted',
  REVIEWED: 'Reviewed by the practice',
};
