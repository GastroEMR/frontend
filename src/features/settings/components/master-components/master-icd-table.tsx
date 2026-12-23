import { Box, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, type DataTableColumn, MaterialSymbol, Paginator } from '../../../../components/common';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { ActionMenu } from '../../../../components/common/action-menu';
import { favoriteColumn, favoriteMenuItem } from './master-favorite-menu';
import { palette } from '../../../../theme/palette';
import type { Code } from '../../../../sdk/schemas';
import {
  toRecordStatus,
  useMasterCodesTable,
} from '../../hooks/master-hooks/master-use-codes-table';
import type { EntityStatusFilter } from '../../hooks/master-hooks/master-use-table';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface MasterIcdTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  /** Lifecycle filter, owned by the page alongside the search. */
  statusFilter: EntityStatusFilter;
  /** Opens the read-only detail dialog. */
  onView: (code: Code) => void;
  /** Opens the edit form prefilled with this row. */
  onEdit: (code: Code) => void;
  /** Flips the row between active and inactive. */
  onToggleStatus: (code: Code) => void;
  /** Flips the practice-wide favourite flag — see `master-favorite.tsx`. */
  onToggleFavorite: (code: Code) => void;
  /** Show only the starred rows (`?is_favorite=true`). */
  favoritesOnly?: boolean;
  /** Asks to delete the row. The page owns the confirmation. */
  onDelete: (code: Code) => void;
  /** Id of the row whose status update is in flight, if any. */
  pendingStatusId?: string | null;
}

/**
 * ICD-10 Codes master table, served by `/api/settings/master/codes/`.
 *
 * Search, sort, filter and paging are all query parameters — the endpoint is
 * paginated, so the client holds one page and could not do any of it locally.
 */
export default function MasterIcdTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  onDelete,
  pendingStatusId = null,
}: MasterIcdTableProps) {
  const gate = useItemGate();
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
  } = useMasterCodesTable('ICD', search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<Code>[] = [
    favoriteColumn<Code>((row) => row.is_favorite ?? false, onToggleFavorite),
    {
      id: 'code',
      label: (
        <SortableHeader
          label="ICD-10 Code"
          direction={directionFor('code')}
          onToggle={() => handleToggleSort('code')}
        />
      ),
      width: '20%',
      render: (row) => (
        <Box component="span" sx={{ fontWeight: 500, color: palette.primary['80'] }}>
          {row.code}
        </Box>
      ),
    },
    {
      id: 'description',
      label: (
        <SortableHeader
          label="Description"
          direction={directionFor('description')}
          onToggle={() => handleToggleSort('description')}
        />
      ),
      width: '50%',
      // Clipped to one line rather than wrapped: descriptions vary from three
      // words to a full sentence, and letting them wrap made row heights ragged
      // down the column. The full text is a hover away.
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.description} />,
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
      width: '20%',
      render: (row) => (
        <StatusToggle
          isActive={toRecordStatus(row) === 'active'}
          recordLabel={row.code}
          isPending={pendingStatusId === row.uuid}
          onToggle={() => onToggleStatus(row)}
        />
      ),
    },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.code}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onView(row) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.edit_icd_codes'),
            gate(favoriteMenuItem(row.is_favorite ?? false, () => onToggleFavorite(row)), 'settings.edit_icd_codes'),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => onDelete(row),
            }, 'settings.delete_master_entry'),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<Code>
      compactPhone
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.uuid}
      loading={isLoading}
      skeletonRows={pageSize}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 720}
      // Fills the page and pins the paginator, so the rows scroll between a
      // fixed header and a fixed footer instead of moving the page.
      fillHeight
      // A failed request is not an empty list — saying "no codes" would report
      // the outage as data.
      error={isError}
      searched={!!search}
      filtered={statusFilter !== 'all' || favoritesOnly}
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
