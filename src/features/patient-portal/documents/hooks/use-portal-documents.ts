import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { toDocumentRow, type DocumentUploadValues } from '../../../../components/common';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import {
  getPatientPortalDocumentsContentRetrieveUrl,
  getPatientPortalDocumentsListQueryKey,
  usePatientPortalDocumentsCreate,
  usePatientPortalDocumentsList,
} from '../../../../sdk/patient-portal-documents';
import { useActivePatientUuid } from '../../hooks/use-portal-charts';

/** The bytes of one document — `inline` to preview, `attachment` to save. */
export const contentUrl = (uuid: string, disposition?: 'inline' | 'attachment') =>
  getPatientPortalDocumentsContentRetrieveUrl(uuid, { disposition });

/**
 * The Documents screen's data: the record's filed documents, paged, and the
 * one write a patient may make. The only file in the section that touches
 * the SDK (pattern: `profile/hooks/use-patient-profile.ts`).
 *
 * No identifier in any call — the record comes from the session, or from the
 * `X-Patient-Uuid` header `client.ts` attaches for a guarantor.
 */
export function usePortalDocuments(search = '') {
  const activeUuid = useActivePatientUuid();
  const [rowsPerPage, setRowsPerPage] = useState(10);
  // The page is anchored to the record, the search and the page size: when any
  // changes it snaps back to the first without a setState-in-effect, so a
  // guarantor on page 3 of their own documents does not land on an empty page
  // of the child's.
  const signature = `${activeUuid ?? ''}|${search}|${rowsPerPage}`;
  const [anchor, setAnchor] = useState({ signature, index: 0 });
  const page = anchor.signature === signature ? anchor.index : 0;

  const query = usePatientPortalDocumentsList(
    // The API paginates from 1; `Paginator` counts from 0. No `ordering`: the
    // server's default is already newest first.
    { page: page + 1, page_size: rowsPerPage, search },
    { query: { placeholderData: keepPreviousData } },
  );
  const createMutation = useInvalidatingMutation(
    usePatientPortalDocumentsCreate,
    getPatientPortalDocumentsListQueryKey(),
  );

  return {
    documents: (query.data?.data.results ?? []).map(toDocumentRow),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    page,
    rowsPerPage,
    goToPage: (index: number) => setAnchor({ signature, index }),
    setRowsPerPage,
    upload: (values: DocumentUploadValues) =>
      createMutation.mutateAsync({
        data: {
          name: values.name.trim(),
          document_type: values.documentType,
          // The schema has already refused a null file. Orval types every
          // multipart field as a string; the generated function puts the value
          // straight into `FormData`, where a `File` is what it must be.
          file: values.file!.file as unknown as string,
        },
      }),
    isSaving: createMutation.isPending,
  };
}
