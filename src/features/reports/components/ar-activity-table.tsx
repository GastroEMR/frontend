import { useState } from 'react';
import { Box, Popover, Skeleton, TableCell, TableHead, TableRow, Typography } from '@mui/material';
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
import { DATE_FORMAT, formatMoney } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import { useBillingReportsArActivityRetrieve } from '../../../sdk/billing-reports';
import type { ArActivityRow } from '../../../sdk/schemas';
import PermissionGate from '../../auth/components/permission-gate';
import { BUSINESS_FILTER_OPTIONS, matchesBusiness, DAY, optionsFor } from '../constants/report-period';
import {
  arActivityTableSx,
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

/** A row dimension the report can be read by — the first one given is the default. */
export interface ReportBy {
  value: keyof Pick<ArActivityRow, 'location' | 'billing_provider' | 'performing_provider' | 'cpt_code'>;
  label: string;
}

const AMOUNTS = [
  'charges_mtd', 'payments_mtd', 'adjustments_mtd', 'refunds_mtd',
  'charges_ytd', 'payments_ytd', 'adjustments_ytd', 'refunds_ytd',
  'ar_month_start', 'ar_close',
] as const;
type Amount = (typeof AMOUNTS)[number];

interface GroupRow extends Record<Amount, number> {
  key: string;
  label: string;
  serv: number;
  isTotal?: boolean;
}

const BILL_TYPE_OPTIONS = [
  { value: 'all', label: 'All Bill Types' },
  { value: 'professional', label: 'Professional' },
  { value: 'facility', label: 'Facility' },
];

type ArFilterKey = 'location' | 'billingProvider' | 'performingProvider' | 'cptCode' | 'carrier' | 'payerGroup' | 'billType';
const FILTER_FIELD: Record<ArFilterKey, keyof ArActivityRow> = {
  location: 'location',
  billingProvider: 'billing_provider',
  performingProvider: 'performing_provider',
  cptCode: 'cpt_code',
  carrier: 'carrier',
  payerGroup: 'payer_group',
  billType: 'bill_type',
};
const DEFAULT_FILTERS: Record<ArFilterKey, string> = {
  location: 'all',
  billingProvider: 'all',
  performingProvider: 'all',
  cptCode: 'all',
  carrier: 'all',
  payerGroup: 'all',
  billType: 'all',
};

const DATE_CONTROL_SX = { width: 170, flexShrink: 0 };
const BUSINESS_CONTROL_SX = { width: 160, flexShrink: 0 };
const money = (value: number) => formatMoney(value);
const zero = () => Object.fromEntries(AMOUNTS.map((amount) => [amount, 0])) as Record<Amount, number>;

/** Sums the server's rows into one row per value of `by`, label order, with the total last. */
const groupRows = (rows: ArActivityRow[], by: ReportBy['value']): GroupRow[] => {
  const groups = new Map<string, GroupRow>();
  const total: GroupRow = { key: 'total', label: 'Total', serv: 0, isTotal: true, ...zero() };
  for (const row of rows) {
    // Only unapplied patient credit has no carrier (a claim always has one; a self-pay visit's is `Self-pay`).
    const label = row[by] || (row.carrier ? '—' : 'Unapplied credit');
    const group = groups.get(label) ?? { key: label, label, serv: 0, ...zero() };
    groups.set(label, group);
    for (const target of [group, total]) {
      target.serv += row.serv_mtd;
      for (const amount of AMOUNTS) target[amount] += Number(row[amount]);
    }
  }
  return [...[...groups.values()].sort((a, b) => a.label.localeCompare(b.label)), total];
};

interface ArActivityTableProps {
  title: string;
  /** For the `name` of the controls, e.g. `end-of-year-ar`. */
  name: string;
  reportBy: ReportBy[];
}

/**
 * Month-to-date and year-to-date activity with A/R at the month's start and at the close of the chosen day
 * (`billing/reports/ar-activity/`). The server returns one row per mix of dimensions; this screen filters
 * them and sums them by the Report By choice — End of year AR by location, Productivity Analysis by code.
 */
export default function ArActivityTable({ title, name, reportBy }: ArActivityTableProps) {
  const [asOf, setAsOf] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll(title);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [appliedBy, setAppliedBy] = useState(reportBy[0].value);
  const [draftBy, setDraftBy] = useState(reportBy[0].value);

  const day = asOf ?? dayjs();
  const report = useBillingReportsArActivityRetrieve(
    { date: day.format(DAY), timezone: TIMEZONE },
    { query: { placeholderData: keepPreviousData } },
  );
  const allRows = report.data?.data.results ?? [];
  const inBusiness = allRows.filter((row) => matchesBusiness(row, business));

  // Built from the rows, so every option matches at least one of them.
  const options = (label: string, key: ArFilterKey) => optionsFor(label, inBusiness.map((row) => String(row[FILTER_FIELD[key]])));
  const filterFields: { key: ArFilterKey; label: string; placeholder: string; items: { value: string; label: string }[]; searchable?: boolean }[] = [
    { key: 'location', label: 'LOCATION', placeholder: 'All Locations', items: options('All Locations', 'location'), searchable: true },
    { key: 'billingProvider', label: 'BILLING PROVIDER', placeholder: 'All Billing Providers', items: options('All Billing Providers', 'billingProvider'), searchable: true },
    { key: 'performingProvider', label: 'PERFORMING PROVIDER', placeholder: 'All Performing Providers', items: options('All Performing Providers', 'performingProvider'), searchable: true },
    { key: 'cptCode', label: 'CPT CODE(S)', placeholder: 'All CPT Codes', items: options('All CPT Codes', 'cptCode'), searchable: true },
    { key: 'carrier', label: 'CARRIER', placeholder: 'All Carriers', items: options('All Carriers', 'carrier'), searchable: true },
    { key: 'payerGroup', label: 'PAYER GROUP', placeholder: 'All Payer Groups', items: options('All Payer Groups', 'payerGroup'), searchable: true },
    { key: 'billType', label: 'BILL TYPE', placeholder: 'All Bill Types', items: BILL_TYPE_OPTIONS },
  ];

  const filteredRows = inBusiness.filter((row) =>
    (Object.keys(FILTER_FIELD) as ArFilterKey[]).every((key) => appliedFilters[key] === 'all' || row[FILTER_FIELD[key]] === appliedFilters[key]),
  );
  const grouped = groupRows(filteredRows, appliedBy);
  const total = grouped[grouped.length - 1];
  const groups = grouped.slice(0, -1);
  const visibleRows = [...(printing ? groups : groups.slice(page * rowsPerPage, (page + 1) * rowsPerPage)), total];
  const byLabel = reportBy.find((option) => option.value === appliedBy)?.label ?? '';
  const filtered = business !== 'all' || (Object.keys(DEFAULT_FILTERS) as ArFilterKey[]).some((key) => appliedFilters[key] !== 'all');

  const monthStart = day.startOf('month').format(DATE_FORMAT);
  const closeLabel = day.format(DATE_FORMAT);
  const columns: DataTableColumn<GroupRow>[] = [
    { id: 'label', label: byLabel, component: 'th', scope: 'row', render: (row) => row.label },
    { id: 'serv', label: 'Serv', render: (row) => row.serv.toLocaleString() },
    ...AMOUNTS.map((amount) => ({ id: amount, label: amount, render: (row: GroupRow) => money(row[amount]) })),
  ];
  const csvColumns: CsvColumn<GroupRow>[] = [
    { header: byLabel, value: (row) => row.label },
    { header: 'Serv (MTD)', value: (row) => String(row.serv) },
    ...AMOUNTS.map((amount) => ({
      header: {
        charges_mtd: 'Charges (MTD)', payments_mtd: 'Payments (MTD)', adjustments_mtd: 'Adjustments (MTD)', refunds_mtd: 'Refunds (MTD)',
        charges_ytd: 'Charges (YTD)', payments_ytd: 'Payments (YTD)', adjustments_ytd: 'Adjustments (YTD)', refunds_ytd: 'Refunds (YTD)',
        ar_month_start: `A/R as of ${monthStart}`, ar_close: `A/R as of ${closeLabel}`,
      }[amount],
      value: (row: GroupRow) => row[amount].toFixed(2),
    })),
  ];
  const summary: [string, string][] = [
    ['Serv', total.serv.toLocaleString()],
    ['Charges', formatMoney(total.charges_mtd, { symbol: true })],
    ['Payments', formatMoney(total.payments_mtd, { symbol: true })],
    ['Charges YTD', formatMoney(total.charges_ytd, { symbol: true })],
    ['A/R at close', formatMoney(total.ar_close, { symbol: true })],
  ];

  const openFilters = (event: React.MouseEvent<HTMLElement>) => {
    setDraftFilters(appliedFilters);
    setDraftBy(appliedBy);
    setFilterAnchor(event.currentTarget);
  };
  const applyFilters = () => {
    setAppliedFilters(draftFilters);
    setAppliedBy(draftBy);
    setPage(0);
    setFilterAnchor(null);
  };

  return (
    <Box sx={endOfYearArPageSx}>
      <TileCarousel component="section" aria-label={`${title} totals`} sx={endOfYearArSummarySx(5)}>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={DATE_CONTROL_SX}>
          <DatePickerField value={asOf} maxDate={dayjs()} onChange={(date) => { setAsOf(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label="As of" />
        </Box>
        <Box sx={BUSINESS_CONTROL_SX}>
          <CustomSelect name={`${name}-business`} ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_FILTER_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        <FilterBadge count={countApplied(appliedFilters, DEFAULT_FILTERS)}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label={`Filter ${title}`} onClick={openFilters}>
            Filter
          </CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={groups.length === 0} onClick={() => downloadCsv(`${name}-${day.format(DAY)}.csv`, toCsv(grouped, csvColumns))}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label={`Print ${title}`} disabled={groups.length === 0} onClick={printAll} />
      </ReportHeaderActions>
      <DataTable
        header={<Typography component="h2" sx={endOfYearArTitleSx}>{title}</Typography>}
        columns={columns}
        rows={groups.length ? visibleRows : []}
        getRowKey={(row) => row.key}
        ariaLabel={`${title} table`}
        minWidth={1550}
        fillHeight
        loading={report.isLoading}
        error={report.isError}
        filtered={filtered}
        footerWhenEmpty
        tableSx={[endOfYearArTableSx, arActivityTableSx]}
        rowSx={(row) => row.isTotal ? endOfYearArTotalRowSx : undefined}
        tableHead={(
          <TableHead>
            <TableRow>
              <TableCell colSpan={2} scope="colgroup" />
              <TableCell colSpan={4} scope="colgroup">Month To Date</TableCell>
              <TableCell colSpan={4} scope="colgroup">Year To Date</TableCell>
              <TableCell colSpan={2} scope="colgroup" />
            </TableRow>
            <TableRow>
              <TableCell scope="col">{byLabel}</TableCell>
              <TableCell scope="col">Serv</TableCell>
              <TableCell scope="col">Charges</TableCell>
              <TableCell scope="col">Payments</TableCell>
              <TableCell scope="col">Adjustments</TableCell>
              <TableCell scope="col">Refunds</TableCell>
              <TableCell scope="col">Charges</TableCell>
              <TableCell scope="col">Payments</TableCell>
              <TableCell scope="col">Adjustments</TableCell>
              <TableCell scope="col">Refunds</TableCell>
              <TableCell scope="col">A/R as of {monthStart}</TableCell>
              <TableCell scope="col">A/R as of {closeLabel}</TableCell>
            </TableRow>
          </TableHead>
        )}
        footerSx={{ borderTop: 0 }}
        footer={(
          <Paginator
            showWhenEmpty
            page={page}
            totalPages={Math.ceil(groups.length / rowsPerPage)}
            totalRecord={groups.length}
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
              <Box>
                <CustomLabel label="REPORT BY" />
                <CustomSelect
                  name={`${name}-filter-report-by`}
                  ariaLabel="Report by"
                  placeholder="Select"
                  value={draftBy}
                  items={reportBy}
                  enableDeselect={false}
                  bgWhite
                  fontSize="13px"
                  onChange={(event) => setDraftBy(event.target.value as ReportBy['value'])}
                />
              </Box>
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
            <CustomButton variant="text" size="sm" onClick={() => { setDraftFilters(DEFAULT_FILTERS); setDraftBy(reportBy[0].value); }}>Clear</CustomButton>
            <CustomButton size="sm" onClick={applyFilters}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
