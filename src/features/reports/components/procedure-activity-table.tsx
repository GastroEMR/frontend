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
import { useBillingReportsProcedureActivityRetrieve } from '../../../sdk/billing-reports';
import type { ProcedureActivityRow } from '../../../sdk/schemas';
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
  endOfYearArTotalRowSx,
} from './end-of-year-ar-table-styles';
import ReportHeaderActions from './report-header-actions';
import { usePrintAll } from '../hooks/use-print-all';
import FilterBadge from './filter-badge';
import { countApplied } from './filter-count';

const TIMEZONE = detectTimezone();
const MONEY = ['charges', 'payments', 'adjustments', 'refunds', 'net_ar'] as const;

/** A charge line, or the Total row under them. */
interface ViewRow extends Record<(typeof MONEY)[number], number> {
  key: string;
  row?: ProcedureActivityRow;
  units: number;
  totalWrvu: number | null;
  isTotal?: boolean;
}

const BILL_TYPE_OPTIONS = [
  { value: 'all', label: 'All Bill Types' },
  { value: 'professional', label: 'Professional' },
  { value: 'facility', label: 'Facility' },
];
const GROUP_BY_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'billing_provider', label: 'Billing Provider' },
  { value: 'location', label: 'Location' },
  { value: 'payer_group', label: 'Payer Group' },
  { value: 'cpt_code', label: 'CPT Code' },
  { value: 'carrier', label: 'Carrier' },
];

type FilterKey = 'performing_provider' | 'billing_provider' | 'location' | 'payer_group' | 'cpt_code' | 'carrier' | 'bill_type';
const FILTER_FIELDS: { key: FilterKey; label: string; all: string }[] = [
  { key: 'performing_provider', label: 'PERFORMING PROVIDER', all: 'All Performing Providers' },
  { key: 'billing_provider', label: 'BILLING PROVIDER', all: 'All Billing Providers' },
  { key: 'location', label: 'LOCATION', all: 'All Locations' },
  { key: 'payer_group', label: 'PAYER GROUP', all: 'All Payer Groups' },
  { key: 'cpt_code', label: 'CPT CODE', all: 'All CPT Codes' },
  { key: 'carrier', label: 'CARRIER', all: 'All Carriers' },
];
type Filters = Record<FilterKey | 'groupBy', string>;
const DEFAULT_FILTERS: Filters = {
  performing_provider: 'all',
  billing_provider: 'all',
  location: 'all',
  payer_group: 'all',
  cpt_code: 'all',
  carrier: 'all',
  bill_type: 'all',
  groupBy: 'none',
};

const DATE_CONTROL_SX = { width: 170, flexShrink: 0 };
const PERIOD_CONTROL_SX = { width: 142, flexShrink: 0 };
const BUSINESS_CONTROL_SX = { width: 160, flexShrink: 0 };
const dash = (value: string) => value || '—';
const rvu = (value: number | null) => (value === null ? '—' : value.toFixed(2));
const percent = (part: number, whole: number) => `${whole ? ((part / whole) * 100).toFixed(1) : '0.0'}%`;

interface ProcedureActivityTableProps {
  title: string;
  /** For the `name` of the controls and the CSV file, e.g. `dpgi-tb`. */
  name: string;
  /** Leave office visits out (RRM Procedures). */
  proceduresOnly?: boolean;
}

/**
 * Charge lines posted in the period with WRVU and the money against each (`billing/reports/procedure-activity/`).
 * DPGI TB, RRM and RRM Procedures all read it; the server reads the period, this screen filters the rest.
 */
