import { useState } from 'react';
import { Box, Popover, Skeleton, Typography } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { keepPreviousData } from '@tanstack/react-query';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import {
  TileCarousel,
  CustomButton,
  CustomLabel,
  CustomSelect,
  DataTable,
  DatePickerField,
  Paginator,
  listFilterPanelBodySx,
  listFilterPanelFooterSx,
  listFilterPopoverPaperSx,
  type DataTableColumn,
} from '../../../components/common';
import { downloadCsv, toCsv, type CsvColumn } from '../../../lib/csv';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingAppointmentsCancellationsRetrieve } from '../../../sdk/scheduling-appointments';
import type { CancellationReportRow } from '../../../sdk/schemas';
import PermissionGate from '../../auth/components/permission-gate';
import { BUSINESS_FILTER_OPTIONS, matchesBusiness, DAY, MAX_RANGE_DAYS, PERIOD_OPTIONS, optionsFor, periodRange } from '../constants/report-period';
import {
  endOfYearArFilterGridSx,
  endOfYearArPageSx,
  endOfYearArSummaryItemSx,
  endOfYearArSummaryLabelSx,
  endOfYearArSummarySx,
  endOfYearArSummaryValueSx,
  endOfYearArTableSx,
  endOfYearArTitleSx,
} from './end-of-year-ar-table-styles';
import AppointmentCancellationPrintSheet from './appointment-cancellation-print-sheet';
import { printReport } from '../hooks/use-print-all';
import ReportHeaderActions from './report-header-actions';
import FilterBadge from './filter-badge';
import { countApplied } from './filter-count';

const GROUP_BY_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'provider', label: 'Provider' },
  { value: 'location', label: 'Location' },
  { value: 'activity', label: 'Activity' },
];
const dateControlSx = { width: 170, flexShrink: 0 };
const periodControlSx = { width: 142, flexShrink: 0 };
const businessControlSx = { width: 160, flexShrink: 0 };
const cancellationTableSx = {
  '& .MuiTableHead-root tr:first-of-type .MuiTableCell-root:first-of-type': {
    borderRight: 0,
  },
};
const TIMEZONE = detectTimezone();

interface CancellationFilters {
  provider: string;
  location: string;
  cancelledBy: string;
  groupBy: string;
}

const DEFAULT_FILTERS: CancellationFilters = {
  provider: 'all',
  location: 'all',
  cancelledBy: 'all',
  groupBy: 'none',
};

/** Who cancelled, as the column and the "Cancelled by" filter read it; a no-show was nobody's doing. */
const cancelledBy = (row: CancellationReportRow) =>
  row.status_code === 'no_show' ? '—' : row.cancelled_by_patient ? 'Patient' : row.cancelled_by_name || '—';

const COLUMNS: DataTableColumn<CancellationReportRow>[] = [
  { id: 'appointment-date-time', label: 'Appt Date/Time', render: (row) => formatDateTime(row.start_datetime) },
  { id: 'cancel-date-time', label: 'Cancel Date/Time', render: (row) => formatDateTime(row.cancelled_at) },
  {
    id: 'patient-phone',
    label: 'Patient / Phone',
    render: (row) => [row.patient.name, row.patient.phone].filter(Boolean).join(' · '),
  },
  { id: 'mrn', label: 'MRN', render: (row) => row.patient.mrn },
  { id: 'chief-complaint', label: 'Chief Complaint', render: (row) => row.reason || '—' },
  { id: 'provider', label: 'Provider', render: (row) => row.provider_name },
  { id: 'location', label: 'Location', render: (row) => row.location_name || '—' },
  { id: 'activity', label: 'Activity', render: (row) => row.activity || '—' },
  {
    id: 'cancellation-reason',
    label: 'Cancellation Reason',
    render: (row) => (row.status_code === 'no_show' ? 'No-show' : row.cancellation_reason || '—'),
  },
  { id: 'cancelled-by', label: 'Cancelled By', render: cancelledBy },
];

const CSV_COLUMNS: CsvColumn<CancellationReportRow>[] = COLUMNS.map((column) => ({
  header: String(column.label),
  value: (row) => column.render(row, 0) as string,
}));

const GROUP_KEY: Record<string, (row: CancellationReportRow) => string> = {
  provider: (row) => row.provider_name,
  location: (row) => row.location_name,
  activity: (row) => row.activity,
};

