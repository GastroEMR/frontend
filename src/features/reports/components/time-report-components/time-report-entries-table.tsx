import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import {
  ACTIONS_COLUMN_WIDTH,
  DataTable,
  Paginator,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { formatDate, formatTime } from '../../../../lib/formatters';
import { duration } from '../../../navbar/components/navbar/time-clock-math';
import SettingsToneChip from '../../../settings/components/settings-tone-chip';
import { TruncatedText } from '../../../../components/common';
import {
  EMPTY_CELL,
  SHIFT_TYPE_TONE,
  shiftTypeLabel,
} from '../../constants/time-report-constants/time-report-constants';
import { SOURCE_COLUMNS, type ReportRow } from '../../hooks/time-report-hooks/time-report-math';
import { usePagedRows } from '../../../../hooks/use-paged-rows';
import { employeeCellSx, employeeRoleSx, tableSectionSx } from './time-report-styles';
import { useItemGate } from '../../../auth/hooks/use-permissions';

interface Props {
  rows: ReportRow[];
  loading: boolean;
  /** A non-default period, employee or exceptions-only filter is narrowing the rows. */
  filtered?: boolean;
  /** Admins only: opens the shift for correction. */
  onEdit?: (row: ReportRow) => void;
}

export default function TimeReportEntriesTable({ rows, loading, filtered, onEdit }: Props) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));
  const paging = usePagedRows(rows);

  const columns: DataTableColumn<ReportRow>[] = [
    {
      id: 'date',
      label: 'Date',
      render: (row) => formatDate(row.shift.start.toISOString()),
    },
    {
      id: 'employee',
      label: 'Employee',
      render: (row) => (
        <Box>
          <Typography sx={employeeCellSx}>{row.employee.full_name || EMPTY_CELL}</Typography>
          <Typography sx={employeeRoleSx}>{row.employee.role || EMPTY_CELL}</Typography>
        </Box>
      ),
    },
    { id: 'in', label: 'Clock In', render: (row) => formatTime(row.shift.start.toISOString()) },
    {
      id: 'out',
      label: 'Clock Out',
      render: (row) =>
        row.shift.end ? (
          formatTime(row.shift.end.toISOString())
        ) : (
          <SettingsToneChip label="Not recorded" tone="negative" outlined />
        ),
    },
    // Every data column reads from the left; only the row action stays centred.
    { id: 'break', label: 'Break', render: (row) => duration(row.breaks) },
    {
      id: 'total',
      label: 'Total Hours',
      cellSx: { fontWeight: 600 },
      render: (row) => duration(row.worked),
    },
    {
      id: 'type',
      label: 'Type',
      render: (row) => (
        <SettingsToneChip label={shiftTypeLabel(row.shiftType)} tone={SHIFT_TYPE_TONE[row.shiftType]} />
      ),
    },
    {
      id: 'notes',
      label: 'Notes',
      render: (row) => (row.shift.notes ? <TruncatedText text={row.shift.notes} /> : EMPTY_CELL),
    },
    // A hand-written or corrected entry says so, by whom and why (AC6/AC7, KAN-2537).
    ...SOURCE_COLUMNS.map(({ id, header, value }) => ({
      id,
      label: header,
      // A fixed width with `maxWidth: 0` lets a long reason clip to "…", the full text on hover.
      width: 180,
      cellSx: { maxWidth: 0 },
      render: (row: ReportRow) => <TruncatedText text={value(row)} />,
    })),
    ...(onEdit
      ? [
          {
            id: 'action',
            label: 'Action',
            align: 'center' as const,
            width: ACTIONS_COLUMN_WIDTH,
            render: (row: ReportRow) => (
              <ActionMenu
                ariaLabel={`Actions for ${row.employee.full_name}'s entry`}
                items={[
                  gate(
                    {
                      label: 'Adjust entry',
                      icon: <EditOutlinedIcon sx={{ fontSize: 18 }} />,
                      onClick: () => onEdit(row),
                    },
                    'reports.edit_time_entry',
                  ),
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <Box component="section" aria-label="Time entry details" sx={tableSectionSx}>
      <DataTable
        fillHeight
        columns={columns}
        rows={paging.paged}
        getRowKey={(row) => row.shift.uuid}
        loading={loading}
        minWidth={isBelowSm ? 0 : 1500}
        filtered={filtered}
        footer={
          <Paginator
            page={paging.page}
            totalPages={paging.totalPages}
            totalRecord={paging.total}
            defaultSize={paging.rowsPerPage}
            onPageChange={paging.onPageChange}
            onRecordsPerPageChange={paging.onRowsPerPageChange}
          />
        }
      />
    </Box>
  );
}
