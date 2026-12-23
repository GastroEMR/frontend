import {
  getPatientsMedicationsActiveListQueryKey,
  usePatientsMedicationEntriesCreate,
  usePatientsMedicationEntriesDestroy,
  usePatientsMedicationEntriesPartialUpdate,
} from '../../../sdk/patients';
import type { PatientChartMedication } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';

export type ChartMedicationBody = Pick<PatientChartMedication, 'name' | 'dose' | 'route' | 'frequency' | 'note'>;

/**
 * The Medication tab's own writes (`chart.edit_medications`). The rows read back through the Active
 * list with the visit-written ones, so that list is what a write refreshes.
 */
export function useChartMedications(patientUuid: string) {
  const listKey = getPatientsMedicationsActiveListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsMedicationEntriesCreate, listKey);
  const update = useInvalidatingMutation(usePatientsMedicationEntriesPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsMedicationEntriesDestroy, listKey);
  return {
    create: (data: ChartMedicationBody) => create.mutateAsync({ uuid: patientUuid, data }),
    update: (medicationUuid: string, data: Partial<ChartMedicationBody>) =>
      update.mutateAsync({ uuid: patientUuid, medicationUuid, data }),
    remove: (medicationUuid: string) => remove.mutateAsync({ uuid: patientUuid, medicationUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}