/**
 * Cancelled and no-show visits for the period. The server reads the period
 * (one request per range, `appointments/cancellations/`); business, provider,
 * location, who cancelled and grouping narrow the rows already here, so they
 * apply at once and the tiles, CSV and printout always agree with the table.
 */
export default function AppointmentCancellationReport() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [period, setPeriod] = useState('year');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [customEndDate, setCustomEndDate] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);

  const [from, to] = periodRange(period, selectedDate ?? dayjs(), customEndDate);
  const last = to.subtract(1, 'day');
  const report = useSchedulingAppointmentsCancellationsRetrieve(
    { date_from: from.format(DAY), date_to: last.format(DAY), timezone: TIMEZONE },
    // The last period's rows stay up while the next one loads, instead of the table blinking empty.
    { query: { placeholderData: keepPreviousData } },
  );
  const allRows = report.data?.data.results ?? [];
  const inBusiness = allRows.filter((row) => matchesBusiness(row, business));

  // Built from the period's rows, so every option matches at least one of them.
  const providerOptions = optionsFor('All Providers', inBusiness.map((row) => row.provider_name));
  const locationOptions = optionsFor('All Locations', inBusiness.map((row) => row.location_name));
  const userOptions = optionsFor('All Users', inBusiness.map(cancelledBy));

  const groupKey = GROUP_KEY[appliedFilters.groupBy];
  const filteredRows = inBusiness.filter((row) =>
    (appliedFilters.provider === 'all' || row.provider_name === appliedFilters.provider)
    && (appliedFilters.location === 'all' || row.location_name === appliedFilters.location)
    && (appliedFilters.cancelledBy === 'all' || cancelledBy(row) === appliedFilters.cancelledBy),
  );
  // Grouping keeps each provider's / location's / activity's rows together, newest first within it.
  if (groupKey) filteredRows.sort((a, b) => groupKey(a).localeCompare(groupKey(b)));
  const visibleRows = filteredRows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  const noShows = filteredRows.filter((row) => row.status_code === 'no_show').length;
  const cancellations = filteredRows.length - noShows;
  const patientCancelled = filteredRows.filter((row) => row.cancelled_by_patient).length;
  const summary: [string, string][] = [
    ['Cancellations', String(cancellations)],
    ['No-shows', String(noShows)],
    ['Patient cancelled', String(patientCancelled)],
    ['Practice cancelled', String(cancellations - patientCancelled)],
    ['Patients', String(new Set(filteredRows.map((row) => row.patient.uuid)).size)],
  ];
  const rangeLabel = `${from.format(DATE_FORMAT)} — ${last.format(DATE_FORMAT)}`;
  const filtered = business !== 'all'
    || (Object.keys(DEFAULT_FILTERS) as (keyof CancellationFilters)[])
      .some((key) => key !== 'groupBy' && appliedFilters[key] !== DEFAULT_FILTERS[key]);

  const openFilters = (event: React.MouseEvent<HTMLElement>) => {
    setDraftFilters(appliedFilters);
    setFilterAnchor(event.currentTarget);
  };
  const applyFilters = () => {
    setAppliedFilters(draftFilters);
    setPage(0);
    setFilterAnchor(null);
  };
  const changePeriod = (value: string) => {
    setPeriod(value);
    if (value === 'custom' && !customEndDate) setCustomEndDate(dayjs());
    setPage(0);
  };

  return (
    <Box sx={endOfYearArPageSx}>
      {/* Screen only: what prints is the sheet below, every row of the period. */}
      <TileCarousel component="section" aria-label="Appointment cancellation totals" sx={endOfYearArSummarySx(5)} data-no-print>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={periodControlSx}>
          <CustomSelect name="cancellation-period" ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => changePeriod(event.target.value)} />
        </Box>
        <Box sx={dateControlSx}>
          <DatePickerField value={selectedDate} onChange={(date) => { setSelectedDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label={period === 'custom' ? 'From' : 'Date'} />
        </Box>
        {period === 'custom' && (
          <Box sx={dateControlSx}>
            <DatePickerField value={customEndDate} minDate={selectedDate ?? undefined} maxDate={selectedDate?.add(MAX_RANGE_DAYS - 1, 'day')} onChange={(date) => { setCustomEndDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label="To" />
          </Box>
        )}
        <Box sx={businessControlSx}>
          <CustomSelect name="cancellation-business" ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_FILTER_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        <FilterBadge count={countApplied(appliedFilters, DEFAULT_FILTERS, ['groupBy'])}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label="Filter appointment cancellations" onClick={openFilters}>Filter</CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={filteredRows.length === 0} onClick={() => downloadCsv(`appointment-cancellations-${from.format(DAY)}-to-${last.format(DAY)}.csv`, toCsv(filteredRows, CSV_COLUMNS))}>Export CSV</CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label="Print appointment cancellation report" disabled={filteredRows.length === 0} onClick={() => void printReport('Appointment Cancellation')} />
      </ReportHeaderActions>
      <Box data-no-print sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <DataTable
          header={(
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1 }}>
              <Typography component="h2" sx={endOfYearArTitleSx}>Appointment Cancellation Report</Typography>
              {report.data?.data.truncated && (
                <Typography sx={{ fontSize: 12 }}>Showing the newest 5,000 — narrow the period to see the rest.</Typography>
              )}
            </Box>
          )}
          columns={COLUMNS}
          rows={visibleRows}
          getRowKey={(row) => row.uuid}
          ariaLabel="Appointment cancellation report table"
          minWidth={1600}
          fillHeight
          loading={report.isLoading}
          error={report.isError}
          filtered={filtered}
          footerWhenEmpty
          tableSx={[endOfYearArTableSx, cancellationTableSx]}
          footerSx={{ borderTop: 0 }}
          footer={(
            <Paginator
              showWhenEmpty
              page={page}
              totalPages={Math.ceil(filteredRows.length / rowsPerPage)}
              totalRecord={filteredRows.length}
              defaultSize={rowsPerPage}
              rowsPerPageOptions={[5, 10, 15, 20, 50, 100]}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              onRecordsPerPageChange={(size) => { setRowsPerPage(size); setPage(0); }}
            />
          )}
        />
      </Box>
      <AppointmentCancellationPrintSheet columns={COLUMNS} rows={filteredRows} summary={summary} rangeLabel={rangeLabel} />
      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { ...listFilterPopoverPaperSx, p: 0, width: 440 } } }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 560 }}>
          <Box sx={{ ...listFilterPanelBodySx, py: 1.5 }}>
            <Box sx={endOfYearArFilterGridSx}>
              <Box>
                <CustomLabel label="PROVIDER" />
                <CustomSelect name="cancellation-filter-provider" ariaLabel="Provider" placeholder="Select" value={draftFilters.provider} items={providerOptions} enableDeselect={false} searchable searchPlaceholder="Search providers" bgWhite fontSize="13px" onChange={(event) => setDraftFilters((current) => ({ ...current, provider: event.target.value }))} />
              </Box>
              <Box>
                <CustomLabel label="LOCATION" />
                <CustomSelect name="cancellation-filter-location" ariaLabel="Location" placeholder="Select" value={draftFilters.location} items={locationOptions} enableDeselect={false} searchable searchPlaceholder="Search locations" bgWhite fontSize="13px" onChange={(event) => setDraftFilters((current) => ({ ...current, location: event.target.value }))} />
              </Box>
              <Box>
                <CustomLabel label="CANCELLED BY" />
                <CustomSelect name="cancellation-filter-cancelled-by" ariaLabel="Cancelled by" placeholder="Select" value={draftFilters.cancelledBy} items={userOptions} enableDeselect={false} searchable searchPlaceholder="Search users" bgWhite fontSize="13px" onChange={(event) => setDraftFilters((current) => ({ ...current, cancelledBy: event.target.value }))} />
              </Box>
              <Box>
                <CustomLabel label="GROUP BY" />
                <CustomSelect name="cancellation-filter-group-by" ariaLabel="Group by" placeholder="Select" value={draftFilters.groupBy} items={GROUP_BY_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => setDraftFilters((current) => ({ ...current, groupBy: event.target.value }))} />
              </Box>
            </Box>
          </Box>
          <Box sx={listFilterPanelFooterSx}>
            <CustomButton variant="text" size="sm" onClick={() => setDraftFilters(DEFAULT_FILTERS)}>Clear</CustomButton>
            <CustomButton size="sm" onClick={applyFilters}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
