import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomCheckbox,
  CustomSearchFilter,
  CustomSelect,
  DataTable,
  DocumentPreviewDialog,
  documentSignedUrlQuery,
  DocumentUploadDialog,
  Paginator,
  SortableHeader,
  DOCUMENT_TYPES,
  documentLinkSx,
  type DataTableColumn,
  type DocumentRow,
  type DocumentUploadValues,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import { toSelectItems } from '../../../../lib/select-options';
import { getPatientsDocumentsContentRetrieveUrl } from '../../../../sdk/patients';
import { useChartPage } from '../../hooks/use-chart-page';
import { downloadDocumentsZip, orderingParam, usePatientDocuments } from '../../hooks/use-patient-documents';
import { toggleSort } from '../../hooks/use-patients-table';
import type { ChartPatient, DocumentSortKey, DocumentSortState } from '../../types';
import { ModuleFrame } from './chart-primitives';
import { chartTableSx, documentToolbarSx, documentTypeFilterSx } from './patient-chart-styles';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';

const TYPE_FILTER_ITEMS = [{ value: '', label: 'All types' }, ...toSelectItems(DOCUMENT_TYPES)];

type Pending =
  | { kind: 'upload' }
  | { kind: 'edit'; row: DocumentRow }
  | { kind: 'preview'; row: DocumentRow }
  | { kind: 'delete'; row: DocumentRow };

/**
 * Documents: what has been filed against the chart.
 *
 * Search, type filter, sort and paging all run on the server, like the
 * sibling tabs. No default sort is sent: the API already lists newest first.
 */
