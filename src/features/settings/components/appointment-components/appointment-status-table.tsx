import { Box, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, MaterialSymbol, Paginator, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import type { AppointmentStatus, AppointmentStatusSortKey, SortDirection } from '../../types';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface AppointmentStatusTableProps {
  rows: AppointmentStatus[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  query: string;
  loading?: boolean;
  directionFor: (key: AppointmentStatusSortKey) => SortDirection | null;
  onToggleSort: (key: AppointmentStatusSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onEdit: (status: AppointmentStatus) => void;
  onDelete: (status: AppointmentStatus) => void;
}

/**
 * Appointment status list.
 *
 * Paging and sorting are owned by the page's hook rather than here, because the
 * page also creates and edits rows — one owner for the list means a new status
 * lands on page one instead of the table and the form disagreeing about it.
 */
export default function AppointmentStatusTable({
  rows,
  page,
  totalPages,
  totalRows,
  rowsPerPage,
  query,
  loading,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  onEdit,
  onDelete,
}: AppointmentStatusTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<AppointmentStatus>[] = [
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Appointment Status"
          direction={directionFor('name')}
          onToggle={() => onToggleSort('name')}
        />
      ),
      width: '42%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.name} />,
    },
    {
      id: 'color',
      label: 'Color',
      width: '16%',
      /*
       * The chip as it will actually appear, not a bare swatch. A status now
       * carries two colours, and the only question worth answering in this
       * column is whether the pair works — which a fill on its own cannot show.
       * Both hexes go in the tooltip and the accessible name, since the cell is
       * otherwise unreadable to anyone not looking at it.
       */
      render: (row) => (
        <Tooltip title={`Background ${row.backgroundColor} · Font ${row.textColor}`}>
          <Box
            component="span"
            aria-label={`Background ${row.backgroundColor}, font ${row.textColor}`}
            sx={{
              display: 'inline-block',
              maxWidth: '100%',
              px: 1.25,
              py: 0.25,
              borderRadius: '999px',
              fontSize: 12,
              fontWeight: 500,
              lineHeight: 1.6,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              backgroundColor: row.backgroundColor,
              color: row.textColor,
              border: '1px solid rgba(0, 0, 0, 0.12)',
            }}
          >
            {row.name}
          </Box>
        </Tooltip>
      ),
    },
    {
      id: 'updatedDate',
      label: (
        <SortableHeader
          label="Updated Date"
          direction={directionFor('updatedDate')}
          onToggle={() => onToggleSort('updatedDate')}
        />
      ),
      width: '17%',
      // Tabular figures so the dates line up on their separators down the column.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.updatedDate),
    },
    {
      id: 'createdDate',
      label: (
        <SortableHeader
          label="Created Date"
          direction={directionFor('createdDate')}
          onToggle={() => onToggleSort('createdDate')}
        />
      ),
      width: '17%',
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.createdDate),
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
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.manage_appointment_statuses'),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => onDelete(row),
            }, 'settings.manage_appointment_statuses'),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<AppointmentStatus>
      compactPhone
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 760}
      // Fills the page and pins the paginator, so the rows scroll between a
      // fixed header and a fixed footer instead of moving the page.
      fillHeight
      loading={loading}
      searched={!!query}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={totalRows}
          defaultSize={rowsPerPage}
          onPageChange={onPageChange}
          onRecordsPerPageChange={onRowsPerPageChange}
        />
      }
    />
  );
}
