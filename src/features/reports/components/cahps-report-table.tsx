import { useState } from 'react';
import { Box, Skeleton, Typography, type SxProps, type Theme } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { TileCarousel, CustomButton, CustomSelect, DataTable, DatePickerField, Paginator, type DataTableColumn } from '../../../components/common';
import { getApiErrorMessage } from '../../../api/error-message';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { downloadCsv, toCsv, type CsvColumn } from '../../../lib/csv';
import { languageName } from '../../../lib/demographics';
import { DATE_FORMAT, DATETIME_FORMAT, formatDate } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import {
  getEncountersProcedureCahpsRetrieveQueryKey,
  useEncountersProcedureCahpsRetrieve,
  useEncountersProcedureCahpsSentCreate,
} from '../../../sdk/reports-cahps';
import type { CahpsExcluded, CahpsRow } from '../../../sdk/schemas';
import PermissionGate from '../../auth/components/permission-gate';
import { DAY, periodRange } from '../constants/report-period';
import {
  endOfYearArPageSx,
  endOfYearArSummaryItemSx,
  endOfYearArSummaryLabelSx,
  endOfYearArSummarySx,
  endOfYearArSummaryValueSx,
  endOfYearArTableSx,
  endOfYearArTitleSx,
} from './end-of-year-ar-table-styles';
import ReportHeaderActions from './report-header-actions';
import { usePrintAll } from '../hooks/use-print-all';

const TIMEZONE = detectTimezone();
// The requirements ask for a calendar month or a week.
const PERIOD_OPTIONS = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
];
const VIEW_OPTIONS = [
  { value: 'included', label: 'Eligible patients' },
  { value: 'excluded', label: 'Excluded patients' },
];
/** The file's columns, in the server's order (`cahps.COLUMNS`) — the headers come from the server with the rows. */
const FILE_KEYS: (keyof CahpsRow)[] = [
  'first_name', 'middle_initial', 'last_name', 'date_of_birth', 'gender', 'mrn', 'visit_id', 'address1', 'address2',
  'city', 'state', 'zip', 'phone', 'mobile_phone', 'email', 'language', 'procedure_date', 'start_time', 'discharge_date',
  'discharge_status', 'cpt_codes', 'description', 'provider_name', 'location_name', 'ccn',
];
/** How the screen — and the CSV, which holds the same values — reads: dates `MM-DD-YYYY`, codes comma-separated. */
const SCREEN_VALUE: Partial<Record<keyof CahpsRow, (value: string) => string>> = {
  date_of_birth: (value) => value.replaceAll('/', '-'),
  procedure_date: (value) => value.replaceAll('/', '-'),
  discharge_date: (value) => value.replaceAll('/', '-'),
  language: (value) => languageName(value),
  cpt_codes: (value) => value.split('|').map((code) => code.trim()).filter(Boolean).join(', '),
};
/** One line per procedure, led by its code so each description visibly starts there (the file lists them in code order). */
const describe = (row: CahpsRow) => {
  const codes = row.cpt_codes.split('|').map((code) => code.trim());
  return row.description.split('|').map((text, index) => (text.trim() ? `${codes[index]} – ${text.trim()}` : '')).filter(Boolean).join('\n');
};
/** Fixed widths so a long description wraps instead of stretching the table. */
const SCREEN_WIDTH: Partial<Record<keyof CahpsRow, number>> = { cpt_codes: 200, description: 360 };
const wrapSx = (width: number) => ({ whiteSpace: 'pre-line !important', wordBreak: 'break-word', minWidth: width, maxWidth: width });
const EXCLUDED_COLUMNS: DataTableColumn<CahpsExcluded>[] = [
  { id: 'patient', label: 'Patient', render: (row) => row.patient_name },
  { id: 'mrn', label: 'MRN', render: (row) => row.mrn },
  { id: 'procedure-date', label: 'Procedure Date', render: (row) => formatDate(row.procedure_date) },
  { id: 'reason', label: 'Reason', render: (row) => row.reason },
];
const leftAlignSx = {
  '& .MuiTableHead-root tr:first-of-type .MuiTableCell-root, & .MuiTableBody-root .MuiTableCell-root': { textAlign: 'left', whiteSpace: 'nowrap' },
};
/**
 * Each file column's share of a landscape page (KAN-2657), sized so its longest header word and a usual value sit
 * on one line: a date or a ZIP whole, the visit id on three lines, the rest for the descriptions. Normalised to 100%.
 */
