import {
  getPatientsAllergiesListQueryKey,
  usePatientsAllergiesCreate,
  usePatientsAllergiesDestroy,
  usePatientsAllergiesList,
  usePatientsAllergiesPartialUpdate,
} from '../../../sdk/patients';
import type { PatientAllergy } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { AllergyStatus } from '../constants/patient-chart-constants';
import type { AllergyRow } from '../types';
import type { PageParams } from './use-chart-page';

export type AllergyBody = Omit<PatientAllergy, 'uuid' | 'created_by_name' | 'created_at' | 'updated_at'>;

const toAllergyRow = (api: PatientAllergy): AllergyRow => ({
  uuid: api.uuid,
  allergen: api.allergen,
  type: api.allergy_type,
  severity: api.severity,
  reaction: api.reaction ?? '',
  status: (api.status ?? 'Active') as AllergyStatus,
  onsetDate: api.onset_date ?? '',
  recordedDate: api.created_at,
  note: api.note ?? '',
});

/** One page of the chart's allergies, newest first, optionally one status; plus the writes. */
export function usePatientAllergies(patientUuid: string, status: string, page: PageParams) {
  const query = usePatientsAllergiesList(patientUuid, { ...page, ...(status ? { status } : {}) }, { query: { enabled: !!patientUuid } });
  const listKey = getPatientsAllergiesListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsAllergiesCreate, listKey);
  const update = useInvalidatingMutation(usePatientsAllergiesPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsAllergiesDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toAllergyRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: AllergyBody) => create.mutateAsync({ uuid: patientUuid, data }),
    update: (allergyUuid: string, data: Partial<AllergyBody>) => update.mutateAsync({ uuid: patientUuid, allergyUuid, data }),
    remove: (allergyUuid: string) => remove.mutateAsync({ uuid: patientUuid, allergyUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}
