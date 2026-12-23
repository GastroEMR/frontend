import { Box, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, type DataTableColumn, MaterialSymbol, Paginator } from '../../../../components/common';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { ActionMenu } from '../../../../components/common/action-menu';
import { favoriteColumn, favoriteMenuItem } from './master-favorite-menu';
import { ADDRESS_CELL_CHARS, clipText, formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useMasterCliniciansTable } from '../../hooks/master-hooks/master-use-clinicians-table';
import { addressLines, clinicianDisplayName, type Clinician } from '../../types';
import type { EntityStatusFilter } from '../../hooks/master-hooks/master-use-table';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface MasterClinicianTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  /** `all`, or the API's `1` / `0` lifecycle value. */
  statusFilter: EntityStatusFilter;
  /** Opens the read-only detail view for a row. */
  onView: (clinician: Clinician) => void;
  onEdit: (clinician: Clinician) => void;
  onToggleStatus: (clinician: Clinician) => void;
  /** Flips the practice-wide favourite flag — see `master-favorite.tsx`. */
  onToggleFavorite: (clinician: Clinician) => void;
  /** Show only the starred rows (`?is_favorite=true`). */
  favoritesOnly?: boolean;
  /** The row whose status write is in flight; its switch is held. */
  pendingStatusId?: string | null;
  onDelete: (clinician: Clinician) => void;
}

/**
 * Clinician Directory table.
 *
 * Three of the columns hold more than one value — clinic with its fax, address
 * across up to four lines — so this is the one master table whose rows are not a
 * fixed height. `whiteSpace: normal` on those cells is what lets them stack.
 */
export default function MasterClinicianTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  pendingStatusId = null,
  onDelete,
}: MasterClinicianTableProps) {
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
  } = useMasterCliniciansTable(search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<Clinician>[] = [
    favoriteColumn<Clinician>((row) => row.isFavorite, onToggleFavorite),
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Name"
          direction={directionFor('name')}
          onToggle={() => handleToggleSort('name')}
        />
      ),
      width: '20%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ fontWeight: 500, color: palette.primary['80'] }}>
          <TruncatedText text={clinicianDisplayName(row)} />
        </Box>
      ),
    },
    {
      id: 'clinic',
      label: (
        <SortableHeader
          label="Clinic"
          direction={directionFor('clinicName')}
          onToggle={() => handleToggleSort('clinicName')}
        />
      ),
      width: '17%',
      cellSx: { maxWidth: 0 },
      // Fax is in the view drawer; a second line here would break the one-line rows.
      render: (row) => <TruncatedText text={row.clinicName || 'N/A'} />,
    },
    {
      id: 'phone',
      label: 'Phone',
      width: '14%',
      // Not sortable — a phone number is a lookup key, not an order anyone reads
      // a directory in.
      render: (row) => formatPhone(row.phone),
    },
    {
      id: 'address',
      label: 'Address',
      width: '22%',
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
      width: '9%',
      render: (row) => (
        <StatusToggle
          isActive={row.status === 'active'}
          recordLabel={clinicianDisplayName(row)}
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
          ariaLabel={`Actions for ${clinicianDisplayName(row)}`}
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
    <DataTable<Clinician>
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
