import { usePatientsRetrieve } from '../../../sdk/patients';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import { visitFacts } from '../data/visit-facts';
import { useVisitNote } from './use-visit-note';

/**
 * Everything `VisitNoteDocument` draws a visit's note from: the booking, the
 * note with its template, and the header facts. The patient is a lookup — a
 * refused or slow read only leaves the header rows on the booking's values.
 */
export function useVisitNoteDocument(appointmentUuid: string) {
  const appointmentQuery = useSchedulingAppointmentsRetrieve(appointmentUuid, { query: { enabled: Boolean(appointmentUuid) } });
  const appointment = appointmentQuery.data?.data ?? null;
  const patientQuery = usePatientsRetrieve(appointment?.patient.uuid ?? '', { query: { enabled: Boolean(appointment) } });
  const note = useVisitNote(appointmentUuid, appointment?.care_type);
  return {
    appointment,
    note,
    facts: appointment ? visitFacts(appointment, patientQuery.data?.data ?? null) : {},
    isLoading: appointmentQuery.isPending || note.isLoading,
    error: appointmentQuery.error,
  };
}
