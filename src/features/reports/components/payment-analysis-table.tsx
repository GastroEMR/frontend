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
import { DATE_FORMAT, formatDate, formatMoney } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import { useBillingReportsPaymentAnalysisRetrieve } from '../../../sdk/billing-reports';
import type { PaymentAnalysisRow } from '../../../sdk/schemas';
import PermissionGate from '../../auth/components/permission-gate';
import { BUSINESS_FILTER_OPTIONS, matchesBusiness, DAY, MAX_RANGE_DAYS, PERIOD_OPTIONS, optionsFor, periodRange } from '../constants/report-period';
import {
  endOfYearArFilterGridSx,
  endOfYearArPageSx,
  endOfYearArSummaryItemSx,
  endOfYearArSummaryLabelSx,
  endOfYearArSummarySx,
  endOfYearArSummaryValueSx,
  endOfYearArTitleSx,
} from './end-of-year-ar-table-styles';
import ReportHeaderActions from './report-header-actions';
import { usePrintAll } from '../hooks/use-print-all';
import FilterBadge from './filter-badge';
import { countApplied } from './filter-count';

const TIMEZONE = detectTimezone();
const cpt = (row: PaymentAnalysisRow) => row.cpt_codes.filter(Boolean).join(', ');
const dash = (value: string) => value || '—';

const columns: DataTableColumn<PaymentAnalysisRow>[] = [
  { id: 'date', label: 'Date', render: (row) => formatDate(row.date) },
  { id: 'patients', label: 'Patients', render: (row) => row.patient.name },
  { id: 'mrn', label: 'MRN', render: (row) => row.patient.mrn },
  { id: 'service-date', label: 'Service Date', render: (row) => formatDate(row.service_date) },
  { id: 'cpt-code', label: 'CPT Code', render: (row) => dash(cpt(row)) },
  { id: 'performing-provider', label: 'Performing Provider', render: (row) => dash(row.performing_provider) },
  { id: 'billing-provider', label: 'Billing Provider', render: (row) => dash(row.billing_provider) },
  { id: 'carrier', label: 'Carrier', render: (row) => row.carrier },
  { id: 'location', label: 'Location', render: (row) => dash(row.location) },
  { id: 'referring-physician', label: 'Referring Physician', render: (row) => dash(row.referring_physician) },
  { id: 'reference', label: 'Reference', render: (row) => dash(row.reference) },
  { id: 'payment-code', label: 'Pmt Code', render: (row) => row.payment_code },
  { id: 'amount', label: 'Amount', render: (row) => formatMoney(Number(row.amount)) },
];
const CSV_COLUMNS: CsvColumn<PaymentAnalysisRow>[] = [
  { header: 'Date', value: (row) => row.date },
  { header: 'Patients', value: (row) => row.patient.name },
  { header: 'MRN', value: (row) => row.patient.mrn },
  { header: 'Service Date', value: (row) => row.service_date ?? '' },
  { header: 'CPT Code', value: cpt },
  { header: 'Performing Provider', value: (row) => row.performing_provider },
  { header: 'Billing Provider', value: (row) => row.billing_provider },
  { header: 'Carrier', value: (row) => row.carrier },
  { header: 'Location', value: (row) => row.location },
  { header: 'Referring Physician', value: (row) => row.referring_physician },
  { header: 'Reference', value: (row) => row.reference },
  { header: 'Pmt Code', value: (row) => row.payment_code },
  { header: 'Amount', value: (row) => row.amount },
];

const BILL_TYPE_OPTIONS = [
  { value: 'all', label: 'All Bill Types' },
  { value: 'professional', label: 'Professional' },
  { value: 'facility', label: 'Facility' },
];
const GROUP_BY_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'billing-provider', label: 'Billing Provider' },
  { value: 'carrier', label: 'Carrier' },
  { value: 'location', label: 'Location' },
  { value: 'cpt-code', label: 'CPT Code' },
];
const GROUP_KEY: Record<string, (row: PaymentAnalysisRow) => string> = {
  'billing-provider': (row) => row.billing_provider,
  carrier: (row) => row.carrier,
  location: (row) => row.location,
  'cpt-code': cpt,
};

type PaymentFilterKey = 'performingProvider' | 'location' | 'cptCode' | 'carrier' | 'billType' | 'group';
type PaymentFilters = Record<PaymentFilterKey, string>;
const DEFAULT_FILTERS: PaymentFilters = {
  performingProvider: 'all',
  location: 'all',
  cptCode: 'all',
  carrier: 'all',
  billType: 'all',
  group: 'none',
};

