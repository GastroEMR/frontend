import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, Paginator, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { palette } from '../../../../theme/palette';
import type { ImportBatch } from '../../../../sdk/schemas';
import {
  useMasterImportsTable,
  type EntityFilter,
  type ImportStatusFilter,
} from '../../hooks/master-hooks/master-use-imports-table';
import { SortableHeader } from '../../../../components/common';
import StatusChip from './master-status-chip';
import { useDownloadImportErrors } from '../../hooks/master-hooks/master-use-download-import-errors';
import { formatDateTime } from '../../../../lib/formatters';

/** A Fail or Partially Imported pill doubles as the failed-rows download; the tooltip says so. */
function FailChip({ batch }: { batch: ImportBatch }) {
  const { download, isDownloading, error, label } = useDownloadImportErrors(batch);

  return (
    <Box
      component="button"
      type="button"
      title={error ?? label}
      aria-label={label}
      onClick={download}
      disabled={isDownloading}
      sx={{
        p: 0,
        border: 0,
        background: 'none',
        cursor: 'pointer',
        '&:hover': { opacity: 0.8 },
      }}
    >
      <StatusChip status={batch.status} />
    </Box>
  );
}

export interface MasterDataImportTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  entityFilter: EntityFilter;
  statusFilter: ImportStatusFilter;
  /** Opens the read-only detail view for a row. */
  onView: (batch: ImportBatch) => void;
}

/** The portal's one date-time format. */
const formatInitiatedAt = formatDateTime;

/**
 * Import history table, served by `/api/settings/master/imports/`.
 *
 * Read-only: the list records what the upload endpoint did, so it has no kebab
 * of its own. The whole row opens the detail view instead — there is only one
 * thing to do with a row, and a menu holding a single item is a menu for
 * nothing.
 */
export default function MasterDataImportTable({
  search,
  entityFilter,
  statusFilter,
  onView,
}: MasterDataImportTableProps) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const {
    rows,
    page,
    pageSize,
    totalRows,
    totalPages,
    isLoading,
    isError,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
  } = useMasterImportsTable(search, entityFilter, statusFilter);

  const columns: DataTableColumn<ImportBatch>[] = [
    {
      id: 'created_at',
      label: (
        <SortableHeader
          label="Import Initiated"
          direction={directionFor('created_at')}
          onToggle={() => handleToggleSort('created_at')}
        />
      ),
      width: '18%',
      render: (row) => formatInitiatedAt(row.created_at),
    },
    {
      id: 'entity',
      label: (
        <SortableHeader
          label="Entity"
          direction={directionFor('entity')}
          onToggle={() => handleToggleSort('entity')}
        />
      ),
      width: '15%',
      // `entity_display` is the backend's label; the raw enum is never shown.
      render: (row) => row.entity_display,
    },
    {
      id: 'file_name',
      label: (
        <SortableHeader
          label="File Name"
          direction={directionFor('file_name')}
          onToggle={() => handleToggleSort('file_name')}
        />
      ),
      width: '23%',
      render: (row) => row.file_name,
    },
    {
      id: 'user_name',
      label: 'User Name',
      width: '15%',
      /*
       * Already a display string from the API — full name, falling back to
       * email, and empty if the account was since deleted. Not sortable: the
       * endpoint does not offer it as an ordering field.
       */
      render: (row) => row.user_name || '—',
    },
    {
      id: 'total_records',
      label: (
        <SortableHeader
          label="Total Records"
          direction={directionFor('total_records')}
          onToggle={() => handleToggleSort('total_records')}
        />
      ),
      width: '9%',
      // No `align`, so header and cell both fall back to left and share one
      // edge. Setting it on the cell alone would leave the header where it was
      // and the figure adrift from the label it belongs to — `align` is applied
      // to both, `cellSx` only to the body.
      //
      // Tabular figures still line the counts up on their digits down the column.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => row.total_records.toLocaleString(),
    },
    {
      id: 'status',
      label: (
        <SortableHeader
          label="Status"
          direction={directionFor('status')}
          onToggle={() => handleToggleSort('status')}
        />
      ),
      width: '12%',
      // The failure message lives in the details drawer; the row only shows
      // the chip, and a Fail / Partially Imported chip downloads the failed rows when clicked.
      render: (row) => (
        <Box>
          {row.status === 'FAIL' || row.status === 'PARTIAL' ? <FailChip batch={row} /> : <StatusChip status={row.status} />}
          {/* A pass is worth quantifying: "231 added, 48 updated" says more than
              the chip alone. A partial one says how many landed and how many were skipped. */}
          {(row.status === 'PASS' || row.status === 'PARTIAL') && (
            <Typography
              // `normal`: cells are `nowrap` app-wide, and this one overhangs.
              sx={{ mt: 0.5, fontSize: 12, lineHeight: 1.4, color: palette.text.secondary, whiteSpace: 'normal' }}
            >
              {row.status === 'PARTIAL'
                ? `${(row.created_count + row.updated_count).toLocaleString()} passed, ${row.failed_count.toLocaleString()} failed`
                : `${row.created_count.toLocaleString()} added, ${row.updated_count.toLocaleString()} updated`}
            </Typography>
          )}
        </Box>
      ),
    },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'right',
      // The only way into the details drawer. The row itself is not clickable:
      // a whole-row target fought the Fail chip, which is a download button,
      // and made a stray click on any figure open a drawer nobody asked for.
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.file_name}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onView(row) },
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<ImportBatch>
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.uuid}
      loading={isLoading}
      skeletonRows={pageSize}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 900}
      // Fills the page and pins the paginator, so the rows scroll between a
      // fixed header and a fixed footer instead of moving the page.
      fillHeight
      // A failed request is not an empty history — saying "no imports" would
      // report the outage as data.
      error={isError}
      searched={!!search}
      filtered={entityFilter !== 'all' || statusFilter !== 'all'}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={totalRows}
          defaultSize={pageSize}
          onPageChange={handlePageChange}
          onRecordsPerPageChange={handleRowsPerPageChange}
        />
      }
    />
  );
}
