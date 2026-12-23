import { useState } from 'react';
import { Badge, Box, Popover, Skeleton, Typography } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { useSearchParams } from 'react-router-dom';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { downloadCsv, toCsv, type CsvColumn } from '../../../lib/csv';
import { DATE_FORMAT, formatDateTime, formatTime } from '../../../lib/formatters';
import { timeclockExceptionsList } from '../../../sdk/timeclock';
import PermissionGate from '../../auth/components/permission-gate';
import dayjs from '../../../lib/dayjs';
import {
  CheckboxGroupField,
  CustomButton,
  FilterGroup,
  PillTabs,
  StatTiles,
  listFilterPopoverPaperSx,
  statGridSx,
  type StatTile,
} from '../../../components/common';
import type { TimeException, TimeExceptionKindEnum, TimeExceptionPattern } from '../../../sdk/schemas';
import ReportHeaderActions from '../components/report-header-actions';
import { usePrintAll } from '../hooks/use-print-all';
import TimeExceptionPatternsTable from '../components/time-report-components/time-exception-patterns-table';
import TimeExceptionsTable from '../components/time-report-components/time-exceptions-table';
import TimeReportFiltersPanel from '../components/time-report-components/time-report-filters-panel';
import { pinnedHeadSx, rangeLineSx, scrollBodySx, sectionTitleSx } from '../components/time-report-components/time-report-styles';
import {
  DEFAULT_PERIOD,
  EMPTY_CELL,
  EXCEPTION_KINDS,
  exceptionKind,
  isPeriod,
  PATTERN_COUNTS,
  type Period,
} from '../constants/time-report-constants/time-report-constants';
import { rangeFor } from '../hooks/time-report-hooks/time-report-math';
import {
  EMPTY_EXCEPTION_FILTERS,
  exceptionFilterCount,
  exceptionParams,
  useTimeExceptions,
  type ExceptionFilters,
} from '../hooks/time-report-hooks/use-time-exceptions';

const DAY = 'YYYY-MM-DD';

/** The Repeated patterns table's columns: the counts, with "Repeated" where the server flags one. */
const PATTERN_CSV_COLUMNS: CsvColumn<TimeExceptionPattern>[] = [
  { header: 'Employee', value: (row) => row.employee.full_name || EMPTY_CELL },
  ...PATTERN_COUNTS.flatMap(({ key, label }) => [
    { header: label, value: (row: TimeExceptionPattern) => row[key] },
    { header: `${label} repeated`, value: (row: TimeExceptionPattern) => (row.repeated.includes(key) ? 'Yes' : 'No') },
  ]),
];

/** The Time Exceptions table's columns, in the same order; the role joins the name. */
const CSV_COLUMNS: CsvColumn<TimeException>[] = [
  { header: 'Employee', value: (row) => row.employee.full_name || EMPTY_CELL },
  { header: 'Role', value: (row) => row.employee.role || EMPTY_CELL },
  { header: 'Type', value: (row) => exceptionKind(row.kind)?.label ?? row.kind },
  { header: 'When', value: (row) => (row.ended_at ? `${formatDateTime(row.started_at)} – ${formatTime(row.ended_at)}` : formatDateTime(row.started_at)) },
  { header: 'Details', value: (row) => row.detail || EMPTY_CELL },
];
const KIND_VALUES = EXCEPTION_KINDS.map((kind) => kind.value as string);

type Tab = 'review' | 'patterns';
const TABS = [
  { value: 'review', label: 'Exceptions to review' },
  { value: 'patterns', label: 'Repeated patterns' },
] as const satisfies readonly { value: Tab; label: string }[];

/** Icon and tint per tile, in `PATTERN_COUNTS` order. */
const TILE_LOOK: Pick<StatTile, 'icon' | 'tone'>[] = [
  { icon: 'warning', tone: 'critical' },
  { icon: 'schedule', tone: 'warning' },
  { icon: 'snooze', tone: 'neutral' },
];

/**
 * Time Exceptions (change requests #36–#41): only what needs a manager's review — missed punches, long
 * shifts and periods with no EHR activity (a review prompt, never proof) — and the repeated-pattern counts. Filters live in the URL, like the Time Report's.
 */
