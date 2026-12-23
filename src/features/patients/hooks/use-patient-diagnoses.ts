import {
  getPatientsDiagnosesListQueryKey,
  usePatientsDiagnosesCreate,
  usePatientsDiagnosesDestroy,
  usePatientsDiagnosesList,
  usePatientsDiagnosesPartialUpdate,
} from '../../../sdk/patients';
import type { PatientDiagnosis } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { DiagnosisStatus } from '../constants/patient-chart-constants';
import type { DiagnosisRow } from '../types';
import type { PageParams } from './use-chart-page';

export type DiagnosisBody = Omit<PatientDiagnosis, 'uuid' | 'created_by_name' | 'created_at' | 'updated_at' | 'icd_code' | 'icd_description'>;

const toDiagnosisRow = (api: PatientDiagnosis): DiagnosisRow => ({
  uuid: api.uuid,
  icdUuid: api.icd,
  code: api.icd_code,
  description: api.icd_description,
  type: api.diagnosis_type,
  status: (api.status ?? 'Active') as DiagnosisStatus,
  onsetDate: api.onset_date,
  recordedDate: api.created_at,
  resolveDate: api.resolve_date ?? '',
  note: api.note ?? '',
});

/** One page of the chart's diagnoses, newest first, optionally one status; plus the writes. */
export function usePatientDiagnoses(patientUuid: string, status: string, page: PageParams) {
  const query = usePatientsDiagnosesList(patientUuid, { ...page, ...(status ? { status } : {}) }, { query: { enabled: !!patientUuid } });
  const listKey = getPatientsDiagnosesListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsDiagnosesCreate, listKey);
  const update = useInvalidatingMutation(usePatientsDiagnosesPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsDiagnosesDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toDiagnosisRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: DiagnosisBody) => create.mutateAsync({ uuid: patientUuid, data }),
    update: (diagnosisUuid: string, data: Partial<DiagnosisBody>) => update.mutateAsync({ uuid: patientUuid, diagnosisUuid, data }),
    remove: (diagnosisUuid: string) => remove.mutateAsync({ uuid: patientUuid, diagnosisUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}
