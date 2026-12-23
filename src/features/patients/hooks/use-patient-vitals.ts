import dayjs from '../../../lib/dayjs';
import {
  getPatientsVitalsListQueryKey,
  usePatientsVitalsCreate,
  usePatientsVitalsDestroy,
  usePatientsVitalsList,
  usePatientsVitalsPartialUpdate,
} from '../../../sdk/patients';
import type { PatientVital } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { formatDate, formatTime } from '../../../lib/formatters';
import { BLANK } from '../constants/patient-chart-constants';
import type { VitalRow } from '../types';
import type { PageParams } from './use-chart-page';

/** "68.0" → "68", "175.5" → "175.5", blank → —; with a unit when given. */
export function measure(value: string | number | null | undefined, unit = ''): string {
  if (value === null || value === undefined || value === '') return BLANK;
  const number = Number(value);
  if (Number.isNaN(number)) return String(value);
  return unit ? `${number} ${unit}` : String(number);
}

/** API row → what the table shows, plus the wire values the edit form needs. */
export function toVitalRow(api: PatientVital): VitalRow {
  return {
    uuid: api.uuid,
    recordedOn: api.recorded_on,
    recordedTime: api.recorded_time?.slice(0, 5) ?? '',
    date: formatDate(api.recorded_on),
    time: api.recorded_time ? formatTime(api.recorded_time) : BLANK,
    height: measure(api.height_in, 'in'),
    weight: measure(api.weight_lb, 'lb'),
    bmi: measure(api.bmi),
    bloodPressure: api.blood_pressure || BLANK,
    pulse: measure(api.pulse),
    temperature: measure(api.temperature),
    respiratoryRate: measure(api.respiratory_rate),
    pain: measure(api.pain_score),
    notes: {
      height: api.height_note ?? '',
      weight: api.weight_note ?? '',
      bmi: api.bmi_note ?? '',
      bloodPressure: api.blood_pressure_note ?? '',
      pulse: api.pulse_note ?? '',
      temperature: api.temperature_note ?? '',
      respiratoryRate: api.respiratory_rate_note ?? '',
      pain: api.pain_score_note ?? '',
    },
    createdBy: api.created_by_name || BLANK,
  };
}

export const hasAnyNote = (row: VitalRow): boolean => Object.values(row.notes).some((note) => note.trim());

/** The wire shape of a vitals write. */
export type VitalBody = Omit<PatientVital, 'uuid' | 'created_by_name' | 'created_at' | 'updated_at'>;

/** One page of a patient's vitals, newest first, optionally on one day; plus the writes. */
export function usePatientVitals(patientUuid: string, date: string | undefined, page: PageParams) {
  const query = usePatientsVitalsList(
    patientUuid,
    { ...page, ...(date ? { date: dayjs(date).format('YYYY-MM-DD') } : {}) },
    { query: { enabled: !!patientUuid } },
  );
  const listKey = getPatientsVitalsListQueryKey(patientUuid);
  const createMutation = useInvalidatingMutation(usePatientsVitalsCreate, listKey);
  const updateMutation = useInvalidatingMutation(usePatientsVitalsPartialUpdate, listKey);
  const removeMutation = useInvalidatingMutation(usePatientsVitalsDestroy, listKey);

  return {
    vitals: (query.data?.data.results ?? []).map(toVitalRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    create: (body: VitalBody) => createMutation.mutateAsync({ uuid: patientUuid, data: body }),
    update: (vitalUuid: string, body: Partial<VitalBody>) =>
      updateMutation.mutateAsync({ uuid: patientUuid, vitalUuid, data: body }),
    remove: (vitalUuid: string) => removeMutation.mutateAsync({ uuid: patientUuid, vitalUuid }),
    isSaving: createMutation.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}
