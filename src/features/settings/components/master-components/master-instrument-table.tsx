import { Box, ButtonBase, Typography, useMediaQuery, useTheme } from '@mui/material';
import BuildOutlinedIcon from '@mui/icons-material/BuildOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import dayjs from '../../../../lib/dayjs';
import { ACTIONS_COLUMN_WIDTH, DataTable, type DataTableColumn, MaterialSymbol, Paginator } from '../../../../components/common';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { ActionMenu } from '../../../../components/common/action-menu';
import { favoriteColumn, favoriteMenuItem } from './master-favorite-menu';
import { palette } from '../../../../theme/palette';
import { useMasterInstrumentsTable } from '../../hooks/master-hooks/master-use-instruments-table';
import { isOutForRepair, type Instrument } from '../../types';
import type { EntityStatusFilter } from '../../hooks/master-hooks/master-use-table';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { DATE_FORMAT } from '../../../../lib/formatters';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface MasterInstrumentTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  search: string;
  /** `all`, or the API's `1` / `0` lifecycle value. */
  statusFilter: EntityStatusFilter;
  /** Opens the read-only detail view for a row. */
  onView: (instrument: Instrument) => void;
  onEdit: (instrument: Instrument) => void;
  onOpenRepairs: (instrument: Instrument) => void;
  onToggleStatus: (instrument: Instrument) => void;
  /** Flips the practice-wide favourite flag — see `master-favorite.tsx`. */
  onToggleFavorite: (instrument: Instrument) => void;
  /** Show only the starred rows (`?is_favorite=true`). */
  favoritesOnly?: boolean;
  /** The row whose status write is in flight; its switch is held. */
  pendingStatusId?: string | null;
  onDelete: (instrument: Instrument) => void;
}

/**
 * Instrument master table.
 *
 * The Repairs cell is a button, not a label: the repair log is the only place
 * an instrument's history lives, and the count is the natural thing to click to
 * reach it.
 */
export default function MasterInstrumentTable({
  search,
  statusFilter,
  onView,
  onEdit,
  onOpenRepairs,
  onToggleStatus,
  onToggleFavorite,
  favoritesOnly = false,
  pendingStatusId = null,
  onDelete,
}: MasterInstrumentTableProps) {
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
  } = useMasterInstrumentsTable(search, statusFilter, favoritesOnly);

  const columns: DataTableColumn<Instrument>[] = [
    favoriteColumn<Instrument>((row) => row.isFavorite, onToggleFavorite),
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
          <TruncatedText text={row.name} />
        </Box>
      ),
    },
    {
      id: 'dateInService',
      label: (
        <SortableHeader
          label="Date in Service"
          direction={directionFor('dateInService')}
          onToggle={() => handleToggleSort('dateInService')}
        />
      ),
      width: '14%',
      render: (row) =>
        row.dateInService ? (
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
            <CalendarTodayOutlinedIcon sx={{ fontSize: 14, color: palette.text.secondary }} />
            {/* Monospace so the dates align on their separators down the column. */}
            <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
              {dayjs(row.dateInService).format(DATE_FORMAT)}
            </Box>
          </Box>
        ) : (
          // An em dash, not a blank: undated kit is a real state, and an empty
          // cell reads as a rendering fault.
          '—'
        ),
    },
    {
      id: 'serialNumber',
      label: (
        <SortableHeader
          label="Serial Number"
          direction={directionFor('serialNumber')}
          onToggle={() => handleToggleSort('serialNumber')}
        />
      ),
      width: '15%',
      cellSx: { maxWidth: 0, fontVariantNumeric: 'tabular-nums' },
      render: (row) => <TruncatedText text={row.serialNumber} />,
    },
    {
      id: 'manufacturer',
      label: (
        <SortableHeader
          label="Manufacturer"
          direction={directionFor('manufacturer')}
          onToggle={() => handleToggleSort('manufacturer')}
        />
      ),
      width: '15%',
      cellSx: { maxWidth: 0 },
      // An em dash rather than a blank: a manufacturer nobody recorded is a
      // real state, and an empty cell reads as a rendering fault.
      render: (row) => <TruncatedText text={row.manufacturer || '—'} />,
    },
    {
      id: 'repairs',
      label: (
        <SortableHeader
          label="Repairs"
          direction={directionFor('repairs')}
          onToggle={() => handleToggleSort('repairs')}
        />
      ),
      width: '13%',
      render: (row) => {
        const count = row.repairs.length;
        const away = isOutForRepair(row);

        return (
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            <ButtonBase
              onClick={() => onOpenRepairs(row)}
              aria-label={`Repair history for ${row.name}, ${count} ${count === 1 ? 'repair' : 'repairs'}`}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                px: 1,
                py: 0.25,
                borderRadius: '6px',
                fontSize: 12,
                fontWeight: 500,
                // A repaired instrument is worth noticing; an unrepaired one is
                // the norm, so only the former is coloured.
                color: count ? palette.primary['80'] : palette.text.secondary,
                backgroundColor: count ? palette.primary['00'] : 'transparent',
                border: `1px solid ${count ? palette.primary['20'] : palette.neutral['10']}`,
                '&:hover': { backgroundColor: palette.primary['00'] },
              }}
            >
              <BuildOutlinedIcon sx={{ fontSize: 13 }} />
              {count}
            </ButtonBase>

            {/* The one state that stops the instrument being usable today. */}
            {away && (
              <Typography sx={{ fontSize: 11, color: palette.warning['70'], whiteSpace: 'nowrap' }}>
                Out for repair
              </Typography>
            )}
          </Box>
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
      width: '15%',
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
            {
              label: 'Repair history',
              icon: <BuildOutlinedIcon />,
              onClick: () => onOpenRepairs(row),
            },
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
    <DataTable<Instrument>
      compactPhone
      columns={columns}
      rows={visibleRows}
      getRowKey={(row) => row.id}
      loading={isLoading}
      skeletonRows={rowsPerPage}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 820}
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
