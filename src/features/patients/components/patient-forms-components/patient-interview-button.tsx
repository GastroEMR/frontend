import { useState } from 'react';
import { Tooltip } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate } from '../../../../lib/formatters';
import type { InterviewSubject } from '../../../../lib/patient-interview';
import { usePatientInterview } from '../../hooks/use-patient-interview';
import PatientInterviewFormDrawer from './patient-interview-form-drawer';

interface InterviewPatient {
  uuid: string;
  name: string;
  mrn: string;
  /** ISO, or null when unknown. */
  date_of_birth: string | null;
}

const subjectFrom = (patient: InterviewPatient): InterviewSubject => {
  const [firstName = '', ...rest] = patient.name.split(' ');
  const age = patient.date_of_birth ? dayjs().diff(patient.date_of_birth, 'year') : null;
  return {
    firstName,
    lastName: rest.join(' '),
    mrn: patient.mrn,
    dob: patient.date_of_birth ? `${formatDate(patient.date_of_birth)} (${age} yrs)` : '—',
    age: age === null ? '' : String(age),
    born: patient.date_of_birth ?? '',
  };
};

/**
 * The Appointment Details drawer's way to the Patient Interview Form: the same drawer as the
 * chart's Forms tab — read-only once submitted or reviewed, fillable while it
 * is still with the patient.
 */
export default function PatientInterviewButton({ patient, onSuccess, onError }: {
  patient: InterviewPatient;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { interview, isLoading, isError, isSaving, enterFromPaper, saveDraft } = usePatientInterview(patient.uuid);
  const why = isError
    ? 'The interview form could not be opened.'
    : !interview && !isLoading ? 'No interview form has been sent to this patient yet.' : '';

  // As the Forms tab does it.
  const run = (work: () => Promise<unknown>, done: string, failed: string) =>
    work()
      .then(() => { setOpen(false); onSuccess(done); })
      .catch((error) => onError(describeApiError(error, failed)));

  return (
    <>
      <Tooltip title={why}>
        <span>
          <CustomButton
            variant="outline"
            size="sm"
            icon={<MaterialSymbol name="assignment" size={16} />}
            disabled={!interview}
            loading={isLoading && Boolean(patient.uuid)}
            onClick={() => setOpen(true)}
          >
            Patient Interview
          </CustomButton>
        </span>
      </Tooltip>
      {open && interview && (
        <PatientInterviewFormDrawer
          interview={interview}
          patientUuid={patient.uuid}
          subject={subjectFrom(patient)}
          isSaving={isSaving}
          onClose={() => setOpen(false)}
          onSave={(answers, signature, signedName) =>
            run(() => enterFromPaper(answers, signature, signedName), 'Interview form saved and reviewed.', 'Could not save the form.')
          }
          onSaveDraft={(answers, signature, signedName) =>
            run(() => saveDraft(answers, signature, signedName), 'Draft saved.', 'Could not save the draft.')
          }
        />
      )}
    </>
  );
}
