import { Box, Typography } from '@mui/material';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import {
  DataTable,
  MaterialSymbol,
  Paginator,
  SortableHeader,
  type DataTableColumn,
} from '../../../components/common';
import { ActionMenu } from '../../../components/common/action-menu';
import { palette } from '../../../theme/palette';
import { formatStrength } from '../constants/inventory-constants';
import type { Medication, MedicationSortKey } from '../types';
import type { SortDirection } from '../../../components/common';
import { useItemGate } from '../../auth/hooks/use-permissions';

export interface MedicationTableProps {
  rows: Medication[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  loading: boolean;
  searched?: boolean;
  error?: boolean;
  directionFor: (key: MedicationSortKey) => SortDirection | null;
  onToggleSort: (key: MedicationSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onViewHistory: (row: Medication) => void;
  onEdit: (row: Medication) => void;
  onToggleActive: (row: Medication) => void;
  onDelete: (row: Medication) => void;
}

/** Figures line up when they are read down a column, so they are tabular. */
const numericCellSx = { fontVariantNumeric: 'tabular-nums' as const };

/** The medication catalogue: what is stocked, and how much of it is left. */
export default function MedicationTable({
  rows,
  page,
  totalPages,
  totalRows,
  rowsPerPage,
  loading,
  searched,
  error,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  onViewHistory,
  onEdit,
  onToggleActive,
  onDelete,
}: MedicationTableProps) {
  const gate = useItemGate();
  const columns: DataTableColumn<Medication>[] = [
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Medication"
          direction={directionFor('name')}
          onToggle={() => onToggleSort('name')}
        />
      ),
      width: '34%',
      cellSx: { maxWidth: 0 },
      // The strength under the name: a 2 mg vial and a 10 mg vial are different
      // drawers' worth of drug, and the name alone does not say which this is.
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.primary['80'] }}>
            {row.name}
          </Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
            {formatStrength(row.strength, row.unit)}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'category',
      label: 'Category',
      width: '20%',
      cellSx: { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' },
      render: (row) => row.category || '—',
    },
    {
      id: 'startCount',
      label: (
        <SortableHeader
          label="Start Count"
          direction={directionFor('startCount')}
          onToggle={() => onToggleSort('startCount')}
        />
      ),
      width: '14%',
      align: 'right',
      cellSx: numericCellSx,
      render: (row) => row.startCount,
    },
    {
      id: 'createdBy',
      label: 'Created By',
      width: '20%',
      cellSx: { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' },
      render: (row) => row.createdBy || '—',
    },
    {
      id: 'actions',
      label: 'Action',
      width: '12%',
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.name} ${formatStrength(row.strength, row.unit)}`.trim()}
          items={[
            {
              label: 'View history',
              icon: <HistoryOutlinedIcon />,
              onClick: () => onViewHistory(row),
            },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'inventory.edit_medication'),
            {
              label: row.isActive ? 'Mark Inactive' : 'Mark Active',
              icon: row.isActive ? <VisibilityOffOutlinedIcon /> : <CheckOutlinedIcon />,
              onClick: () => onToggleActive(row),
            },
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => onDelete(row),
            }, 'inventory.edit_medication'),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<Medication>
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      loading={loading}
      tableLayout="fixed"
      minWidth={900}
      fillHeight
      onRowClick={onViewHistory}
      searched={searched}
      error={error}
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
