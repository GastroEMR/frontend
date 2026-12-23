import {
  getPatientsDocumentsDownloadCreateUrl,
  getPatientsDocumentsListQueryKey,
  usePatientsDocumentsCreate,
  usePatientsDocumentsDestroy,
  usePatientsDocumentsList,
  usePatientsDocumentsPartialUpdate,
} from '../../../sdk/patients';
import { apiFetchBlob } from '../../../api/client';
import { toDocumentRow } from '../../../components/common';
import { downloadBlob } from '../../../lib/download';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type { DocumentSortKey, DocumentSortState } from '../types';
import type { PageParams } from './use-chart-page';

export interface DocumentUpload {
  name: string;
  documentType: string;
  file: File;
}

export interface DocumentFilters {
  search?: string;
  documentType?: string;
  sort?: DocumentSortState | null;
}

/** Column → the API's `ordering` field. `uploadedBy` is not server-sortable. */
const ORDERING: Record<DocumentSortKey, string> = { name: 'name', type: 'document_type', date: 'created_at' };

export const orderingParam = (sort: DocumentSortState | null | undefined) =>
  sort ? `${sort.direction === 'desc' ? '-' : ''}${ORDERING[sort.key]}` : '';

/**
 * The list's query params. Nothing is sent unless the user set it: the API's
 * default is already newest first, so a default `ordering` here would only
 * fight it.
 */
export function documentListParams({ search, documentType, sort }: DocumentFilters, page: PageParams) {
  const query = search?.trim();
  const ordering = orderingParam(sort);
  return {
    ...page,
    ...(query ? { search: query } : {}),
    ...(documentType ? { document_type: documentType } : {}),
    ...(ordering ? { ordering } : {}),
  };
}

/**
 * The selected documents as one zip, handed to the browser as a file. The
 * bytes come through `apiFetchBlob`: the SDK's mutator reads every body as
 * text, which would corrupt an archive.
 */
export const downloadDocumentsZip = (patient: { uuid: string; mrn: string }, documentUuids: string[]) =>
  apiFetchBlob(getPatientsDocumentsDownloadCreateUrl(patient.uuid), {
    method: 'POST',
    body: { documents: documentUuids },
  }).then((blob) => downloadBlob(`documents-${patient.mrn}.zip`, blob));

/**
 * Files one document on the chart and resolves with the saved row; the
 * Documents tab refetches. For screens that upload without listing (an order's
 * Upload Result).
 */
export function useUploadPatientDocument(patientUuid: string) {
  const mutation = useInvalidatingMutation(usePatientsDocumentsCreate, getPatientsDocumentsListQueryKey(patientUuid));
  return {
    upload: ({ name, documentType, file }: DocumentUpload) =>
      mutation.mutateAsync({
        uuid: patientUuid,
        data: {
          name,
          document_type: documentType,
          // Orval types every multipart field as a string; the generated
          // function puts the value straight into `FormData`, where a `File` is
          // what it must be. Same cast as the master-data CSV import.
          file: file as unknown as string,
        },
      }).then((response) => response.data),
    isPending: mutation.isPending,
  };
}

/**
 * A patient's filed documents, and the three writes.
 *
 * There is no read of the file here: the bytes come from the content endpoint
 * through `apiFetchBlob`, because the object's own URL is never sent to the
 * client (see `backend/docs/image-uploads.md`).
 */
export function usePatientDocuments(patientUuid: string, filters: DocumentFilters, page: PageParams) {
  const query = usePatientsDocumentsList(
    patientUuid,
    documentListParams(filters, page),
    { query: { enabled: !!patientUuid } },
  );
  const listKey = getPatientsDocumentsListQueryKey(patientUuid);
  const uploader = useUploadPatientDocument(patientUuid);
  const updateMutation = useInvalidatingMutation(usePatientsDocumentsPartialUpdate, listKey);
  const removeMutation = useInvalidatingMutation(usePatientsDocumentsDestroy, listKey);

  return {
    documents: (query.data?.data.results ?? []).map(toDocumentRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    upload: uploader.upload,
    // An edit changes the name and type; the file itself is never replaced.
    update: (documentUuid: string, { name, documentType }: Pick<DocumentUpload, 'name' | 'documentType'>) =>
      updateMutation.mutateAsync({
        uuid: patientUuid,
        documentUuid,
        data: { name, document_type: documentType },
      }),
    remove: (documentUuid: string) =>
      removeMutation.mutateAsync({ uuid: patientUuid, documentUuid }),
    isSaving: uploader.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}