const PRINT_SHARE: Record<string, number> = {
  first_name: 34, middle_initial: 30, last_name: 30, date_of_birth: 42, gender: 30, mrn: 30, visit_id: 52, address1: 40,
  address2: 34, city: 36, state: 38, zip: 42, phone: 33, mobile_phone: 36, email: 60, language: 39, procedure_date: 42,
  start_time: 40, discharge_date: 42, discharge_status: 40, cpt_codes: 49, description: 92, provider_name: 36, location_name: 42, ccn: 20,
};
const PRINT_TOTAL = Object.values(PRINT_SHARE).reduce((sum, share) => sum + share, 0);
const printWidth = (key: string) => `${((PRINT_SHARE[key] ?? 4) / PRINT_TOTAL) * 100}% !important`;
/** The body cells of these file columns, by their place in the row (the shared print rule is two classes deep, so a cell's own `sx` cannot outrank it). */
const printCells = (...keys: (keyof CahpsRow)[]) => keys.map((key) => `& .MuiTableBody-root .MuiTableCell-root:nth-of-type(${FILE_KEYS.indexOf(key) + 1})`).join(', ');
/** The paper's margin for this report: narrower than the browser's default, for the 25 columns. */
const PRINT_MARGIN = '0.3in';
/**
 * The vendor file on paper: 25 columns across one landscape page. A fixed layout holds every column to its share
 * (`PRINT_SHARE`) instead of letting the two wrapped columns keep their screen widths and squeeze the rest; text
 * wraps between words, and only a word longer than its column (the visit id, a long email) is broken. Dates stay
 * on one line, each procedure's description starts its own, and a patient's row is never cut by a page break.
 */
const filePrintSx = {
  '@media print': {
    tableLayout: 'fixed !important',
    width: '100% !important',
    '& .MuiTableHead-root .MuiTableCell-root, & .MuiTableBody-root .MuiTableCell-root': {
      fontSize: '6.5px !important', lineHeight: '1.35 !important', padding: '3px 2px !important', verticalAlign: 'top',
      minWidth: '0 !important', maxWidth: 'none !important', overflowWrap: 'break-word', wordBreak: 'normal',
    },
    '& .MuiTableHead-root .MuiTableCell-root': { fontWeight: '600 !important', verticalAlign: 'bottom' },
    [printCells('date_of_birth', 'procedure_date', 'discharge_date', 'zip')]: { whiteSpace: 'nowrap !important' },
    [printCells('description')]: { whiteSpace: 'pre-line !important' },
    '& .MuiTableRow-root': { breakInside: 'avoid', pageBreakInside: 'avoid' },
  },
};

/**
 * The OAS CAHPS file the ASC sends its survey vendor (`encounters/procedure/cahps/`): every procedure visit in the
 * month or week, the eligible ones in the vendor's columns and the rest with the rule that left them out. Export CSV
 * downloads the file and records the visits as sent — exporting the same period again replaces that record, so a
 * corrected rerun is just another export, and the five-month lookback reads it.
 */
