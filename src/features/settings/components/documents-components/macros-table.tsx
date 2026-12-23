import { Box, ButtonBase, useMediaQuery, useTheme } from '@mui/material';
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
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import type { Macro, MacroSortKey, SortDirection } from '../../types';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';

export interface MacrosTableProps {
  rows: Macro[];
  loading?: boolean;
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  query: string;
  directionFor: (key: MacroSortKey) => SortDirection | null;
  onToggleSort: (key: MacroSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  /** The title opens the macro read-only. */
  onOpen: (row: Macro) => void;
  /** The row's Edit action opens the same drawer on its form. */
  onEdit: (row: Macro) => void;
  onDelete: (row: Macro) => void;
}

/**
 * The stored paragraphs.
 *
 * Two columns, as the design has them — the wording itself is too long for a
 * cell, so it rides in the title's tooltip and is read in the drawer.
 */
export default function MacrosTable({
  rows,
  loading,
  page,
  totalPages,
  totalRows,
  rowsPerPage,
  query,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  onOpen,
  onEdit,
  onDelete,
}: MacrosTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<Macro>[] = [
    {
      id: 'title',
      label: (
        <SortableHeader
          label="Macro Name"
          direction={directionFor('title')}
          onToggle={() => onToggleSort('title')}
        />
      ),
      width: '48%',
      cellSx: { maxWidth: 0 },
      // Block-level and clipped, so `TruncatedText` measures against the cell
      // (an inline button grows to its text and the ellipsis never appears).
      render: (row) => (
        <ButtonBase
          onClick={() => onOpen(row)}
          sx={{
            display: 'block',
            width: '100%',
            minWidth: 0,
            overflow: 'hidden',
            font: 'inherit',
            textAlign: 'left',
            color: palette.primary['80'],
            textDecoration: 'underline',
            '&:hover': { color: palette.primary.main },
          }}
        >
          <TruncatedText text={row.title} />
        </ButtonBase>
      ),
    },
    {
      id: 'createdBy',
      label: (
        <SortableHeader
          label="Created By"
          direction={directionFor('createdBy')}
          onToggle={() => onToggleSort('createdBy')}
        />
      ),
      width: '26%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.createdBy} />,
    },
    {
      id: 'createdAt',
      label: (
        <SortableHeader
          label="Created At"
          direction={directionFor('createdAt')}
          onToggle={() => onToggleSort('createdAt')}
        />
      ),
      width: '20%',
      // Tabular figures so the dates line up on their separators down the column.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.createdAt),
    },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.title}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onOpen(row) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'settings.manage_macros'),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => onDelete(row),
            }, 'settings.manage_macros'),
          ]}
        />
      ),
    },
  ];

  return (
    <Box sx={{ height: '100%', minHeight: 0 }}>
      <DataTable<Macro>
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        tableLayout="fixed"
        minWidth={isBelowSm ? 0 : 720}
        fillHeight
        searched={!!query}
        loading={loading}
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
    </Box>
  );
}
