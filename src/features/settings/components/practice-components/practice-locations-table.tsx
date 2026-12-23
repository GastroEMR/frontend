import { Box, ButtonBase, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  ACTIONS_COLUMN_WIDTH,
  DataTable,
  MaterialSymbol,
  Paginator,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import StatusToggle from '../../../../components/common/status-toggle/status-toggle';
import { palette } from '../../../../theme/palette';
import {
  locationAddressLine,
  type LocationSortKey,
  type PracticeLocation,
  type SortDirection,
} from '../../types';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface PracticeLocationsTableProps {
  rows: PracticeLocation[];
  /** Draws skeleton rows instead of an empty state while the first page loads. */
  loading?: boolean;
  page: number;
  totalPages: number;
  matchedRows: number;
  rowsPerPage: number;
  query: string;
  /** A filter besides the search is narrowing the rows. */
  filtered?: boolean;
  directionFor: (key: LocationSortKey) => SortDirection | null;
  onToggleSort: (key: LocationSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  /** Opens the read-only detail view for a row. */
  onView: (location: PracticeLocation) => void;
  onEdit: (location: PracticeLocation) => void;
  onToggleStatus: (location: PracticeLocation) => void;
  /** The row whose status write is in flight; its switch is held. */
  pendingStatusId?: string | null;
  onDelete: (location: PracticeLocation) => void;
}

/** The location list. */
export default function PracticeLocationsTable({
  rows,
  loading,
  page,
  totalPages,
  matchedRows,
  rowsPerPage,
  query,
  filtered,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onEdit,
  onToggleStatus,
  pendingStatusId = null,
  onDelete,
}: PracticeLocationsTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<PracticeLocation>[] = [
    {
      id: 'color',
      label: 'Color',
      width: '6%',
      // The swatch is the whole content, so the hex travels as a tooltip and an
      // accessible name — the cell is otherwise unreadable to anyone not
      // looking at it.
      render: (row) => (
        <Tooltip title={row.color || 'No colour set'}>
          <Box
            component="span"
            aria-label={row.color ? `Colour ${row.color}` : 'No colour set'}
            sx={{
              display: 'inline-block',
              width: 30,
              height: 14,
              borderRadius: '3px',
              backgroundColor: row.color || palette.neutral['10'],
              border: '1px solid rgba(0, 0, 0, 0.12)',
            }}
          />
        </Tooltip>
      ),
    },
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Name"
          direction={directionFor('name')}
          onToggle={() => onToggleSort('name')}
        />
      ),
      width: '30%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        /*
         * The name opens the detail view, not the edit form. Reading a location
         * is the commoner errand by far, and it should not mean landing in
         * sixty editable fields that can be saved by accident — the pencil is
         * still one click away, and so is Edit inside the drawer.
         */
        <ButtonBase
          onClick={() => onView(row)}
          sx={{
            font: 'inherit',
            fontWeight: 500,
            maxWidth: '100%',
            color: palette.primary['80'],
            borderRadius: '4px',
            px: 0.5,
            mx: -0.5,
            '&:hover': { textDecoration: 'underline' },
            '&.Mui-focusVisible': {
              outline: `2px solid ${palette.primary.main}`,
              outlineOffset: '-2px',
            },
          }}
        >
          <TruncatedText text={row.name} />
        </ButtonBase>
      ),
    },
    {
      id: 'business_unit',
      label: 'Business Unit',
      width: '12%',
      render: (row) => row.businessUnit || '—',
    },
    {
      id: 'address',
      label: 'Located at',
      width: '31%',
      cellSx: { maxWidth: 0 },
      // Not sortable: nobody reads a location list in street order, and the
      // design marks only the name.
      render: (row) => <TruncatedText text={locationAddressLine(row) || '—'} />,
    },
    {
      id: 'status',
      label: (
        <SortableHeader
          label="Status"
          direction={directionFor('status')}
          onToggle={() => onToggleSort('status')}
        />
      ),
      width: '14%',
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
      // A kebab, as everywhere else in settings: three inline icons per row make
      // a fifty-row list read as a wall of buttons, and the destructive one sits
      // a mis-click away from the two that are not.
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.name}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onView(row) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.edit_location'),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => onDelete(row),
            }, 'settings.edit_location'),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<PracticeLocation>
      compactPhone
      columns={columns}
      rows={rows}
      /* Skeleton rows rather than "No locations found" while the first page is
         in flight — an empty state reads as an answer, and that is the one thing
         it is not yet. `rowsPerPage` of them, so the table does not resize as
         the real rows land. */
      loading={loading}
      skeletonRows={rowsPerPage}
      getRowKey={(row) => row.id}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 900}
      // Fills the page and pins the paginator, so the rows scroll between the
      // sticky header and a fixed footer instead of moving the page.
      fillHeight
      searched={!!query}
      filtered={filtered}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={matchedRows}
          defaultSize={rowsPerPage}
          onPageChange={onPageChange}
          onRecordsPerPageChange={onRowsPerPageChange}
        />
      }
    />
  );
}
