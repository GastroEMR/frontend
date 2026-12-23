import { Box, Typography } from '@mui/material';
import { DataTable, type DataTableColumn } from '../../../../components/common';
import type { TimeExceptionPattern } from '../../../../sdk/schemas';
import SettingsToneChip from '../../../settings/components/settings-tone-chip';
import { EMPTY_CELL, PATTERN_COUNTS } from '../../constants/time-report-constants/time-report-constants';
import { employeeCellSx, tableSectionSx } from './time-report-styles';

interface Props {
  rows: TimeExceptionPattern[];
  loading: boolean;
  filtered: boolean;
}

/**
 * Repeated patterns (change request #38): each employee's exception counts over the chosen range, closed ones
 * included, with "Repeated" on a count of 3 or more (the server's `REPEATED_AT`).
 */
export default function TimeExceptionPatternsTable({ rows, loading, filtered }: Props) {
  const columns: DataTableColumn<TimeExceptionPattern>[] = [
    {
      id: 'employee',
      label: 'Employee',
      render: (row) => <Typography sx={employeeCellSx}>{row.employee.full_name || EMPTY_CELL}</Typography>,
    },
    ...PATTERN_COUNTS.map(({ key, label }) => ({
      id: key,
      label,
      render: (row: TimeExceptionPattern) => (
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <span>{row[key]}</span>
          {row.repeated.includes(key) && <SettingsToneChip label="Repeated" tone="negative" outlined />}
        </Box>
      ),
    })),
  ];

  return (
    <Box component="section" aria-label="Repeated patterns" sx={tableSectionSx}>
      <DataTable
        fillHeight
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.employee.uuid}
        loading={loading}
        filtered={filtered}
        minWidth={640}
      />
    </Box>
  );
}
