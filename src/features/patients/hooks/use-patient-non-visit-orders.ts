import { keepPreviousData } from '@tanstack/react-query';
import {
  getPatientsNonVisitOrdersListQueryKey,
  usePatientsNonVisitOrdersCreate,
  usePatientsNonVisitOrdersDestroy,
  usePatientsNonVisitOrdersList,
  usePatientsNonVisitOrdersPartialUpdate,
} from '../../../sdk/patients';
import type { PatientNonVisitOrder } from '../../../sdk/schemas';
import { toDocumentRow, type DocumentRow } from '../../../components/common';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { PageParams } from './use-chart-page';

type ReadOnlyKeys = 'uuid' | 'created_by_name' | 'created_at' | 'updated_at' | 'provider_name' | 'result_document';
export type NonVisitOrderBody = Partial<Omit<PatientNonVisitOrder, ReadOnlyKeys>>;

export interface NonVisitOrder {
  uuid: string;
  type: string;
  note: string;
  providerUuid: string;
  orderedBy: string;
  orderedOn: string;
  status: string;
  /** The uploaded result, a chart document; null until one is uploaded. */
  result: DocumentRow | null;
}

export const toNonVisitOrder = (api: PatientNonVisitOrder): NonVisitOrder => ({
  uuid: api.uuid,
  type: api.order_type,
  note: api.description,
  providerUuid: api.provider ?? '',
  // The picked ordering provider only — not whoever saved it, when None was picked (KAN-1943).
  orderedBy: api.provider_name,
  orderedOn: api.created_at,
  status: api.status ?? 'Ordered',
  result: api.result_document ? toDocumentRow(api.result_document) : null,
});

/** One page of the chart's non-visit orders, newest first; plus the writes. */
export function usePatientNonVisitOrders(patientUuid: string, page: PageParams) {
  const query = usePatientsNonVisitOrdersList(patientUuid, page, {
    query: { enabled: !!patientUuid, placeholderData: keepPreviousData },
  });
  const listKey = getPatientsNonVisitOrdersListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsNonVisitOrdersCreate, listKey);
  const update = useInvalidatingMutation(usePatientsNonVisitOrdersPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsNonVisitOrdersDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toNonVisitOrder),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: NonVisitOrderBody) => create.mutateAsync({ uuid: patientUuid, data: data as PatientNonVisitOrder }),
    update: (nonVisitOrderUuid: string, data: NonVisitOrderBody) =>
      update.mutateAsync({ uuid: patientUuid, nonVisitOrderUuid, data }),
    remove: (nonVisitOrderUuid: string) => remove.mutateAsync({ uuid: patientUuid, nonVisitOrderUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}
