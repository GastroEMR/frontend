import { Box, Typography } from '@mui/material';
import { formatDate, formatTime } from '../../../../lib/formatters';
import { duration } from '../../../navbar/components/navbar/time-clock-math';
import { EMPTY_CELL, shiftTypeLabel } from '../../constants/time-report-constants/time-report-constants';
import {
  SOURCE_COLUMNS,
  summaryTiles,
  type EmployeeTotals,
  type ReportRow,
  type Totals,
} from '../../hooks/time-report-hooks/time-report-math';
import { printSheetSx, printTableSx } from '../../../../components/common';
import { PrintSheetPreview, useDefaultPrintConfiguration, usePrintPaper } from '../../../settings';
import { useSettingsPracticeProfilesList } from '../../../../sdk/settings-practice-profiles';
import { printTotalsSx } from './time-report-styles';

interface Props {
  rows: ReportRow[];
  byEmployee: EmployeeTotals[];
  totals: Totals;
  employeeName?: string;
  rangeLabel: string;
}

/**
 * What actually goes on paper.
 *
 * Printing the live page gave a clipped result: the tables scroll inside fixed
 * cards, columns are hidden by viewport, and only the current page of rows is
 * mounted. This is a plain, unclipped document of the whole filtered report —
 * hidden on screen, the only thing visible in print (`time-report-styles`).
 *
 * Under the practice's default letterhead, the same way the count sheet and a
 * note template do: a time report is payroll evidence that leaves the building,
 * and a page carrying no practice identity is one nobody can place. No
 * letterhead configured yet gives the bare sheet this printed before.
 */
export default function TimeReportPrintSheet({
  rows,
  byEmployee,
  totals,
  employeeName,
  rangeLabel,
}: Props) {
  const { config } = useDefaultPrintConfiguration();
  usePrintPaper(config);
  // Named on the page itself, not only through a letterhead the practice may not have set up (AC10).
  const practiceName = useSettingsPracticeProfilesList().data?.data[0]?.name;
  const summary = summaryTiles(totals);

  const body = (
    <>
      {practiceName && <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{practiceName}</Typography>}
      <Typography component="h1" sx={{ fontSize: 18, fontWeight: 700 }}>
        Time Report
      </Typography>
      <Typography sx={{ fontSize: 12, mb: 0.5 }}>
        {employeeName ?? 'All employees'} · {rangeLabel}
      </Typography>
      <Typography sx={{ fontSize: 11, mb: 2 }}>
        Generated {formatDate(new Date().toISOString())}
      </Typography>

      <Box sx={printTotalsSx}>
        {summary.map(([label, value]) => (
          <Box key={label}>
            <Box component="span" sx={{ fontSize: 10, textTransform: 'uppercase' }}>
              {label}
            </Box>
            <Box sx={{ fontSize: 13, fontWeight: 600 }}>{value}</Box>
          </Box>
        ))}
      </Box>

      {byEmployee.length > 0 && (
        <>
          <Typography component="h2" sx={{ fontSize: 13, fontWeight: 700, mt: 2, mb: 0.5 }}>
            Hours by employee
          </Typography>
          <Box component="table" sx={printTableSx}>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Role</th>
                <th className="num">Days</th>
                <th className="num">Shifts</th>
                <th className="num">Break</th>
                <th className="num">Regular</th>
                <th className="num">Overtime</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {byEmployee.map((row) => (
                <tr key={row.employee.uuid}>
                  <td>{row.employee.full_name || EMPTY_CELL}</td>
                  <td>{row.employee.role || EMPTY_CELL}</td>
                  <td className="num">{row.days}</td>
                  <td className="num">{row.shifts}</td>
                  <td className="num">{duration(row.breaks)}</td>
                  <td className="num">{duration(row.regular)}</td>
                  <td className="num">
                    {duration(row.overtime)}
                  </td>
                  {/* Break + Regular + Overtime, the same Total the screen shows. */}
                  <td className="num">{duration(row.total + row.breaks)}</td>
                </tr>
              ))}
            </tbody>
          </Box>
        </>
      )}

      <Typography component="h2" sx={{ fontSize: 13, fontWeight: 700, mt: 2, mb: 0.5 }}>
        Time entry details
      </Typography>
      <Box component="table" sx={printTableSx}>
        <thead>
          <tr>
            <th>Date</th>
            <th>Employee</th>
            <th>Clock In</th>
            <th>Clock Out</th>
            <th className="num">Break</th>
            <th className="num">Total Hours</th>
            <th>Type</th>
            <th>Notes</th>
            {SOURCE_COLUMNS.map((column) => (
              <th key={column.id}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.shift.uuid}>
              <td>{formatDate(row.shift.start.toISOString())}</td>
              <td>{row.employee.full_name || EMPTY_CELL}</td>
              <td>{formatTime(row.shift.start.toISOString())}</td>
              <td>
                {row.shift.end ? formatTime(row.shift.end.toISOString()) : 'Not recorded'}
              </td>
              <td className="num">{duration(row.breaks)}</td>
              <td className="num">{duration(row.worked)}</td>
              <td>{shiftTypeLabel(row.shiftType)}</td>
              <td>{row.shift.notes || EMPTY_CELL}</td>
              {SOURCE_COLUMNS.map((column) => (
                <td key={column.id}>{column.value(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>
    </>
  );

  return (
    <Box sx={printSheetSx} aria-hidden>
      {config ? (
        <PrintSheetPreview config={config} asPage>
          {body}
        </PrintSheetPreview>
      ) : (
        body
      )}
    </Box>
  );
}
