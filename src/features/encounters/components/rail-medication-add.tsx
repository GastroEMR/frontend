import { describeApiError } from '../../../lib/api-error';
import { schedulingTriageCreate, useSchedulingAppointmentsTriageRetrieve } from '../../../sdk/scheduling-triage';
import TriageMedicationDialog from '../../schedule/components/triage/triage-medication-dialog';
import type { TriageMedication } from '../../schedule/constants/triage';
import { saveTriageMedications, toTriageMedications, useRefreshMedications } from '../hooks/use-rail-medications';

/**
 * Current Medications' Add and Edit: the triage's own medication window. Given a `triage` it edits
 * that one (an earlier visit's, say); without, it works on this visit's triage — a visit with none
 * yet gets one made on the first save.
 */
export default function RailMedicationAdd({ appointmentUuid, triage, onClose, onSaved, onError }: {
  appointmentUuid: string;
  triage?: { uuid: string; medications: TriageMedication[] };
  onClose: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  const refresh = useRefreshMedications(appointmentUuid);
  const own = useSchedulingAppointmentsTriageRetrieve(appointmentUuid, { query: { enabled: !triage } });
  // A visit with no triage answers 404: the list starts empty and the first save creates it.
  if (!triage && own.isPending) return null;
  const saved = triage ?? (own.data?.data ? { uuid: own.data.data.uuid, medications: toTriageMedications(own.data.data.medications) } : undefined);

  const save = (medications: TriageMedication[]) => {
    (saved ? saveTriageMedications(saved.uuid, medications) : schedulingTriageCreate({ appointment: appointmentUuid, medications }))
      .then(() => {
        refresh();
        onSaved('Current medications saved.');
      })
      .catch((error) => {
        onError(describeApiError(error, 'Could not save the current medications.'));
        onClose();
      });
  };

  return <TriageMedicationDialog medications={saved?.medications ?? []} onClose={onClose} onSave={save} />;
}
