import { Box, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, type DataTableColumn, MaterialSymbol, Paginator } from '../../../../components/common';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { ActionMenu } from '../../../../components/common/action-menu';
import { favoriteColumn, favoriteMenuItem } from './master-favorite-menu';
import { palette } from '../../../../theme/palette';
import { useMasterRecallsTable } from '../../hooks/master-hooks/master-use-recalls-table';
import { formatRecallTimeframe, type RecallType } from '../../types';
import type { EntityStatusFilter } from '../../hooks/master-hooks/master-use-table';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface MasterRecallTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  /** `all`, or the API's `1` / `0` lifecycle value. */
  statusFilter: EntityStatusFilter;
  /** Opens the read-only detail view for a row. */
  onView: (recall: RecallType) => void;
  onEdit: (recall: RecallType) => void;
  onToggleStatus: (recall: RecallType) => void;
  /** Flips the practice-wide favourite flag — see `master-favorite.tsx`. */
  onToggleFavorite: (recall: RecallType) => void;
  /** Show only the starred rows (`?is_favorite=true`). */
  favoritesOnly?: boolean;
  /** The row whose status write is in flight; its switch is held. */
  pendingStatusId?: string | null;
  onDelete: (recall: RecallType) => void;
}

/**
 * Recall Type master table.
 *
 * The Timeframe column shows the interval as a phrase but sorts on its duration
 * in days — the two differ, and sorting on the displayed text would put "3
 * months" after "10 years".
 */
export default function MasterRecallTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  pendingStatusId = null,
  onDelete,
}: MasterRecallTableProps) {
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
  } = useMasterRecallsTable(search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<RecallType>[] = [
    favoriteColumn<RecallType>((row) => row.isFavorite, onToggleFavorite),
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Recall Type"
          direction={directionFor('name')}
          onToggle={() => handleToggleSort('name')}
        />
      ),
      width: '30%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ fontWeight: 500, color: palette.primary['80'] }}>
          <TruncatedText text={row.name} />
        </Box>
      ),
    },
    {
      id: 'activity',
      label: (
        <SortableHeader
          label="Activity"
          direction={directionFor('activity')}
          onToggle={() => handleToggleSort('activity')}
        />
      ),
      width: '20%',
      render: (row) => row.activity,
    },
    {
      id: 'timeframe',
      label: (
        <SortableHeader
          label="Timeframe"
          direction={directionFor('timeframe')}
          onToggle={() => handleToggleSort('timeframe')}
        />
      ),
      width: '20%',
      render: (row) => formatRecallTimeframe(row),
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
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.edit_clinical_masters'),
            gate(favoriteMenuItem(row.isFavorite, () => onToggleFavorite(row)), 'settings.edit_clinical_masters'),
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
    <DataTable<RecallType>
      compactPhone
      columns={columns}
      rows={visibleRows}
      getRowKey={(row) => row.id}
      loading={isLoading}
      skeletonRows={rowsPerPage}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 720}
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
