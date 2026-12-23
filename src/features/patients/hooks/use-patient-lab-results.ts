import {
  getPatientsDocumentsListQueryKey,
  getPatientsLabOrdersListQueryKey,
  getPatientsLabResultsListQueryKey,
  usePatientsLabResultsCreate,
  usePatientsLabResultsList,
} from '../../../sdk/patients';
import type { PatientLabResult } from '../../../sdk/schemas';
import { toDocumentRow, type DocumentRow } from '../../../components/common';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';

export interface LabResultRow {
  uuid: string;
  /** '' for a result uploaded without a lab order. */
  labOrderUuid: string;
  document: DocumentRow;
  reviewer: string;
  recordedOn: string;
  /** `HH:mm`. */
  recordedTime: string;
  labName: string;
  note: string;
}

export interface LabResultUpload {
  labOrderUuid: string;
  reviewerUuid: string;
  recordedOn: string;
  recordedTime: string;
  labName: string;
  note: string;
  file: File;
}

export const toLabResult = (api: PatientLabResult): LabResultRow => ({
  uuid: api.uuid,
  labOrderUuid: api.lab_order ?? '',
  document: toDocumentRow(api.document),
  reviewer: api.reviewer_name,
  recordedOn: api.recorded_on,
  recordedTime: api.recorded_time.slice(0, 5),
  labName: api.lab_name ?? '',
  note: api.note ?? '',
});

/**
 * Lab results uploaded without an order (they list beside the orders), and the
 * upload itself — one multipart call that files the document too, so the lab
 * orders, these results and Documents all refetch.
 */
export function usePatientLabResults(patientUuid: string) {
  // ponytail: first 100 only — page them with the orders if a chart ever holds more.
  const query = usePatientsLabResultsList(patientUuid, { lab_order: 'none', page_size: 100 }, { query: { enabled: !!patientUuid } });
  const create = useInvalidatingMutation(usePatientsLabResultsCreate, [
    getPatientsLabResultsListQueryKey(patientUuid),
    getPatientsLabOrdersListQueryKey(patientUuid),
    getPatientsDocumentsListQueryKey(patientUuid),
  ]);
  return {
    standalone: (query.data?.data.results ?? []).map(toLabResult),
    isLoading: query.isLoading,
    upload: (values: LabResultUpload) =>
      create.mutateAsync({
        uuid: patientUuid,
        data: {
          lab_order: values.labOrderUuid || null,
          reviewer: values.reviewerUuid || null,
          recorded_on: values.recordedOn,
          recorded_time: values.recordedTime,
          lab_name: values.labName,
          note: values.note,
          // Orval types multipart fields as strings; FormData needs the File itself.
          file: values.file as unknown as string,
        },
      }).then((response) => toLabResult(response.data)),
    isSaving: create.isPending,
  };
}
