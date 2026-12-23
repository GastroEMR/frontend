import { Box, Typography } from '@mui/material';
import { printSheetSx, printTableSx, type DataTableColumn } from '../../../components/common';
import { formatDate } from '../../../lib/formatters';
import type { CancellationReportRow } from '../../../sdk/schemas';
import { useSettingsPracticeProfilesList } from '../../../sdk/settings-practice-profiles';
import { PrintSheetPreview, useDefaultPrintConfiguration, usePrintPaper } from '../../settings';
import { printTotalsSx } from './time-report-components/time-report-styles';

interface Props {
  columns: DataTableColumn<CancellationReportRow>[];
  rows: CancellationReportRow[];
  summary: [string, string][];
  rangeLabel: string;
}

/**
 * What goes on paper: every filtered row of the period, not the one page on
 * screen, as a plain table that wraps instead of scrolling sideways. Hidden on
 * screen; under the practice's default letterhead, like the Time Report's.
 */
export default function AppointmentCancellationPrintSheet({ columns, rows, summary, rangeLabel }: Props) {
  const { config } = useDefaultPrintConfiguration();
  usePrintPaper(config);
  const practiceName = useSettingsPracticeProfilesList().data?.data[0]?.name;

  const body = (
    <>
      {practiceName && <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{practiceName}</Typography>}
      <Typography component="h1" sx={{ fontSize: 18, fontWeight: 700 }}>
        Appointment Cancellation Report
      </Typography>
      <Typography sx={{ fontSize: 12, mb: 0.5 }}>{rangeLabel}</Typography>
      <Typography sx={{ fontSize: 11, mb: 2 }}>Generated {formatDate(new Date().toISOString())}</Typography>

      <Box sx={printTotalsSx}>
        {summary.map(([label, value]) => (
          <Box key={label}>
            <Box component="span" sx={{ fontSize: 10, textTransform: 'uppercase' }}>{label}</Box>
            <Box sx={{ fontSize: 13, fontWeight: 600 }}>{value}</Box>
          </Box>
        ))}
      </Box>

      <Box component="table" sx={printTableSx} style={{ marginTop: 16 }}>
        <thead>
          <tr>
            {columns.map((column) => <th key={column.id}>{column.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length}>No cancellations in this period.</td></tr>
          ) : rows.map((row) => (
            <tr key={row.uuid}>
              {columns.map((column) => <td key={column.id}>{column.render(row, 0)}</td>)}
            </tr>
          ))}
        </tbody>
      </Box>
    </>
  );

  return (
    <Box sx={printSheetSx} aria-hidden>
      {config ? <PrintSheetPreview config={config} asPage>{body}</PrintSheetPreview> : body}
    </Box>
  );
}
