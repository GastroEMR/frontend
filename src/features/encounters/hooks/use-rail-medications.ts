import { useQueryClient } from '@tanstack/react-query';
import {
  getSchedulingAppointmentsTriageRetrieveQueryKey, getSchedulingTriageListQueryKey, schedulingTriagePartialUpdate,
} from '../../../sdk/scheduling-triage';
import type { TriageMedication as ApiMedication } from '../../../sdk/schemas';
import type { TriageMedication } from '../../schedule/constants/triage';

/** A triage's medication rows as the triage window works with them. */
export const toTriageMedications = (rows: ApiMedication[] = []): TriageMedication[] =>
  rows.map((row) => ({ medication: row.medication ?? null, name: row.name ?? '', dose: row.dose ?? '', frequency: row.frequency ?? '' }));

/** Rewrites only a triage's medication list — its vitals, note and status are left as they are. */
export const saveTriageMedications = (triageUuid: string, medications: TriageMedication[]) =>
  schedulingTriagePartialUpdate(triageUuid, { medications });

/** Refreshes what shows medications after a write. */
export function useRefreshMedications(appointmentUuid: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: getSchedulingTriageListQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getSchedulingAppointmentsTriageRetrieveQueryKey(appointmentUuid) });
  };
}
