import { useState } from 'react';
import { Box, Checkbox, FormControlLabel, Popover, Skeleton, Typography } from '@mui/material';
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
import { detectTimezone } from '../../../lib/timezones';
import { useBillingReportsPatientByCarrierRetrieve } from '../../../sdk/billing-reports';
import type { BillingReportsPatientByCarrierRetrieveBusiness, PatientByCarrierRow } from '../../../sdk/schemas';
import PermissionGate from '../../auth/components/permission-gate';
import { BUSINESS_OPTIONS, DAY, MAX_RANGE_DAYS, PERIOD_OPTIONS, periodRange } from '../constants/report-period';
import {
  endOfYearArPageSx,
  endOfYearArSummaryItemSx,
  endOfYearArSummaryLabelSx,
  endOfYearArSummarySx,
  endOfYearArSummaryValueSx,
  endOfYearArFilterGridSx,
  endOfYearArTitleSx,
  endOfYearArTotalRowSx,
} from './end-of-year-ar-table-styles';
import ReportHeaderActions from './report-header-actions';
import { usePrintAll } from '../hooks/use-print-all';
import FilterBadge from './filter-badge';
import { countApplied } from './filter-count';
import { DATE_FORMAT } from '../../../lib/formatters';

const TOTAL_KEY = 'total';
const TIMEZONE = detectTimezone();

const columns: DataTableColumn<PatientByCarrierRow>[] = [
  { id: 'carrier', label: 'Carrier', render: (row) => row.carrier },
  { id: 'patients', label: 'Patients', render: (row) => row.patients.toLocaleString() },
  { id: 'percentage', label: '%', render: (row) => `${row.percentage}%` },
];
const CSV_COLUMNS: CsvColumn<PatientByCarrierRow>[] = [
  { header: 'Carrier', value: (row) => row.carrier },
  { header: 'Patients', value: (row) => String(row.patients) },
  { header: '%', value: (row) => `${row.percentage}%` },
];

interface PatientByCarrierFilters {
  carrier: string;
  primaryInsuranceOnly: boolean;
}
const DEFAULT_FILTERS: PatientByCarrierFilters = { carrier: 'all', primaryInsuranceOnly: false };

const controlSx = { width: 170, flexShrink: 0 };
const periodControlSx = { width: 142, flexShrink: 0 };
const businessControlSx = { width: 160, flexShrink: 0 };

/**
 * Patients seen in the period, by the carriers they hold (`billing/reports/patient-by-carrier/`).
 * Period, business and "primary only" go to the server; the carrier filter narrows the rows here.
 */