export default function CahpsReportTable() {
  const queryClient = useQueryClient();
  const { showSuccess, showError, snackbar } = useSnackbar();
  const [period, setPeriod] = useState('month');
  const [date, setDate] = useState<Dayjs | null>(dayjs());
  const [view, setView] = useState('included');
  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll('CAHPS Report', PRINT_MARGIN);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const [from, to] = periodRange(period, date ?? dayjs(), null);
  const last = to.subtract(1, 'day');
  const params = { date_from: from.format(DAY), date_to: last.format(DAY), timezone: TIMEZONE };
  const report = useEncountersProcedureCahpsRetrieve(params, { query: { placeholderData: keepPreviousData } });
  const data = report.data?.data;
  const included = data?.results ?? [];
  const excluded = data?.excluded ?? [];
  const headers = data?.columns ?? [];

  // One reading per column, so the file holds exactly what the screen shows.
  const shown = (key: keyof CahpsRow, row: CahpsRow) => (key === 'description' ? describe(row) : SCREEN_VALUE[key]?.(String(row[key] ?? '')) ?? String(row[key] ?? ''));
  const fileCells = FILE_KEYS.map((key, index) => ({ key, label: headers[index] ?? key, value: (row: CahpsRow) => shown(key, row) }));
  const fileColumns: DataTableColumn<CahpsRow>[] = fileCells.map((cell) => ({
    id: cell.label,
    label: cell.label,
    width: SCREEN_WIDTH[cell.key],
    cellSx: SCREEN_WIDTH[cell.key] ? wrapSx(SCREEN_WIDTH[cell.key]!) : undefined,
    headSx: { ...(SCREEN_WIDTH[cell.key] ? { minWidth: SCREEN_WIDTH[cell.key] } : {}), '@media print': { width: printWidth(cell.key) } },
    render: (row) => cell.value(row) || '—',
  }));
  const csvColumns: CsvColumn<CahpsRow>[] = fileCells.map((cell) => ({ header: cell.label, value: (row) => cell.value(row) || '—' }));

  const markSent = useEncountersProcedureCahpsSentCreate({
    mutation: {
      onSuccess: (result) => {
        void queryClient.invalidateQueries({ queryKey: getEncountersProcedureCahpsRetrieveQueryKey(params) });
        showSuccess(`CAHPS file exported — ${result.data.recorded} patients recorded as sent.`);
      },
      onError: (error: unknown) => showError(getApiErrorMessage(error, 'The file downloaded, but it could not be recorded as sent.')),
    },
  });
  const exportFile = () => {
    if (view === 'excluded') {
      // Not the vendor file: nothing is sent, so nothing is recorded as sent.
      const cols: CsvColumn<CahpsExcluded>[] = [
        { header: 'Patient', value: (row) => row.patient_name }, { header: 'MRN', value: (row) => row.mrn },
        { header: 'Procedure Date', value: (row) => formatDate(row.procedure_date) }, { header: 'Reason', value: (row) => row.reason },
      ];
      downloadCsv(`oas-cahps-excluded-${params.date_from}-to-${params.date_to}.csv`, toCsv(excluded, cols));
      return;
    }
    downloadCsv(`oas-cahps-${params.date_from}-to-${params.date_to}.csv`, toCsv(included, csvColumns));
    markSent.mutate({ data: { date_from: params.date_from, date_to: params.date_to } });
  };

  const rows = view === 'included' ? included : excluded;
  const summary: [string, string][] = [
    ['Eligible patients', included.length.toLocaleString()],
    ['Excluded', excluded.length.toLocaleString()],
    ['No email', included.filter((row) => !row.email).length.toLocaleString()],
    ['No phone', included.filter((row) => !row.phone && !row.mobile_phone).length.toLocaleString()],
    ['Last exported', data?.sent_at ? dayjs(data.sent_at).format(DATETIME_FORMAT) : 'Not exported'],
  ];
  const periodLabel = period === 'month' ? from.format('MMMM YYYY') : `${from.format(DATE_FORMAT)} – ${last.format(DATE_FORMAT)}`;
  const shared = {
    getRowKey: (row: { key: string }) => row.key,
    ariaLabel: 'CAHPS Report table',
    fillHeight: true,
    loading: report.isLoading,
    error: report.isError,
    footerWhenEmpty: true,
    tableSx: (view === 'included' ? [endOfYearArTableSx, leftAlignSx, filePrintSx] : [endOfYearArTableSx, leftAlignSx]) as SxProps<Theme>,
    header: <Typography component="h2" sx={endOfYearArTitleSx}>OAS CAHPS — {periodLabel}</Typography>,
    footer: (
      <Paginator
        showWhenEmpty
        page={page}
        totalPages={Math.ceil(rows.length / rowsPerPage)}
        totalRecord={rows.length}
        defaultSize={rowsPerPage}
        rowsPerPageOptions={[10, 15, 25, 50]}
        onPageChange={(_, next) => setPage(next)}
        onRecordsPerPageChange={(size) => { setRowsPerPage(size); setPage(0); }}
      />
    ),
  };
  const pageOf = <T,>(list: T[]) => printing ? list : list.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  return (
    <Box sx={endOfYearArPageSx}>
      <TileCarousel component="section" aria-label="CAHPS totals" sx={endOfYearArSummarySx(summary.length)}>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={{ width: 142, flexShrink: 0 }}>
          <CustomSelect name="cahps-period" ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setPeriod(event.target.value); setPage(0); }} />
        </Box>
        <Box sx={{ width: 170, flexShrink: 0 }}>
          <DatePickerField value={date} onChange={(next) => { setDate(next); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label="Date" />
        </Box>
        <Box sx={{ width: 180, flexShrink: 0 }}>
          <CustomSelect name="cahps-view" ariaLabel="Show" placeholder="Select" value={view} items={VIEW_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setView(event.target.value); setPage(0); }} />
        </Box>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={rows.length === 0 || markSent.isPending} onClick={exportFile}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label="Print CAHPS Report" disabled={rows.length === 0} onClick={printAll} />
      </ReportHeaderActions>
      {/* No box of its own (`contents`), so the table still fills the page; on paper the card's border comes off, as a
          border round rows that move to the next page is drawn across the table. */}
      <Box sx={{ display: 'contents', '@media print': { '& > *': { border: '0 !important', borderRadius: '0 !important' } } }}>
        {view === 'included'
          ? <DataTable<CahpsRow> {...shared} columns={fileColumns} rows={pageOf(included)} minWidth={3200} />
          : <DataTable<CahpsExcluded> {...shared} columns={EXCLUDED_COLUMNS} rows={pageOf(excluded)} minWidth={900} />}
      </Box>
      {snackbar}
    </Box>
  );
}
