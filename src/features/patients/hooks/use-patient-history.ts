import {
  getPatientsHistoryMedicalListQueryKey,
  getPatientsHistorySocialListQueryKey,
  getPatientsHistorySurgicalListQueryKey,
  usePatientsHistoryMedicalCreate,
  usePatientsHistoryMedicalDestroy,
  usePatientsHistoryMedicalList,
  usePatientsHistoryMedicalPartialUpdate,
  usePatientsHistorySocialCreate,
  usePatientsHistorySocialDestroy,
  usePatientsHistorySocialList,
  usePatientsHistorySocialPartialUpdate,
  usePatientsHistorySurgicalCreate,
  usePatientsHistorySurgicalDestroy,
  usePatientsHistorySurgicalList,
  usePatientsHistorySurgicalPartialUpdate,
} from '../../../sdk/patients';
import type { PatientMedicalHistory, PatientSocialHistory, PatientSurgicalHistory } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { ConditionStatus } from '../constants/patient-chart-constants';
import type { MedicalHistoryRow, SocialHistoryRow, SurgicalHistoryRow } from '../types';
import type { PageParams } from './use-chart-page';

type ReadOnly = 'uuid' | 'created_by_name' | 'created_at' | 'updated_at';
export type MedicalHistoryBody = Omit<PatientMedicalHistory, ReadOnly>;
export type SurgicalHistoryBody = Omit<PatientSurgicalHistory, ReadOnly>;
export type SocialHistoryBody = Omit<PatientSocialHistory, ReadOnly | 'pack_years'>;

export const toMedicalRow = (api: PatientMedicalHistory): MedicalHistoryRow => ({
  uuid: api.uuid,
  condition: api.condition,
  status: (api.status ?? 'Active') as ConditionStatus,
  onsetDate: api.onset_date ?? '',
  resolvedDate: api.resolved_date ?? '',
  recordedDate: api.created_at,
  recordedBy: api.created_by_name,
  note: api.note ?? '',
});

export const toSurgicalRow = (api: PatientSurgicalHistory): SurgicalHistoryRow => ({
  uuid: api.uuid,
  procedure: api.procedure,
  date: api.procedure_date,
  surgeon: api.surgeon ?? '',
  facility: api.facility ?? '',
  recordedDate: api.created_at,
  recordedBy: api.created_by_name,
  note: api.note ?? '',
});

const plural = (n: number | string, one: string, many: string) => `${n} ${Number(n) === 1 ? one : many}`;

/** The answer's quantities in one line; '' when none was recorded. */
export const socialQuantity = (api: PatientSocialHistory): string => {
  const parts = [
    api.packs_per_day != null && `${plural(Number(api.packs_per_day), 'pack', 'packs')}/day`,
    api.years_smoked != null && plural(api.years_smoked, 'year', 'years'),
    api.drinks_per_week != null && `${plural(api.drinks_per_week, 'drink', 'drinks')}/week`,
  ].filter(Boolean).join(' · ');
  return api.pack_years != null ? `${parts} (${api.pack_years} pack-years)` : parts;
};

export const toSocialRow = (api: PatientSocialHistory): SocialHistoryRow => ({
  uuid: api.uuid,
  problemType: api.problem_type,
  response: api.response,
  detail: api.detail ?? '',
  packsPerDay: api.packs_per_day != null ? String(Number(api.packs_per_day)) : '',
  yearsSmoked: api.years_smoked?.toString() ?? '',
  drinksPerWeek: api.drinks_per_week?.toString() ?? '',
  quantity: socialQuantity(api),
  recordedDate: api.created_at,
  recordedBy: api.created_by_name,
});

const listOptions = (patientUuid: string) => ({ query: { enabled: !!patientUuid } });

/** One page of past medical history, newest first, plus the writes. */
export function usePatientMedicalHistory(patientUuid: string, page: PageParams & { status?: string }) {
  const query = usePatientsHistoryMedicalList(patientUuid, page, listOptions(patientUuid));
  const listKey = getPatientsHistoryMedicalListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsHistoryMedicalCreate, listKey);
  const update = useInvalidatingMutation(usePatientsHistoryMedicalPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsHistoryMedicalDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toMedicalRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: MedicalHistoryBody) => create.mutateAsync({ uuid: patientUuid, data }),
    update: (historyUuid: string, data: Partial<MedicalHistoryBody>) => update.mutateAsync({ uuid: patientUuid, historyUuid, data }),
    remove: (historyUuid: string) => remove.mutateAsync({ uuid: patientUuid, historyUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}

/** One page of surgical history, most recent procedure first, plus the writes. */
export function usePatientSurgicalHistory(patientUuid: string, page: PageParams) {
  const query = usePatientsHistorySurgicalList(patientUuid, page, listOptions(patientUuid));
  const listKey = getPatientsHistorySurgicalListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsHistorySurgicalCreate, listKey);
  const update = useInvalidatingMutation(usePatientsHistorySurgicalPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsHistorySurgicalDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toSurgicalRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: SurgicalHistoryBody) => create.mutateAsync({ uuid: patientUuid, data }),
    update: (historyUuid: string, data: Partial<SurgicalHistoryBody>) => update.mutateAsync({ uuid: patientUuid, historyUuid, data }),
    remove: (historyUuid: string) => remove.mutateAsync({ uuid: patientUuid, historyUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}

/** One page of social history answers (one per question), newest first, plus the writes. */
export function usePatientSocialHistory(patientUuid: string, page: PageParams) {
  const query = usePatientsHistorySocialList(patientUuid, page, listOptions(patientUuid));
  const listKey = getPatientsHistorySocialListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsHistorySocialCreate, listKey);
  const update = useInvalidatingMutation(usePatientsHistorySocialPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsHistorySocialDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toSocialRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: SocialHistoryBody) => create.mutateAsync({ uuid: patientUuid, data }),
    update: (historyUuid: string, data: Partial<SocialHistoryBody>) => update.mutateAsync({ uuid: patientUuid, historyUuid, data }),
    remove: (historyUuid: string) => remove.mutateAsync({ uuid: patientUuid, historyUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}
