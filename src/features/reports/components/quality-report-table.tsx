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
import { DATE_FORMAT, formatDate } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import { useEncountersProcedureQualityRetrieve } from '../../../sdk/reports-quality';
import type { QualityRow } from '../../../sdk/schemas';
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
const listAlignSx = {
  '& .MuiTableHead-root tr:first-of-type .MuiTableCell-root:first-of-type': { borderRight: 0 },
};
type Measure = 'adr' | 'asc09';

const VIEW_OPTIONS = [
  { value: 'summary', label: 'Summary' },
  { value: 'procedures', label: 'Procedures' },
];
const GROUP_BY_OPTIONS = [
  { value: 'provider', label: 'Provider' },
  { value: 'location', label: 'Location' },
  { value: 'sex', label: 'Gender' },
  { value: 'colonoscopy_type', label: 'Colonoscopy Type' },
  { value: 'age_band', label: 'Age Group' },
  { value: 'none', label: 'None (total only)' },
];
const AGE_OPTIONS = [{ value: 'all', label: 'Any age' }, ...Array.from({ length: 101 }, (_, age) => ({ value: String(age), label: String(age) }))];
const ageBand = (age: number | null) => (age === null ? 'Unknown' : age < 45 ? 'Under 45' : age < 50 ? '45–49' : age < 60 ? '50–59' : age < 70 ? '60–69' : age <= 75 ? '70–75' : 'Over 75');
const pct = (numerator: number, denominator: number) => (denominator ? `${((numerator / denominator) * 100).toFixed(1)}%` : '—');
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

type FilterKey = 'provider' | 'location' | 'sex' | 'colonoscopy_type' | 'ageFrom' | 'ageTo' | 'groupBy';
type Filters = Record<FilterKey, string>;
const DEFAULT_FILTERS: Filters = { provider: 'all', location: 'all', sex: 'all', colonoscopy_type: 'all', ageFrom: 'all', ageTo: 'all', groupBy: 'provider' };

/** One summary line: the measure's counts for one group (or the Total). */
interface Group {
  key: string;
  label: string;
  isTotal?: boolean;
  eligible: number;
  excluded: number;
  numerator: number;
  maleDenominator: number;
  maleNumerator: number;
  femaleDenominator: number;
  femaleNumerator: number;
}

const MEASURES = {
  adr: {
    title: 'Adenoma Detection Rate',
    name: 'adenoma-detection-rate',
    eligible: (row: QualityRow) => row.adr_denominator,
    exclusion: (row: QualityRow) => row.adr_exclusion,
    met: (row: QualityRow) => row.adenoma,
    notEligible: (row: QualityRow) => row.adr_ineligible,
    metLabel: 'Adenoma found',
    target: 'Target ≥ 35%',
  },
  asc09: {
    title: 'ASC-09 Follow-up Interval for Average Risk Patients',
    name: 'asc-09-follow-up',
    eligible: (row: QualityRow) => row.asc09_denominator,
    exclusion: (row: QualityRow) => row.asc09_exclusion,
    met: (row: QualityRow) => row.asc09_numerator,
    notEligible: (row: QualityRow) => row.asc09_ineligible,
    metLabel: '10-year interval or not indicated',
    target: 'Higher is better',
  },
} as const;

const blankGroup = (key: string, label: string, isTotal = false): Group => ({
  key, label, isTotal, eligible: 0, excluded: 0, numerator: 0, maleDenominator: 0, maleNumerator: 0, femaleDenominator: 0, femaleNumerator: 0,
});

interface QualityReportTableProps {
  measure: Measure;
}

/**
 * A colonoscopy quality measure over signed colonoscopy reports (`encounters/procedure/quality/`): Adenoma Detection
 * Rate (Col 01) or ASC-09. The server gives each report's verdict; this screen filters, groups, totals and exports
 * them — the Summary by group, or every procedure with why it did or did not count.
 */
