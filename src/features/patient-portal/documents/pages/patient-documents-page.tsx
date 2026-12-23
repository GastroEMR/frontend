import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import {
  CustomButton,
  CustomSearchFilter,
  DataTable,
  DocumentPreviewDialog,
  documentSignedUrlQuery,
  DocumentUploadDialog,
  MaterialSymbol,
  Paginator,
  documentLinkSx,
  type DataTableColumn,
  type DocumentRow,
  type DocumentUploadValues,
} from '../../../../components/common';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import { contentUrl, usePortalDocuments } from '../hooks/use-portal-documents';

type Pending = { kind: 'upload' } | { kind: 'preview'; row: DocumentRow };

/**
 * Documents — what the practice has filed to the record, and what the patient
 * has added to it.
 *
 * Search and paging run on the server. Newest first, no sort: the API's
 * default order already puts the latest letter on top. No delete either — the
 * practice's rows are not the patient's to remove.
 */
export default function PatientDocumentsPage() {
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search, 250);
  const [pending, setPending] = useState<Pending | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const { documents, count, isLoading, isError, page, rowsPerPage, goToPage, setRowsPerPage, upload, isSaving } =
    usePortalDocuments(query);

  const download = (row: DocumentRow) => {
    setDownloading(row.uuid);
    // A signed bucket URL, then the browser's own download — see the chart's.
    queryClient.fetchQuery(documentSignedUrlQuery(contentUrl(row.uuid)))
      .then(({ url }) => window.location.assign(url))
      .catch((error) => showError(describeApiError(error, 'Could not download the document.')))
      .finally(() => setDownloading(null));
  };

  const save = (values: DocumentUploadValues) =>
    upload(values)
      .then(() => {
        showSuccess('Document uploaded successfully.');
        setPending(null);
      })
      .catch((error) => {
        showError(describeApiError(error, 'Could not upload the document.'));
        throw error; // so the dialog can put field errors on their fields
      });

  // Nothing is clipped: an auto layout sizes the short columns to their text (one line each), and the
  // name wraps in what is left. Past the table's `minWidth` it scrolls sideways instead.
  const columns: DataTableColumn<DocumentRow>[] = [
    {
      id: 'name',
      label: 'Name',
      render: (row) => (
        <Button
          variant="text"
          disableRipple
          sx={{ ...(documentLinkSx as object), whiteSpace: 'normal', overflowWrap: 'anywhere' }}
          onClick={() => setPending({ kind: 'preview', row })}
        >
          {row.name}
        </Button>
      ),
    },
    { id: 'type', label: 'Document Type', render: (row) => row.type },
    // Whoever filed it — the practice's clinician, or the patient themselves.
    { id: 'uploadedBy', label: 'Uploaded By', render: (row) => row.uploadedBy },
    { id: 'date', label: 'Uploaded Date', render: (row) => row.date },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Typography
          component="h1"
          sx={{ fontSize: { xs: 20, md: 23 }, fontWeight: 700, letterSpacing: '-0.015em', color: palette.text.primary }}
        >
          Documents
        </Typography>
        {/* Stacked on a phone: the search stays full width (its own `width`), the button goes right. */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-end', sm: 'stretch' }, gap: 1.5 }}>
          <CustomSearchFilter
            textData={{ placeholder: 'Search by name, type or uploader' }}
            onSearch={setSearch}
            hasStartSearchIcon
            width={{ xs: '100%', sm: '18rem' }}
          />
          <CustomButton icon={<MaterialSymbol name="add" size={16} />} onClick={() => setPending({ kind: 'upload' })}>
            Upload Document
          </CustomButton>
        </Box>
      </Box>

      {isError ? (
        <Typography sx={{ fontSize: 14, color: palette.negative.main }}>
          We couldn't load your documents. Please try again.
        </Typography>
      ) : (
        <DataTable<DocumentRow>
          columns={columns}
          rows={documents}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          minWidth={560}
          footer={
            <Paginator
              page={page}
              totalPages={Math.ceil(count / rowsPerPage)}
              totalRecord={count}
              defaultSize={rowsPerPage}
              onPageChange={(_, next) => goToPage(next)}
              onRecordsPerPageChange={setRowsPerPage}
            />
          }
          searched={!!query}
        />
      )}

      {pending?.kind === 'upload' && (
        <DocumentUploadDialog saving={isSaving} onCancel={() => setPending(null)} onSave={save} />
      )}

      {pending?.kind === 'preview' && (
        <DocumentPreviewDialog
          contentUrl={contentUrl(pending.row.uuid)}
          row={pending.row}
          onClose={() => setPending(null)}
          onDownload={() => download(pending.row)}
          downloading={downloading === pending.row.uuid}
        />
      )}

      {snackbar}
    </Box>
  );
}
