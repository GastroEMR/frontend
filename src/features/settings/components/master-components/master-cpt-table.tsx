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

export interface MasterCptTableProps {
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

/** Every blank cell on this table is an em dash, never empty. */
const DASH = '—';

/**
 * Procedure master table, served by `/api/settings/master/codes/`.
 *
 * The same endpoint as ICD-10, narrowed by `code_type`. Read as a billing sheet
 * rather than a code list: the modifier, NDC and base units are what somebody
 * checks a claim against, so they sit on the row instead of behind the view
 * drawer. Category and the fee schedule are not among them — category groups
 * codes for whoever maintains the list, and a fee history is a list of its
 * own — both are on the record and in the drawer.
 *
 * Status is the same switch every other master list uses — one control in one
 * place beats a chip here and a menu item there.
 */
export default function MasterCptTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  onDelete,
  pendingStatusId = null,
}: MasterCptTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));
  const isBelowMd = useMediaQuery(theme.breakpoints.down('md'));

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
  } = useMasterCodesTable('CPT', search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<Code>[] = [
    favoriteColumn<Code>((row) => row.is_favorite ?? false, onToggleFavorite),
    {
      id: 'code',
      label: (
        <SortableHeader
          label="Procedure Code"
          direction={directionFor('code')}
          onToggle={() => handleToggleSort('code')}
        />
      ),
      width: '11%',
      render: (row) => (
        <Box
          component="span"
          sx={{ fontWeight: 500, color: palette.primary['80'], fontVariantNumeric: 'tabular-nums' }}
        >
          {row.code}
        </Box>
      ),
    },
    {
      id: 'modifier',
      label: 'Modifier',
      width: '9%',
      // The column stores the four claim slots comma-joined; dash-separated
      // here because `26,LT` reads as one token at 14px.
      render: (row) => row.modifier?.split(',').join(' - ') || DASH,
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
      width: '41%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.description} />,
    },
    {
      id: 'ndc',
      label: 'NDC',
      width: '9%',
      render: (row) => row.ndc_number || DASH,
    },
    {
      id: 'base_units',
      label: 'Base Units',
      width: '9%',
      render: (row) => {
        // `0` is a real answer, so only null/undefined falls through to the dash.
        const units = row.base_units;
        return units == null ? DASH : Number(units).toLocaleString();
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
      // Px on small screens: a share of a narrow table cuts the toggle's label.
      width: isBelowMd ? 150 : '13%',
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
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.edit_clinical_masters'),
            gate(favoriteMenuItem(row.is_favorite ?? false, () => onToggleFavorite(row)), 'settings.edit_clinical_masters'),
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
      // Eight columns rather than five, so the table scrolls sideways sooner
      // than the other master lists rather than crushing the description.
      minWidth={isBelowSm ? 480 : 1080}
      fillHeight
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