export default function QualityReportTable({ measure }: QualityReportTableProps) {
  const config = MEASURES[measure];
  // ASC-09 follows its design: provider rows only, Location / Providers filters, no Procedures view.
  const isAsc09 = measure === 'asc09';
  const [period, setPeriod] = useState(isAsc09 ? 'month' : 'quarter');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [customEndDate, setCustomEndDate] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [view, setView] = useState('summary');
  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll(config.title);
  const [rowsPerPage, setRowsPerPage] = useState(isAsc09 ? 25 : 10);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [applied, setApplied] = useState(DEFAULT_FILTERS);
  const [draft, setDraft] = useState(DEFAULT_FILTERS);

  const [from, to] = periodRange(period, selectedDate ?? dayjs(), customEndDate);
  const last = to.subtract(1, 'day');
  const report = useEncountersProcedureQualityRetrieve(
    { date_from: from.format(DAY), date_to: last.format(DAY), timezone: TIMEZONE },
    { query: { placeholderData: keepPreviousData } },
  );
  const inBusiness = (report.data?.data.results ?? []).filter((row) => matchesBusiness(row, business));
  const f = applied;
  const rows = inBusiness.filter((row) =>
    (f.provider === 'all' || row.provider === f.provider)
    && (f.location === 'all' || row.location === f.location)
    && (f.sex === 'all' || row.sex === f.sex)
    && (f.colonoscopy_type === 'all' || row.colonoscopy_type === f.colonoscopy_type)
    && (f.ageFrom === 'all' || (row.age !== null && row.age >= Number(f.ageFrom)))
    && (f.ageTo === 'all' || (row.age !== null && row.age <= Number(f.ageTo))),
  );

  // --- Summary: the measure summed per group, Total last ---
  const groupOf = (row: QualityRow) => (f.groupBy === 'none' ? 'All' : f.groupBy === 'age_band' ? ageBand(row.age) : (row[f.groupBy as 'provider'] || '—'));
  const groups = new Map<string, Group>();
  const total = blankGroup('total', 'Total', true);
  for (const row of rows) {
    if (!config.eligible(row)) continue;
    const label = groupOf(row);
    const group = groups.get(label) ?? blankGroup(label, label);
    groups.set(label, group);
    for (const target of [group, total]) {
      target.eligible += 1;
      if (config.exclusion(row)) { target.excluded += 1; continue; }
      const met = config.met(row) ? 1 : 0;
      target.numerator += met;
      if (row.sex === 'Male') { target.maleDenominator += 1; target.maleNumerator += met; }
      if (row.sex === 'Female') { target.femaleDenominator += 1; target.femaleNumerator += met; }
    }
  }
  const groupRows = [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const denominator = (group: Group) => group.eligible - group.excluded;

  const summaryCells: { label: string; value: (group: Group) => string }[] = measure === 'adr'
    ? [
        { label: 'Male Denominator', value: (g) => String(g.maleDenominator) },
        { label: 'Male Numerator', value: (g) => String(g.maleNumerator) },
        { label: 'Male ADR', value: (g) => pct(g.maleNumerator, g.maleDenominator) },
        { label: 'Female Denominator', value: (g) => String(g.femaleDenominator) },
        { label: 'Female Numerator', value: (g) => String(g.femaleNumerator) },
        { label: 'Female ADR', value: (g) => pct(g.femaleNumerator, g.femaleDenominator) },
        { label: 'Exclusions', value: (g) => String(g.excluded) },
        { label: 'Denominator', value: (g) => String(denominator(g)) },
        { label: 'Numerator', value: (g) => String(g.numerator) },
        { label: 'ADR', value: (g) => pct(g.numerator, denominator(g)) },
      ]
    : [
        { label: 'Denominator', value: (g) => String(denominator(g)) },
        { label: 'Numerator', value: (g) => String(g.numerator) },
        { label: 'Percentage', value: (g) => pct(g.numerator, denominator(g)) },
        { label: 'Number of exclusions', value: (g) => String(g.excluded) },
      ];
  const groupLabel = GROUP_BY_OPTIONS.find((option) => option.value === f.groupBy)?.label ?? 'Group';
  const summaryColumns: DataTableColumn<Group>[] = [
    { id: 'group', label: f.groupBy === 'none' ? '' : groupLabel, component: 'th', scope: 'row', render: (g) => g.label },
    ...summaryCells.map((cell) => ({ id: cell.label, label: cell.label, render: cell.value })),
  ];
  const summaryCsv: CsvColumn<Group>[] = [
    { header: f.groupBy === 'none' ? 'Group' : groupLabel, value: (g) => g.label },
    ...summaryCells.map((cell) => ({ header: cell.label, value: cell.value })),
  ];

  // --- Procedures: every colonoscopy and why it did or did not count ---
  const status = (row: QualityRow) => (!config.eligible(row) ? `Not eligible — ${config.notEligible(row)}` : config.exclusion(row) ? `Excluded — ${config.exclusion(row)}` : 'Counted');
  const procedureCells: { label: string; value: (row: QualityRow) => string }[] = [
    { label: 'Procedure Date', value: (row) => formatDate(row.procedure_date) },
    { label: 'Patient', value: (row) => row.patient_name },
    { label: 'MRN', value: (row) => row.mrn },
    { label: 'Provider', value: (row) => row.provider },
    { label: 'Location', value: (row) => row.location || '—' },
    { label: 'Gender', value: (row) => row.sex },
    { label: 'Age', value: (row) => (row.age === null ? '—' : String(row.age)) },
    { label: 'Colonoscopy Type', value: (row) => row.colonoscopy_type },
    { label: 'ICD-10', value: (row) => row.icd_codes.join(', ') || '—' },
    { label: 'CPT', value: (row) => row.cpt_codes.join(', ') || '—' },
    ...(measure === 'adr'
      ? [{ label: 'Adenoma', value: (row: QualityRow) => yesNo(row.adenoma) }, { label: 'SSL', value: (row: QualityRow) => yesNo(row.ssl) }]
      : [{ label: 'Repeat In', value: (row: QualityRow) => row.recall || '—' }]),
    { label: 'Measure Status', value: status },
    { label: config.metLabel, value: (row) => (config.eligible(row) && !config.exclusion(row) ? yesNo(config.met(row)) : '—') },
  ];
  const procedureColumns: DataTableColumn<QualityRow>[] = procedureCells.map((cell) => ({ id: cell.label, label: cell.label, render: cell.value }));
  const procedureCsv: CsvColumn<QualityRow>[] = procedureCells.map((cell) => ({ header: cell.label, value: cell.value }));

  const counted = denominator(total);
  const summary: [string, string][] = isAsc09 ? [
    ['Denominator', counted.toLocaleString()],
    ['Numerator', total.numerator.toLocaleString()],
    ['Percentage', pct(total.numerator, counted)],
    ['Exclusions', total.excluded.toLocaleString()],
  ] : [
    ['Colonoscopies', rows.length.toLocaleString()],
    ['Eligible', total.eligible.toLocaleString()],
    ['Exclusions', total.excluded.toLocaleString()],
    [measure === 'adr' ? 'With adenoma' : 'Meets measure', `${total.numerator.toLocaleString()} of ${counted.toLocaleString()}`],
    [`${measure === 'adr' ? 'ADR' : 'Rate'} (${config.target})`, pct(total.numerator, counted)],
  ];

  const isSummary = view === 'summary';
  const listLength = isSummary ? groupRows.length : rows.length;
  const filtered = business !== 'all' || (Object.keys(DEFAULT_FILTERS) as FilterKey[]).some((key) => key !== 'groupBy' && f[key] !== 'all');
  const filterFields: { key: FilterKey; label: string; items: { value: string; label: string }[] }[] = isAsc09 ? [
    { key: 'location', label: 'LOCATION', items: optionsFor('All', inBusiness.map((row) => row.location)) },
    { key: 'provider', label: 'PROVIDERS', items: optionsFor('All', inBusiness.map((row) => row.provider)) },
  ] : [
    { key: 'provider', label: 'PROVIDER', items: optionsFor('All Providers', inBusiness.map((row) => row.provider)) },
    { key: 'location', label: 'LOCATION', items: optionsFor('All Locations', inBusiness.map((row) => row.location)) },
    { key: 'sex', label: 'GENDER', items: optionsFor('All Genders', inBusiness.map((row) => row.sex)) },
    ...(measure === 'adr' ? [{ key: 'colonoscopy_type' as const, label: 'COLONOSCOPY TYPE', items: optionsFor('All Colonoscopy Types', inBusiness.map((row) => row.colonoscopy_type)) }] : []),
    { key: 'ageFrom', label: 'AGE FROM', items: AGE_OPTIONS },
    { key: 'ageTo', label: 'AGE TO', items: AGE_OPTIONS },
    { key: 'groupBy', label: 'GROUP BY', items: GROUP_BY_OPTIONS },
  ];
  const exportCsv = () => {
    const name = `${config.name}-${isSummary ? 'summary' : 'procedures'}-${from.format(DAY)}-to-${last.format(DAY)}.csv`;
    downloadCsv(name, isSummary ? toCsv([...groupRows, total], summaryCsv) : toCsv(rows, procedureCsv));
  };
  const changePeriod = (value: string) => {
    setPeriod(value);
    if (value === 'custom' && !customEndDate) setCustomEndDate(dayjs());
    setPage(0);
  };
  const shared = {
    ariaLabel: `${config.title} table`,
    fillHeight: true,
    loading: report.isLoading,
    error: report.isError,
    filtered,
    footerWhenEmpty: true,
    tableSx: endOfYearArTableSx,
    header: (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 1 }}>
        <Typography component="h2" sx={endOfYearArTitleSx}>{config.title}</Typography>
        {report.data?.data.truncated && <Typography sx={{ fontSize: 12 }}>Showing the newest 5,000 — narrow the period to see the rest.</Typography>}
      </Box>
    ),
    footer: (
      <Paginator
        showWhenEmpty
        page={page}
        totalPages={Math.ceil(listLength / rowsPerPage)}
        totalRecord={listLength}
        defaultSize={rowsPerPage}
        rowsPerPageOptions={isAsc09 ? [10, 15, 25, 50] : [5, 10, 15, 20, 50, 100]}
        onPageChange={(_, next) => setPage(next)}
        onRecordsPerPageChange={(size) => { setRowsPerPage(size); setPage(0); }}
      />
    ),
  };
  const pageOf = <T,>(list: T[]) => printing ? list : list.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  return (
    <Box sx={endOfYearArPageSx}>
      <TileCarousel component="section" aria-label={`${config.title} totals`} sx={endOfYearArSummarySx(summary.length)}>
        {summary.map(([label, value]) => (
          <Box key={label} sx={endOfYearArSummaryItemSx}>
            <Typography sx={endOfYearArSummaryLabelSx}>{label}</Typography>
            <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : value}</Typography>
          </Box>
        ))}
      </TileCarousel>
      <ReportHeaderActions>
        <Box sx={{ width: 142, flexShrink: 0 }}>
          <CustomSelect name={`${config.name}-period`} ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => changePeriod(event.target.value)} />
        </Box>
        <Box sx={{ width: 170, flexShrink: 0 }}>
          <DatePickerField value={selectedDate} onChange={(date) => { setSelectedDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label={period === 'custom' ? 'From' : 'Date'} />
        </Box>
        {period === 'custom' && (
          <Box sx={{ width: 170, flexShrink: 0 }}>
            <DatePickerField value={customEndDate} minDate={selectedDate ?? undefined} maxDate={selectedDate?.add(MAX_RANGE_DAYS - 1, 'day')} onChange={(date) => { setCustomEndDate(date); setPage(0); }} showClearIcon={false} bgWhite format={DATE_FORMAT} fontSize="13px" label="To" />
          </Box>
        )}
        <Box sx={{ width: 160, flexShrink: 0 }}>
          <CustomSelect name={`${config.name}-business`} ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_FILTER_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        {!isAsc09 && <Box sx={{ width: 140, flexShrink: 0 }}>
          <CustomSelect name={`${config.name}-view`} ariaLabel="View" placeholder="Select" value={view} items={VIEW_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setView(event.target.value); setPage(0); }} />
        </Box>}
        <FilterBadge count={countApplied(applied, DEFAULT_FILTERS, ['groupBy'])}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label={`Filter ${config.title}`} onClick={(event) => { setDraft(applied); setFilterAnchor(event.currentTarget); }}>
            Filter
          </CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={listLength === 0} onClick={exportCsv}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label={`Print ${config.title}`} disabled={listLength === 0} onClick={printAll} />
      </ReportHeaderActions>
      {isSummary ? (
        <DataTable<Group>
          {...shared}
          columns={summaryColumns}
          rows={groupRows.length ? [...pageOf(groupRows), total] : []}
          getRowKey={(g) => g.key}
          tableSx={[endOfYearArTableSx, listAlignSx]}
          minWidth={measure === 'adr' ? 1300 : 900}
          rowSx={(g) => (g.isTotal ? endOfYearArTotalRowSx : undefined)}
        />
      ) : (
        <DataTable<QualityRow> {...shared} tableSx={[endOfYearArTableSx, listAlignSx]} columns={procedureColumns} rows={pageOf(rows)} getRowKey={(row) => row.key} minWidth={1700} />
      )}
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
                    name={`${config.name}-filter-${field.key}`}
                    ariaLabel={field.label}
                    placeholder="Select"
                    value={draft[field.key]}
                    items={field.items}
                    enableDeselect={false}
                    searchable
                    searchPlaceholder="Search options"
                    bgWhite
                    fontSize="13px"
                    onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                  />
                </Box>
              ))}
            </Box>
          </Box>
          <Box sx={listFilterPanelFooterSx}>
            <CustomButton variant="text" size="sm" onClick={() => setDraft(DEFAULT_FILTERS)}>Clear</CustomButton>
            <CustomButton size="sm" onClick={() => { setApplied(draft); setPage(0); setFilterAnchor(null); }}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
