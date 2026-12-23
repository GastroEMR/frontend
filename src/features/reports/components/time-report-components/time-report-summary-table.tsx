import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import {
  DataTable,
  Paginator,
  type DataTableColumn,
} from '../../../../components/common';
import { usePagedRows } from '../../../../hooks/use-paged-rows';
import { EMPTY_CELL } from '../../constants/time-report-constants/time-report-constants';
import { duration } from '../../../navbar/components/navbar/time-clock-math';
import type { EmployeeTotals } from '../../hooks/time-report-hooks/time-report-math';
import { employeeCellSx, employeeRoleSx, tableSectionSx } from './time-report-styles';

interface Props {
  rows: EmployeeTotals[];
  loading: boolean;
  /** Opens that person's report; left out when the report is already one person's. */
  onSelect?: (uuid: string) => void;
}

export default function TimeReportSummaryTable({ rows, loading, onSelect }: Props) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));
  const paging = usePagedRows(rows);

  // Every column but the identifying one is a number, and they read down the
  // column rather than against the name beside them.
  const columns: DataTableColumn<EmployeeTotals>[] = [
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
    { id: 'days', label: 'Days', render: (row) => row.days },
    { id: 'shifts', label: 'Shifts', render: (row) => row.shifts },
    { id: 'break', label: 'Break', render: (row) => duration(row.breaks) },
    { id: 'regular', label: 'Regular', render: (row) => duration(row.regular) },
    { id: 'overtime', label: 'Overtime', render: (row) => duration(row.overtime) },
    {
      id: 'total',
      label: 'Total',
      cellSx: { fontWeight: 600 },
      // The whole time on the clock: Break + Regular + Overtime, so the row adds up across.
      render: (row) => duration(row.total + row.breaks),
    },
  ];

  return (
    <Box component="section" aria-label="Hours by employee" sx={tableSectionSx}>
      <DataTable
        fillHeight
        columns={columns}
        rows={paging.paged}
        loading={loading}
        getRowKey={(row) => row.employee.uuid}
        onRowClick={onSelect && ((row) => onSelect(row.employee.uuid))}
        minWidth={isBelowSm ? 0 : 800}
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
