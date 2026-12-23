import { Box, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, type DataTableColumn, MaterialSymbol, Paginator } from '../../../../components/common';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { ActionMenu } from '../../../../components/common/action-menu';
import { favoriteColumn, favoriteMenuItem } from './master-favorite-menu';
import { palette } from '../../../../theme/palette';
import { useMasterPayersTable } from '../../hooks/master-hooks/master-use-payers-table';
import type { Payer } from '../../types';
import type { EntityStatusFilter } from '../../hooks/master-hooks/master-use-table';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface MasterPayerTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  /** `all`, or the API's `1` / `0` lifecycle value. */
  statusFilter: EntityStatusFilter;
  /** Opens the read-only detail view for a row. */
  onView: (payer: Payer) => void;
  onEdit: (payer: Payer) => void;
  onToggleStatus: (payer: Payer) => void;
  /** Flips the practice-wide favourite flag — see `master-favorite.tsx`. */
  onToggleFavorite: (payer: Payer) => void;
  /** Show only the starred rows (`?is_favorite=true`). */
  favoritesOnly?: boolean;
  /** The row whose status write is in flight; its switch is held. */
  pendingStatusId?: string | null;
  onDelete: (payer: Payer) => void;
}

/**
 * Payer master table, served by `/api/settings/master/payers/`. Search, sort
 * and paging are all query parameters — the client only holds one page.
 */
export default function MasterPayerTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  pendingStatusId = null,
  onDelete,
}: MasterPayerTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const {
    rowsPerPage,
    visibleRows,
    totalRows,
    totalPages,
    page,
    isLoading,
    isError,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
  } = useMasterPayersTable(search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<Payer>[] = [
    favoriteColumn<Payer>((row) => row.isFavorite, onToggleFavorite),
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Payer Name"
          direction={directionFor('name')}
          onToggle={() => handleToggleSort('name')}
        />
      ),
      width: '34%',
      // Payer names run long ("Blue Cross Blue Shield of North Dakota"), so this
      // is the column that clips rather than wraps.
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ fontWeight: 500, color: palette.primary['80'] }}>
          <TruncatedText text={row.name} />
        </Box>
      ),
    },
    {
      id: 'payerId',
      label: (
        <SortableHeader
          label="Payer ID"
          direction={directionFor('payerId')}
          onToggle={() => handleToggleSort('payerId')}
        />
      ),
      width: '14%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.payerId} />,
    },
    {
      id: 'type',
      label: (
        <SortableHeader
          label="Payer Type"
          direction={directionFor('type')}
          onToggle={() => handleToggleSort('type')}
        />
      ),
      width: '23%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.type} />,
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
      width: '16%',
      render: (row) => (
        <StatusToggle
          isActive={row.status === 'active'}
          recordLabel={row.name}
          isPending={pendingStatusId === row.id}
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
          ariaLabel={`Actions for ${row.name}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onView(row) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.edit_payer_master'),
            gate(favoriteMenuItem(row.isFavorite, () => onToggleFavorite(row)), 'settings.edit_payer_master'),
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
    <DataTable<Payer>
      compactPhone
      columns={columns}
      rows={visibleRows}
      getRowKey={(row) => row.id}
      loading={isLoading}
      skeletonRows={rowsPerPage}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 760}
      // Fills the page and pins the paginator, so the rows scroll between a
      // fixed header and a fixed footer instead of moving the page.
      fillHeight
      error={isError}
      searched={!!search}
      filtered={statusFilter !== 'all' || favoritesOnly}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={totalRows}
          defaultSize={rowsPerPage}
          onPageChange={handlePageChange}
          onRecordsPerPageChange={handleRowsPerPageChange}
        />
      }
    />
  );
}
