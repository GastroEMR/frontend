import { Box, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, type DataTableColumn, MaterialSymbol, Paginator } from '../../../../components/common';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { ActionMenu } from '../../../../components/common/action-menu';
import { favoriteColumn, favoriteMenuItem } from './master-favorite-menu';
import { ADDRESS_CELL_CHARS, clipText, formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useMasterPharmaciesTable } from '../../hooks/master-hooks/master-use-pharmacies-table';
import { addressLines, type Pharmacy } from '../../types';
import type { EntityStatusFilter } from '../../hooks/master-hooks/master-use-table';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface MasterPharmacyTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  /** `all`, or the API's `1` / `0` lifecycle value. */
  statusFilter: EntityStatusFilter;
  /** Opens the read-only detail view for a row. */
  onView: (pharmacy: Pharmacy) => void;
  onEdit: (pharmacy: Pharmacy) => void;
  onToggleStatus: (pharmacy: Pharmacy) => void;
  /** Flips the practice-wide favourite flag — see `master-favorite.tsx`. */
  onToggleFavorite: (pharmacy: Pharmacy) => void;
  /** Show only the starred rows (`?is_favorite=true`). */
  favoritesOnly?: boolean;
  /** The row whose status write is in flight; its switch is held. */
  pendingStatusId?: string | null;
  onDelete: (pharmacy: Pharmacy) => void;
}

/** Pharmacy master table. */
export default function MasterPharmacyTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  pendingStatusId = null,
  onDelete,
}: MasterPharmacyTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));
  const isBelowMd = useMediaQuery(theme.breakpoints.down('md'));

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
  } = useMasterPharmaciesTable(search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<Pharmacy>[] = [
    favoriteColumn<Pharmacy>((row) => row.isFavorite, onToggleFavorite),
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Pharmacy Name"
          direction={directionFor('name')}
          onToggle={() => handleToggleSort('name')}
        />
      ),
      width: '19%',
      // Pharmacy names run very long ("1 SPECIALTY Pharmacy at St. Joseph's
      // University Medical Center"), so this column clips rather than wraps.
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ fontWeight: 500, color: palette.primary['80'] }}>
          <TruncatedText text={row.name} />
        </Box>
      ),
    },
    {
      id: 'type',
      label: (
        <SortableHeader
          label="Pharmacy Type"
          direction={directionFor('type')}
          onToggle={() => handleToggleSort('type')}
        />
      ),
      width: '11%',
      render: (row) => row.type || '—',
    },
    {
      id: 'phone',
      label: 'Phone',
      width: '13%',
      render: (row) => formatPhone(row.phone),
    },
    {
      id: 'fax',
      label: 'Fax',
      width: '13%',
      render: (row) => formatPhone(row.fax),
    },
    {
      id: 'rcopiaId',
      label: 'RCopia ID',
      width: '9%',
      render: (row) => row.rcopiaId || '—',
    },
    {
      id: 'address',
      label: 'Address',
      width: '12%',
      // One line per row: the first 15 characters here, the whole address in
      // the tooltip and the view drawer.
      render: (row) => {
        const address = addressLines(row).join(', ');
        if (!address) return '—';
        return (
          <Tooltip title={address} placement="top-start" enterDelay={400}>
            <Box component="span">{clipText(address, ADDRESS_CELL_CHARS)}</Box>
          </Tooltip>
        );
      },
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
      // The switch and its "Inactive" label need ~130px; at 8% the cell clipped
      // them into the Action column. Px on small screens, as in the CPT table.
      width: isBelowMd ? 140 : '12%',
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
    <DataTable<Pharmacy>
      compactPhone
      columns={columns}
      rows={visibleRows}
      getRowKey={(row) => row.id}
      loading={isLoading}
      skeletonRows={rowsPerPage}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 1100}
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