export default function PatientByCarrierTable() {
  const [period, setPeriod] = useState('year');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [customEndDate, setCustomEndDate] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll('Patient by Carrier');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);

  const [from, to] = periodRange(period, selectedDate ?? dayjs(), customEndDate);
  const last = to.subtract(1, 'day');
  const report = useBillingReportsPatientByCarrierRetrieve(
    {
      date_from: from.format(DAY),
      date_to: last.format(DAY),
      timezone: TIMEZONE,
      ...(business !== 'all' ? { business: business as BillingReportsPatientByCarrierRetrieveBusiness } : {}),
      ...(appliedFilters.primaryInsuranceOnly ? { primary_only: true } : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );
  const data = report.data?.data;
  const allRows = data?.results ?? [];
  const carrierOptions = [{ value: 'all', label: 'All Carriers' }, ...allRows.map((row) => ({ value: row.key, label: row.carrier }))];
  const filteredRows = allRows.filter((row) => appliedFilters.carrier === 'all' || row.key === appliedFilters.carrier);
  const totalPatients = filteredRows.reduce((sum, row) => sum + row.patients, 0);
  const totalRow: PatientByCarrierRow = {
    key: TOTAL_KEY,
    carrier: 'Total',
    phone: '',
    patients: totalPatients,
    // From the counts, not Σ of the rounded row percentages (which reads 99.99%).
    percentage: data?.total ? ((totalPatients * 100) / data.total).toFixed(2) : '0.00',
  };
  const visibleRows = printing ? filteredRows : filteredRows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  const rows = filteredRows.length ? [...visibleRows, totalRow] : [];
  const summary: [string, number | undefined][] = [
    ['Patients', data?.summary.patients],
    ['Primary insurance', data?.summary.primary],
    ['Secondary insurance', data?.summary.secondary],
    ['Self-pay', data?.summary.self_pay],
    ['Carriers', data?.summary.carriers],
  ];
  const filtered = business !== 'all' || appliedFilters.carrier !== 'all' || appliedFilters.primaryInsuranceOnly;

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
      <TileCarousel component="section" aria-label="Patient by Carrier summary" sx={endOfYearArSummarySx()}>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value === undefined ? '—' : value.toLocaleString()}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={periodControlSx}>
          <CustomSelect name="patient-carrier-period" ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => changePeriod(event.target.value)} />
        </Box>
        <Box sx={controlSx}>
          <DatePickerField value={selectedDate} onChange={(date) => { setSelectedDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label={period === 'custom' ? 'From' : 'Date'} />
        </Box>
        {period === 'custom' && (
          <Box sx={controlSx}>
            <DatePickerField value={customEndDate} minDate={selectedDate ?? undefined} maxDate={selectedDate?.add(MAX_RANGE_DAYS - 1, 'day')} onChange={(date) => { setCustomEndDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label="To" />
          </Box>
        )}
        <Box sx={businessControlSx}>
          <CustomSelect name="patient-carrier-business" ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        <FilterBadge count={countApplied(appliedFilters, DEFAULT_FILTERS)}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label="Filter Patient by Carrier" onClick={openFilters}>
            Filter
          </CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={filteredRows.length === 0} onClick={() => downloadCsv(`patient-by-carrier-${from.format(DAY)}-to-${last.format(DAY)}.csv`, toCsv([...filteredRows, totalRow], CSV_COLUMNS))}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label="Print Patient by Carrier" disabled={filteredRows.length === 0} onClick={printAll} />
      </ReportHeaderActions>
      <DataTable
        header={<Typography component="h2" sx={endOfYearArTitleSx}>Patient by Carrier</Typography>}
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.key}
        ariaLabel="Patient by Carrier report"
        minWidth={760}
        fillHeight
        loading={report.isLoading}
        error={report.isError}
        filtered={filtered}
        rowSx={(row) => (row.key === TOTAL_KEY ? endOfYearArTotalRowSx : undefined)}
        footerWhenEmpty={false}
        footer={
          <Paginator
            page={page}
            totalPages={Math.ceil(filteredRows.length / rowsPerPage)}
            totalRecord={filteredRows.length}
            defaultSize={rowsPerPage}
            rowsPerPageOptions={[5, 10, 15, 20, 50, 100]}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRecordsPerPageChange={(size) => { setRowsPerPage(size); setPage(0); }}
          />
        }
      />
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
                <CustomLabel label="CARRIER" />
                <CustomSelect name="patient-carrier-filter-carrier" ariaLabel="Carrier" placeholder="Select" value={draftFilters.carrier} items={carrierOptions} enableDeselect={false} searchable searchPlaceholder="Search carriers" bgWhite fontSize="13px" onChange={(event) => setDraftFilters((current) => ({ ...current, carrier: event.target.value }))} />
              </Box>
            </Box>
            <FormControlLabel
              label="Primary Insurance Only"
              control={<Checkbox size="small" checked={draftFilters.primaryInsuranceOnly} onChange={(event) => setDraftFilters((current) => ({ ...current, primaryInsuranceOnly: event.target.checked }))} />}
              sx={{ mt: 1, '& .MuiFormControlLabel-label': { fontSize: 13 } }}
            />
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
