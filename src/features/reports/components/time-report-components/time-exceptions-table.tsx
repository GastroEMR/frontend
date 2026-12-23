import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import { DataTable, Paginator, TruncatedText, type DataTableColumn } from '../../../../components/common';
import { formatDateTime, formatTime } from '../../../../lib/formatters';
import type { TimeException } from '../../../../sdk/schemas';
import SettingsToneChip from '../../../settings/components/settings-tone-chip';
import {
  EMPTY_CELL,
  exceptionKind,
} from '../../constants/time-report-constants/time-report-constants';
import { employeeCellSx, employeeRoleSx, tableSectionSx } from './time-report-styles';

interface Props {
  rows: TimeException[];
  loading: boolean;
  error: boolean;
  filtered: boolean;
  paging: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
  };
}

/** When it happened: an idle period runs from the last activity to when activity resumed. */
const whenOf = (row: TimeException) =>
  row.ended_at ? `${formatDateTime(row.started_at)} – ${formatTime(row.ended_at)}` : formatDateTime(row.started_at);

/** The review queue (change requests #37 / #41): who, what and when. */
export default function TimeExceptionsTable({ rows, loading, error, filtered, paging }: Props) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<TimeException>[] = [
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
    {
      id: 'kind',
      label: 'Type',
      render: (row) => {
        const kind = exceptionKind(row.kind);
        return <SettingsToneChip label={kind?.label ?? row.kind} tone={kind?.tone ?? 'neutral'} />;
      },
    },
    { id: 'when', label: 'When', render: whenOf },
    { id: 'detail', label: 'Details', render: (row) => (row.detail ? <TruncatedText text={row.detail} /> : EMPTY_CELL) },
  ];

  return (
    <Box component="section" aria-label="Time exceptions" sx={tableSectionSx}>
      <DataTable
        fillHeight
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.uuid}
        loading={loading}
        error={error}
        filtered={filtered}
        minWidth={isBelowSm ? 0 : 900}
        footer={
          <Paginator
            page={paging.page}
            totalPages={paging.totalPages}
            totalRecord={paging.total}
            defaultSize={paging.pageSize}
            onPageChange={(_event, next) => paging.onPageChange(next)}
            onRecordsPerPageChange={paging.onPageSizeChange}
          />
        }
      />
    </Box>
  );
}
