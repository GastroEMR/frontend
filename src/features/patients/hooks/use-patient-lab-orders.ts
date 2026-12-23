import { keepPreviousData } from '@tanstack/react-query';
import {
  getPatientsLabOrdersListQueryKey,
  usePatientsLabOrdersCreate,
  usePatientsLabOrdersDestroy,
  usePatientsLabOrdersList,
  usePatientsLabOrdersPartialUpdate,
} from '../../../sdk/patients';
import type { PatientLabOrder } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { LabOrder } from '../types';
import type { PageParams } from './use-chart-page';
import { toLabResult } from './use-patient-lab-results';

type ReadOnlyKeys = 'uuid' | 'created_by_name' | 'created_at' | 'updated_at' | 'tests' | 'results';
export type LabOrderBody = Omit<PatientLabOrder, ReadOnlyKeys> & {
  tests: { test_name: string; test_description: string; icd_codes: string[] }[];
};

export const toLabOrder = (api: PatientLabOrder): LabOrder => ({
  uuid: api.uuid,
  name: api.name,
  appointmentUuid: api.appointment ?? '',
  orderedBy: api.created_by_name,
  instructions: api.instructions,
  recordedDate: api.recorded_on,
  recordedTime: api.recorded_time.slice(0, 5),
  tests: api.tests.map((test) => ({
    uuid: test.uuid,
    name: test.test_name,
    description: test.test_description ?? '',
    icds: test.icds.map((icd) => ({ uuid: icd.uuid, code: icd.code, description: icd.description })),
    lab: test.lab ?? '',
    report: null,
  })),
  results: api.results.map(toLabResult),
});

/** One page of the chart's lab orders, newest first, optionally searched; plus the writes. */
export function usePatientLabOrders(patientUuid: string, search: string, page: PageParams) {
  const query = usePatientsLabOrdersList(
    patientUuid,
    { ...page, ...(search ? { search } : {}) },
    { query: { enabled: !!patientUuid, placeholderData: keepPreviousData } },
  );
  const listKey = getPatientsLabOrdersListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsLabOrdersCreate, listKey);
  const update = useInvalidatingMutation(usePatientsLabOrdersPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsLabOrdersDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toLabOrder),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: LabOrderBody) => create.mutateAsync({ uuid: patientUuid, data: data as PatientLabOrder }),
    update: (labOrderUuid: string, data: LabOrderBody) =>
      update.mutateAsync({ uuid: patientUuid, labOrderUuid, data: data as PatientLabOrder }),
    remove: (labOrderUuid: string) => remove.mutateAsync({ uuid: patientUuid, labOrderUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}

/** Received once a result is uploaded or every test has its report back. */
export const labOrderStatus = (order: LabOrder) => (order.results.length || order.tests.every((t) => t.report) ? 'Received' : 'Ordered');

/** The latest uploaded result's recorded date, else the latest report date across the tests; '' while none is back. */
export const labReceivedOn = (order: LabOrder) =>
  [...order.results.map((r) => r.recordedOn), ...order.tests.map((t) => t.report?.reportDate ?? '')].reduce((latest, d) => (d > latest ? d : latest), '');

/** `E11.9 — Type 2 diabetes …`, comma-joined. */
export const icdLabels = (test: LabOrder['tests'][number]) => test.icds.map((icd) => `${icd.code} — ${icd.description}`).join(', ');