export default function TimeExceptionsPage() {
  const [params, setParams] = useSearchParams();
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [allRows, setAllRows] = useState<TimeException[] | null>(null);
  const [printing, printAll] = usePrintAll('Time Exceptions');
  const { showError, snackbar } = useSnackbar();

  const filters: ExceptionFilters = {
    period: isPeriod(params.get('period')) ? (params.get('period') as Period) : DEFAULT_PERIOD,
    from: params.get('from') ? dayjs(params.get('from')) : null,
    to: params.get('to') ? dayjs(params.get('to')) : null,
    employee: params.get('employee'),
    kinds: (params.get('kind') ?? '').split(',').filter((kind) => KIND_VALUES.includes(kind)) as TimeExceptionKindEnum[],
  };
  const tab: Tab = params.get('tab') === 'patterns' ? 'patterns' : 'review';
  const range = rangeFor(filters.period, filters.from ?? dayjs(), filters.to ?? dayjs());
  const report = useTimeExceptions(filters, range);

  const writeParams = (next: ExceptionFilters, nextTab: Tab = tab) => {
    report.paging.reset();
    setParams(
      {
        period: next.period,
        ...(next.from ? { from: next.from.format(DAY) } : {}),
        ...(next.to ? { to: next.to.format(DAY) } : {}),
        ...(next.employee ? { employee: next.employee } : {}),
        ...(next.kinds.length ? { kind: next.kinds.join(',') } : {}),
        ...(nextTab === 'patterns' ? { tab: nextTab } : {}),
      },
      { replace: true },
    );
  };

  const filterCount = exceptionFilterCount(filters);
  const last = range.to.subtract(1, 'day');
  const tiles = report.counts.map(({ label, value }, index) => ({ label, value, ...TILE_LOOK[index] }));
  const employeeName = report.employees.find((row) => row.uuid === filters.employee)?.name;

  // Export and Print cover every row the filters leave on the open tab, not just the page on screen.
  const fetchAll = async () => {
    const all: TimeException[] = [];
    for (let page = 1; ; page++) {
      const { data } = await timeclockExceptionsList({ ...exceptionParams(filters, range), page, page_size: 200 });
      all.push(...data.results);
      if (!data.results.length || all.length >= data.count) return all;
    }
  };
  const run = async (action: () => Promise<void> | void) => {
    setBusy(true);
    try {
      await action();
    } catch {
      showError('Could not load the time exceptions. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const fileName = `time-exceptions-${tab}-${range.from.format(DAY)}-to-${last.format(DAY)}.csv`;
  const exportCsv = () =>
    run(async () =>
      downloadCsv(fileName, tab === 'patterns' ? toCsv(report.patterns, PATTERN_CSV_COLUMNS) : toCsv(await fetchAll(), CSV_COLUMNS)),
    );
  // The patterns table is already whole; the review queue prints from the full fetch, then pages again.
  const print = () => (tab === 'patterns' ? printAll() : run(async () => { setAllRows(await fetchAll()); printAll(); }));

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <ReportHeaderActions>
        <Badge badgeContent={filterCount} color="primary" invisible={filterCount === 0} sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
          <CustomButton
            variant="outline"
            icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={(event) => setFilterAnchor(event.currentTarget)}
            aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}
          >
            Filters
          </CustomButton>
        </Badge>
        <PermissionGate permission="reports.export_time_report">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} loading={busy} onClick={exportCsv}>
            Export CSV
          </CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label="Print Time Exceptions" disabled={busy} onClick={print} />
      </ReportHeaderActions>

      <Box sx={pinnedHeadSx}>
        <Typography component="h2" sx={sectionTitleSx}>
          Time Exceptions
        </Typography>
        <Box sx={rangeLineSx}>
          <span>{employeeName ?? 'All employees'}</span>
          <span>
            · {range.from.format(DATE_FORMAT)} — {last.format(DATE_FORMAT)}
          </span>
          <span>· No-activity items are review prompts, not proof that someone was not working.</span>
        </Box>
      </Box>

      <Box sx={scrollBodySx}>
        {report.patternsLoading ? (
          <Box sx={statGridSx(4, true)}>
            {TILE_LOOK.map((_, index) => (
              <Skeleton key={index} variant="rounded" height={62} sx={{ borderRadius: '10px' }} />
            ))}
          </Box>
        ) : (
          <StatTiles tiles={tiles} dense slider />
        )}

        <Box sx={{ flexShrink: 0 }}>
          <PillTabs value={tab} options={TABS} onChange={(next) => writeParams(filters, next)} ariaLabel="Time exception views" />
        </Box>

        {tab === 'review' ? (
          <TimeExceptionsTable
            rows={printing && allRows ? allRows : report.rows}
            loading={report.isLoading}
            error={report.isError}
            filtered={filterCount > 0}
            paging={report.paging}
          />
        ) : (
          <TimeExceptionPatternsTable rows={report.patterns} loading={report.patternsLoading} filtered={filterCount > 0} />
        )}
      </Box>

      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}
      >
        <TimeReportFiltersPanel<ExceptionFilters>
          filters={filters}
          onChange={(next) => writeParams({ ...filters, ...next })}
          employees={report.employees}
          showEmployee
          emptyFilters={EMPTY_EXCEPTION_FILTERS}
          countActive={exceptionFilterCount}
          onDone={() => setFilterAnchor(null)}
          renderExtra={(draft, change) => (
            <>
              <FilterGroup title="Exception Type">
                <CheckboxGroupField
                  aria-label="Exception Type"
                  value={draft.kinds}
                  options={EXCEPTION_KINDS.map((kind) => ({ code: kind.value, label: kind.label }))}
                  onChange={(codes) => change({ kinds: codes as TimeExceptionKindEnum[] })}
                />
              </FilterGroup>
            </>
          )}
        />
      </Popover>
      {snackbar}
    </Box>
  );
}