export default function ProcedureActivityTable({ title, name, proceduresOnly = false }: ProcedureActivityTableProps) {
  const [period, setPeriod] = useState('year');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [customEndDate, setCustomEndDate] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll(title);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);

  const [from, to] = periodRange(period, selectedDate ?? dayjs(), customEndDate);
  const last = to.subtract(1, 'day');
  const report = useBillingReportsProcedureActivityRetrieve(
    { date_from: from.format(DAY), date_to: last.format(DAY), timezone: TIMEZONE },
    { query: { placeholderData: keepPreviousData } },
  );
  // ponytail: "procedures" = every CPT category but Office Visit — nobody has defined RRM Procedures yet.
  const inScope = (report.data?.data.results ?? []).filter((row) =>
    matchesBusiness(row, business) && (!proceduresOnly || row.category !== 'OFFICE_VISIT'),
  );

  const f = appliedFilters;
  const filteredRows = inScope.filter((row) =>
    FILTER_FIELDS.every(({ key }) => f[key] === 'all' || row[key] === f[key]) && (f.bill_type === 'all' || row.bill_type === f.bill_type),
  );
  // Grouping keeps each group's rows together, newest service first within it.
  if (f.groupBy !== 'none') {
    const by = f.groupBy as FilterKey;
    filteredRows.sort((a, b) => a[by].localeCompare(b[by]));
  }

  const lines: ViewRow[] = filteredRows.map((row) => ({
    key: row.key,
    row,
    units: Number(row.units),
    totalWrvu: row.total_work_rvu === null ? null : Number(row.total_work_rvu),
    ...(Object.fromEntries(MONEY.map((field) => [field, Number(row[field])])) as Record<(typeof MONEY)[number], number>),
  }));
  const total: ViewRow = { key: 'total', isTotal: true, units: 0, totalWrvu: 0, charges: 0, payments: 0, adjustments: 0, refunds: 0, net_ar: 0 };
  for (const line of lines) {
    total.units += line.units;
    total.totalWrvu = (total.totalWrvu ?? 0) + (line.totalWrvu ?? 0);
    for (const field of MONEY) total[field] += line[field];
  }
  const visibleRows = lines.length ? [...(printing ? lines : lines.slice(page * rowsPerPage, (page + 1) * rowsPerPage)), total] : [];

  // One list of cells feeds both the table and the CSV, so they never disagree.
  const cells: { label: string; value: (line: ViewRow) => string }[] = [
    { label: 'Code', value: (line) => (line.row ? dash(line.row.cpt_code) : 'Total') },
    { label: 'Modifiers', value: (line) => (line.row ? dash(line.row.modifiers.join(', ')) : '') },
    { label: 'WRVU', value: (line) => (line.row ? rvu(line.row.work_rvu === null ? null : Number(line.row.work_rvu)) : '') },
    { label: 'Description', value: (line) => line.row?.description ?? '' },
    { label: 'Serv', value: (line) => (line.row ? '1' : lines.length.toLocaleString()) },
    { label: 'Units', value: (line) => line.units.toLocaleString() },
    { label: 'Total WRVU', value: (line) => rvu(line.totalWrvu) },
    { label: 'Service Date', value: (line) => (line.row ? formatDate(line.row.service_date) : '') },
    { label: 'Charges', value: (line) => formatMoney(line.charges) },
    { label: 'Chgs %', value: (line) => percent(line.charges, total.charges) },
    { label: 'Payments', value: (line) => formatMoney(line.payments) },
    { label: 'Pmnt %', value: (line) => percent(line.payments, total.payments) },
    { label: 'Adjustments', value: (line) => formatMoney(line.adjustments) },
    { label: 'Refunds', value: (line) => formatMoney(line.refunds) },
    { label: 'NET A/R', value: (line) => formatMoney(line.net_ar) },
    { label: 'Billing Provider', value: (line) => line.row?.billing_provider ?? '' },
    { label: 'Location', value: (line) => line.row?.location ?? '' },
  ];
  const columns: DataTableColumn<ViewRow>[] = cells.map((cell) => ({ id: cell.label, label: cell.label, render: cell.value }));
  const csvColumns: CsvColumn<ViewRow>[] = cells.map((cell) => ({ header: cell.label, value: cell.value }));

  const summary: [string, string][] = [
    ['Serv', lines.length.toLocaleString()],
    ['Total WRVU', rvu(total.totalWrvu)],
    ['Charges', formatMoney(total.charges, { symbol: true })],
    ['Payments', formatMoney(total.payments, { symbol: true })],
    ['Adjustments', formatMoney(total.adjustments, { symbol: true })],
    ['NET A/R', formatMoney(total.net_ar, { symbol: true })],
  ];
  const filtered = business !== 'all'
    || (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).some((key) => key !== 'groupBy' && f[key] !== DEFAULT_FILTERS[key]);
  const filterFields = [
    ...FILTER_FIELDS.map((field) => ({ ...field, items: optionsFor(field.all, inScope.map((row) => row[field.key])), searchable: true })),
    { key: 'bill_type' as const, label: 'BILL TYPE', all: 'All Bill Types', items: BILL_TYPE_OPTIONS, searchable: false },
    { key: 'groupBy' as const, label: 'GROUPING BY', all: 'None', items: GROUP_BY_OPTIONS, searchable: false },
  ];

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
      <TileCarousel component="section" aria-label={`${title} totals`} sx={endOfYearArSummarySx(6)}>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={PERIOD_CONTROL_SX}>
          <CustomSelect name={`${name}-period`} ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => changePeriod(event.target.value)} />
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
          <CustomSelect name={`${name}-business`} ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_FILTER_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        <FilterBadge count={countApplied(appliedFilters, DEFAULT_FILTERS, ['groupBy'])}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label={`Filter ${title}`} onClick={openFilters}>
            Filter
          </CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={lines.length === 0} onClick={() => downloadCsv(`${name}-${from.format(DAY)}-to-${last.format(DAY)}.csv`, toCsv([...lines, total], csvColumns))}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label={`Print ${title}`} disabled={lines.length === 0} onClick={printAll} />
      </ReportHeaderActions>
      <DataTable
        header={(
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1 }}>
            <Typography component="h2" sx={endOfYearArTitleSx}>{title}</Typography>
            {report.data?.data.truncated && (
              <Typography sx={{ fontSize: 12 }}>Showing the newest 5,000 — narrow the period to see the rest.</Typography>
            )}
          </Box>
        )}
        columns={columns}
        rows={visibleRows}
        getRowKey={(line) => line.key}
        ariaLabel={`${title} table`}
        minWidth={1760}
        fillHeight
        loading={report.isLoading}
        error={report.isError}
        filtered={filtered}
        footerWhenEmpty
        tableSx={endOfYearArTableSx}
        rowSx={(line) => (line.isTotal ? endOfYearArTotalRowSx : undefined)}
        footer={(
          <Paginator
            showWhenEmpty
            page={page}
            totalPages={Math.ceil(lines.length / rowsPerPage)}
            totalRecord={lines.length}
            defaultSize={rowsPerPage}
            rowsPerPageOptions={[5, 10, 15, 20, 50, 100]}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRecordsPerPageChange={(size) => { setRowsPerPage(size); setPage(0); }}
          />
        )}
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
              {filterFields.map((field) => (
                <Box key={field.key}>
                  <CustomLabel label={field.label} />
                  <CustomSelect
                    name={`${name}-filter-${field.key}`}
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
            <CustomButton variant="text" size="sm" onClick={() => setDraftFilters(DEFAULT_FILTERS)}>Clear</CustomButton>
            <CustomButton size="sm" onClick={applyFilters}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
