import { keepPreviousData } from '@tanstack/react-query';
import {
  getPatientsImagingOrdersListQueryKey,
  usePatientsImagingOrdersCreate,
  usePatientsImagingOrdersDestroy,
  usePatientsImagingOrdersList,
  usePatientsImagingOrdersPartialUpdate,
} from '../../../sdk/patients';
import type { PatientImagingOrder } from '../../../sdk/schemas';
import { toDocumentRow, type DocumentRow } from '../../../components/common';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { PageParams } from './use-chart-page';

type ReadOnlyKeys = 'uuid' | 'created_by_name' | 'created_at' | 'updated_at' | 'indication_codes' | 'provider_name' | 'result_document';
export type ImagingOrderBody = Partial<Omit<PatientImagingOrder, ReadOnlyKeys>>;

export interface ImagingOrder {
  uuid: string;
  modality: string;
  bodyPart: string;
  priority: string;
  facility: string;
  indications: { uuid: string; code: string; description: string }[];
  providerUuid: string;
  orderedBy: string;
  orderedOn: string;
  status: string;
  notes: string;
  /** The uploaded result, a chart document; null until one is uploaded. */
  result: DocumentRow | null;
}

export const toImagingOrder = (api: PatientImagingOrder): ImagingOrder => ({
  uuid: api.uuid,
  modality: api.modality,
  bodyPart: api.body_part,
  priority: api.priority ?? 'Routine',
  facility: api.facility ?? '',
  indications: api.indication_codes.map((icd) => ({ uuid: icd.uuid, code: icd.code, description: icd.description })),
  providerUuid: api.provider ?? '',
  // The picked ordering provider only — not whoever saved it, when None was picked (KAN-1943).
  orderedBy: api.provider_name,
  orderedOn: api.created_at,
  status: api.status ?? 'Ordered',
  notes: api.notes ?? '',
  result: api.result_document ? toDocumentRow(api.result_document) : null,
});

/** One page of the chart's imaging orders, newest first; plus the writes. */
export function usePatientImagingOrders(patientUuid: string, page: PageParams) {
  const query = usePatientsImagingOrdersList(patientUuid, page, {
    query: { enabled: !!patientUuid, placeholderData: keepPreviousData },
  });
  const listKey = getPatientsImagingOrdersListQueryKey(patientUuid);
  const create = useInvalidatingMutation(usePatientsImagingOrdersCreate, listKey);
  const update = useInvalidatingMutation(usePatientsImagingOrdersPartialUpdate, listKey);
  const remove = useInvalidatingMutation(usePatientsImagingOrdersDestroy, listKey);
  return {
    rows: (query.data?.data.results ?? []).map(toImagingOrder),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (data: ImagingOrderBody) => create.mutateAsync({ uuid: patientUuid, data: data as PatientImagingOrder }),
    update: (imagingOrderUuid: string, data: ImagingOrderBody) =>
      update.mutateAsync({ uuid: patientUuid, imagingOrderUuid, data }),
    remove: (imagingOrderUuid: string) => remove.mutateAsync({ uuid: patientUuid, imagingOrderUuid }),
    isSaving: create.isPending || update.isPending || remove.isPending,
  };
}