export default function DocumentsModule({ patient }: { patient: ChartPatient }) {
  const gate = useItemGate();
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search, 250);
  const [documentType, setDocumentType] = useState('');
  const [sort, setSort] = useState<DocumentSortState | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { showSuccess, showError, snackbar } = useSnackbar();
  const queryClient = useQueryClient();
  // Any change to what narrows the list snaps the page back to the first.
  const paging = useChartPage(`${query}|${documentType}|${orderingParam(sort)}`);
  const { documents, count, isLoading, upload, update, remove, isSaving } = usePatientDocuments(
    patient.uuid,
    { search: query, documentType, sort },
    paging.params,
  );

  // A signed bucket URL, then the browser's own download: progress bar, no
  // copy in memory, nothing through the API. The name rides in the signature.
  const download = (row: DocumentRow) => {
    setDownloading(row.uuid);
    queryClient.fetchQuery(documentSignedUrlQuery(getPatientsDocumentsContentRetrieveUrl(patient.uuid, row.uuid)))
      .then(({ url }) => window.location.assign(url))
      .catch((error) => showError(describeApiError(error, 'Could not download the document.')))
      .finally(() => setDownloading(null));
  };

  // Selection survives paging, so the archive can span pages; 'zip' marks the
  // bulk download in the same slot the single one uses.
  const toggle = (uuids: string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      uuids.forEach((uuid) => (on ? next.add(uuid) : next.delete(uuid)));
      return next;
    });
  const pageUuids = documents.map((row) => row.uuid);
  const pageSelected = pageUuids.filter((uuid) => selected.has(uuid)).length;

  const downloadSelected = () => {
    if (selected.size === 0) {
      showError('Select at least one document to download.');
      return;
    }
    setDownloading('zip');
    downloadDocumentsZip(patient, [...selected])
      .catch((error) => showError(describeApiError(error, 'Could not download the documents.')))
      .finally(() => setDownloading(null));
  };

  const save = (values: DocumentUploadValues) =>
    upload({
      name: values.name.trim(),
      documentType: values.documentType,
      // The schema has already refused a null file.
      file: values.file!.file,
    })
      .then(() => {
        showSuccess('Document uploaded successfully.');
        setPending(null);
      })
      .catch((error) => {
        showError(describeApiError(error, 'Could not upload the document.'));
        throw error; // so the dialog can put field errors on their fields
      });

  const saveEdit = (row: DocumentRow) => (values: DocumentUploadValues) =>
    update(row.uuid, { name: values.name.trim(), documentType: values.documentType })
      .then(() => {
        showSuccess('Document updated successfully.');
        setPending(null);
      })
      .catch((error) => {
        showError(describeApiError(error, 'Could not update the document.'));
        throw error; // so the dialog can put field errors on their fields
      });

  const confirmDelete = () => {
    if (pending?.kind !== 'delete') return;
    const { row } = pending;
    remove(row.uuid)
      .then(() => {
        showSuccess('Document deleted successfully.');
        toggle([row.uuid], false);
        setPending(null);
      })
      .catch((error) => showError(describeApiError(error, 'Could not delete the document.')));
  };

  const sortable = (key: DocumentSortKey, label: string) => (
    <SortableHeader
      label={label}
      direction={sort?.key === key ? sort.direction : null}
      onToggle={() => setSort((current) => toggleSort(current, key))}
    />
  );

  const columns: DataTableColumn<DocumentRow>[] = [
    {
      id: 'select',
      width: 44,
      align: 'center',
      label: (
        <CustomCheckbox
          showText={false}
          aria-label="Select all documents on this page"
          checked={pageUuids.length > 0 && pageSelected === pageUuids.length}
          indeterminate={pageSelected > 0 && pageSelected < pageUuids.length}
          disabled={pageUuids.length === 0}
          onChange={(on) => toggle(pageUuids, on)}
        />
      ),
      render: (row) => (
        <CustomCheckbox
          showText={false}
          aria-label={`Select ${row.name}`}
          checked={selected.has(row.uuid)}
          onChange={(on) => toggle([row.uuid], on)}
        />
      ),
    },
    {
      id: 'name',
      label: sortable('name', 'Document Name'),
      width: '32%',
      render: (row) => (
        <Button variant="text" disableRipple sx={documentLinkSx} title={row.name} onClick={() => setPending({ kind: 'preview', row })}>
          {row.name}
        </Button>
      ),
    },
    { id: 'type', label: sortable('type', 'Document Type'), width: '20%', render: (row) => row.type },
    { id: 'uploadedBy', label: 'Uploaded By', width: '18%', render: (row) => row.uploadedBy },
    { id: 'date', label: sortable('date', 'Uploaded Date'), width: '18%', render: (row) => row.date },
    {
      id: 'actions',
      label: 'Action',
      width: '8%',
      align: 'center',
      // Reads stay open on a locked chart; only the delete is held back.
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.name}`}
          items={[
            { label: 'Preview', icon: <VisibilityOutlinedIcon />, onClick: () => setPending({ kind: 'preview', row }) },
            { label: 'Download', icon: <DownloadOutlinedIcon />, disabled: downloading === row.uuid, onClick: () => download(row) },
            gate({
              label: 'Edit',
              icon: <EditOutlinedIcon />,
              disabled: patient.locked,
              tooltip: patient.locked ? 'Chart is locked.' : undefined,
              onClick: () => setPending({ kind: 'edit', row }),
            }, 'chart.upload_document'),
            gate({
              label: 'Delete',
              icon: <DeleteOutlineIcon />,
              color: palette.negative.main,
              disabled: patient.locked,
              tooltip: patient.locked ? 'Chart is locked.' : undefined,
              onClick: () => setPending({ kind: 'delete', row }),
            }, 'chart.delete_document'),
          ]}
        />
      ),
    },
  ];

  return (
    <ModuleFrame
      title="Documents"
      actions={
        <>
          <Box sx={documentToolbarSx}>
            <CustomSearchFilter
              textData={{ placeholder: 'Search by name, type or uploader' }}
              onSearch={setSearch}
              hasStartSearchIcon
              width={{ xs: '100%', sm: '18rem' }}
            />
            <Box sx={documentTypeFilterSx}>
              <CustomSelect
                name="documentTypeFilter"
                ariaLabel="Document Type"
                placeholder="Select"
                value={documentType}
                items={TYPE_FILTER_ITEMS}
                enableDeselect={false}
                onChange={(event) => setDocumentType(event.target.value)}
                height={32}
                fontSize="14px"
              />
            </Box>
          </Box>
          <CustomButton
            size="sm"
            variant="outline"
            icon={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />}
            loading={downloading === 'zip'}
            onClick={downloadSelected}
          >
            {selected.size > 0 ? `Download Selected (${selected.size})` : 'Download Selected'}
          </CustomButton>
          <PermissionGate permission="chart.upload_document">
            <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'upload' })}>
              Upload Document
            </CustomButton>
          </PermissionGate>
        </>
      }
    >
      <Box sx={chartTableSx}>
        <DataTable<DocumentRow>
          fillHeight
          columns={columns}
          rows={documents}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          minWidth={720}
          tableLayout="fixed"
          footer={
            <Paginator
              page={paging.page}
              totalPages={Math.ceil(count / paging.rowsPerPage)}
              totalRecord={count}
              defaultSize={paging.rowsPerPage}
              onPageChange={paging.handlePageChange}
              onRecordsPerPageChange={paging.handleRowsPerPageChange}
            />
          }
          searched={!!query}
          filtered={!!documentType}
        />
      </Box>

      {pending?.kind === 'upload' && (
        <DocumentUploadDialog saving={isSaving} onCancel={() => setPending(null)} onSave={save} />
      )}

      {pending?.kind === 'edit' && (
        <DocumentUploadDialog
          saving={isSaving}
          editing={{ name: pending.row.name, type: pending.row.type }}
          onCancel={() => setPending(null)}
          onSave={saveEdit(pending.row)}
        />
      )}

      {pending?.kind === 'preview' && (
        <DocumentPreviewDialog
          contentUrl={getPatientsDocumentsContentRetrieveUrl(patient.uuid, pending.row.uuid)}
          row={pending.row}
          onClose={() => setPending(null)}
          onDownload={() => download(pending.row)}
          downloading={downloading === pending.row.uuid}
        />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title="Delete Document?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this document? The file is removed from storage as well, and cannot be recovered."
        onClose={() => setPending(null)}
        loading={isSaving}
        onConfirm={confirmDelete}
      />

      {snackbar}
    </ModuleFrame>
  );
}