const DATE_CONTROL_SX = { width: 170, flexShrink: 0 };
const PERIOD_CONTROL_SX = { width: 142, flexShrink: 0 };
const BUSINESS_CONTROL_SX = { width: 160, flexShrink: 0 };

/**
 * Every payment in the period — posted ERA lines and patient payments (`billing/reports/payment-analysis/`).
 * The server reads the period; every other filter narrows the rows here, so tiles, CSV and table agree.
 */
export default function PaymentAnalysisTable() {
  const [period, setPeriod] = useState('year');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [customEndDate, setCustomEndDate] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll('Payment Analysis');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [appliedDosFrom, setAppliedDosFrom] = useState<Dayjs | null>(null);
  const [appliedDosTo, setAppliedDosTo] = useState<Dayjs | null>(null);
  const [draftDosFrom, setDraftDosFrom] = useState<Dayjs | null>(null);
  const [draftDosTo, setDraftDosTo] = useState<Dayjs | null>(null);

  const [from, to] = periodRange(period, selectedDate ?? dayjs(), customEndDate);
  const last = to.subtract(1, 'day');
  const report = useBillingReportsPaymentAnalysisRetrieve(
    { date_from: from.format(DAY), date_to: last.format(DAY), timezone: TIMEZONE },
    { query: { placeholderData: keepPreviousData } },
  );
  const allRows = report.data?.data.results ?? [];
  const inBusiness = allRows.filter((row) => matchesBusiness(row, business));

  // Built from the period's rows, so every option matches at least one of them.
  const filterFields: { key: PaymentFilterKey; label: string; placeholder: string; items: { value: string; label: string }[]; searchable?: boolean }[] = [
    { key: 'performingProvider', label: 'PERFORMING PROVIDERS', placeholder: 'All Performing Providers', items: optionsFor('All Performing Providers', inBusiness.map((row) => row.performing_provider)), searchable: true },
    { key: 'location', label: 'LOCATIONS', placeholder: 'All Locations', items: optionsFor('All Locations', inBusiness.map((row) => row.location)), searchable: true },
    { key: 'cptCode', label: 'CPT CODES', placeholder: 'All CPT Codes', items: optionsFor('All CPT Codes', inBusiness.flatMap((row) => row.cpt_codes)), searchable: true },
    { key: 'carrier', label: 'CARRIER', placeholder: 'All Carriers', items: optionsFor('All Carriers', inBusiness.map((row) => row.carrier)), searchable: true },
    { key: 'billType', label: 'BILL TYPE', placeholder: 'All Bill Types', items: BILL_TYPE_OPTIONS },
    { key: 'group', label: 'GROUP', placeholder: 'None', items: GROUP_BY_OPTIONS },
  ];

  const f = appliedFilters;
  const filteredRows = inBusiness.filter((row) =>
    (f.performingProvider === 'all' || row.performing_provider === f.performingProvider)
    && (f.location === 'all' || row.location === f.location)
    && (f.cptCode === 'all' || row.cpt_codes.includes(f.cptCode))
    && (f.carrier === 'all' || row.carrier === f.carrier)
    && (f.billType === 'all' || row.bill_type === f.billType)
    && (!appliedDosFrom || (!!row.service_date && !dayjs(row.service_date).isBefore(appliedDosFrom, 'day')))
    && (!appliedDosTo || (!!row.service_date && !dayjs(row.service_date).isAfter(appliedDosTo, 'day'))),
  );
  // Grouping keeps each group's rows together, newest first within it.
  const groupKey = GROUP_KEY[f.group];
  if (groupKey) filteredRows.sort((a, b) => groupKey(a).localeCompare(groupKey(b)));
  const visibleRows = printing ? filteredRows : filteredRows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  const amounts = filteredRows.map((row) => Number(row.amount));
  const posted = amounts.reduce((sum, amount) => sum + amount, 0);
  const summary: [string, string][] = [
    ['Payments', filteredRows.length.toLocaleString()],
    ['Amount Posted', formatMoney(posted, { symbol: true })],
    ['Average Payment', amounts.length ? formatMoney(posted / amounts.length, { symbol: true }) : '—'],
    ['Largest Payment', amounts.length ? formatMoney(Math.max(...amounts), { symbol: true }) : '—'],
    ['Patients', new Set(filteredRows.map((row) => row.patient.uuid)).size.toLocaleString()],
  ];
  const filtered = business !== 'all' || !!appliedDosFrom || !!appliedDosTo
    || (Object.keys(DEFAULT_FILTERS) as PaymentFilterKey[]).some((key) => key !== 'group' && f[key] !== DEFAULT_FILTERS[key]);

  const openFilters = (event: React.MouseEvent<HTMLElement>) => {
    setDraftFilters(appliedFilters);
    setDraftDosFrom(appliedDosFrom);
    setDraftDosTo(appliedDosTo);
    setFilterAnchor(event.currentTarget);
  };
  const clearFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setDraftDosFrom(null);
    setDraftDosTo(null);
  };
  const applyFilters = () => {
    setAppliedFilters(draftFilters);
    setAppliedDosFrom(draftDosFrom);
    setAppliedDosTo(draftDosTo);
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
      <TileCarousel component="section" aria-label="Payment Analysis summary" sx={endOfYearArSummarySx()}>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={PERIOD_CONTROL_SX}>
          <CustomSelect name="payment-analysis-period" ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => changePeriod(event.target.value)} />
        </Box>
        <Box sx={DATE_CONTROL_SX}>
          <DatePickerField value={selectedDate} onChange={(date) => { setSelectedDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label={period === 'custom' ? 'From' : 'Date'} />
        </Box>
        {period === 'custom' && (
          <Box sx={DATE_CONTROL_SX}>
            <DatePickerField value={customEndDate} minDate={selectedDate ?? undefined} maxDate={selectedDate?.add(MAX_RANGE_DAYS - 1, 'day')} onChange={(date) => { setCustomEndDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label="To" />
          </Box>
        )}
        <Box sx={BUSINESS_CONTROL_SX}>
          <CustomSelect name="payment-analysis-business" ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_FILTER_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        <FilterBadge count={countApplied(appliedFilters, DEFAULT_FILTERS, ['group']) + (appliedDosFrom ? 1 : 0) + (appliedDosTo ? 1 : 0)}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label="Filter Payment Analysis" onClick={openFilters}>
            Filter
          </CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={filteredRows.length === 0} onClick={() => downloadCsv(`payment-analysis-${from.format(DAY)}-to-${last.format(DAY)}.csv`, toCsv(filteredRows, CSV_COLUMNS))}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label="Print Payment Analysis" disabled={filteredRows.length === 0} onClick={printAll} />
      </ReportHeaderActions>
      <DataTable
        header={(
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1 }}>
            <Typography component="h2" sx={endOfYearArTitleSx}>Payment Analysis</Typography>
            {report.data?.data.truncated && (
              <Typography sx={{ fontSize: 12 }}>Showing the newest 5,000 — narrow the period to see the rest.</Typography>
            )}
          </Box>
        )}
        columns={columns}
        rows={visibleRows}
        getRowKey={(row) => row.key}
        ariaLabel="Payment Analysis report"
        minWidth={1760}
        fillHeight
        loading={report.isLoading}
        error={report.isError}
        filtered={filtered}
        footerWhenEmpty
        footer={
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
                <CustomLabel label="CHARGE DOS FROM" />
                <DatePickerField value={draftDosFrom} maxDate={draftDosTo ?? undefined} onChange={setDraftDosFrom} showClearIcon={false} bgWhite fontSize="13px" />
              </Box>
              <Box>
                <CustomLabel label="CHARGE DOS TO" />
                <DatePickerField value={draftDosTo} minDate={draftDosFrom ?? undefined} onChange={setDraftDosTo} showClearIcon={false} bgWhite fontSize="13px" />
              </Box>
              {filterFields.map((field) => (
                <Box key={field.key}>
                  <CustomLabel label={field.label} />
                  <CustomSelect
                    name={`payment-analysis-filter-${field.key}`}
                    ariaLabel={field.label}
                    placeholder="Select"
                    value={draftFilters[field.key]}
                    items={field.items}
                    enableDeselect={false}
                    searchable={field.searchable}
                    searchPlaceholder="Search options"
                    bgWhite
                    fontSize="13px"
                    onChange={(event) => setDraftFilters((current) => ({ ...current, [field.key]: event.target.value }))}
                  />
                </Box>
              ))}
            </Box>
          </Box>
          <Box sx={listFilterPanelFooterSx}>
            <CustomButton variant="text" size="sm" onClick={clearFilters}>Clear</CustomButton>
            <CustomButton size="sm" onClick={applyFilters}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
