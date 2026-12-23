import { useState, type ReactNode } from 'react';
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
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingAppointmentsActivityRetrieve } from '../../../sdk/scheduling-appointments';
import PermissionGate from '../../auth/components/permission-gate';
import { BUSINESS_FILTER_OPTIONS, matchesBusiness, DAY, MAX_RANGE_DAYS, PERIOD_OPTIONS, optionsFor, periodRange } from '../constants/report-period';
import { countRows, valuesOf, type CountReportConfig, type CountRow } from '../constants/general-reports';
import {
  countReportFilterGridSx,
  countReportCellSx,
  countReportTabRowSx,
  countReportTotalSx,
  endOfYearArPageSx,
  endOfYearArSummaryItemSx,
  endOfYearArSummaryLabelSx,
  endOfYearArSummarySx,
  endOfYearArSummaryValueSx,
  endOfYearArTableSx,
} from './end-of-year-ar-table-styles';
import ReportHeaderActions from './report-header-actions';
import { usePrintAll } from '../hooks/use-print-all';
import FilterBadge from './filter-badge';
import { DATE_FORMAT } from '../../../lib/formatters';

const TIMEZONE = detectTimezone();
const dateControlSx = { width: 170, flexShrink: 0 };
const selectControlSx = { width: 160, flexShrink: 0 };
const businessControlSx = { width: 160, flexShrink: 0 };

/**
 * A General report: the period's visits (`appointments/activity/`), narrowed by
 * every filter, one row per distinct combination of its columns with that row's
 * counts. The server reads the period; filtering and grouping happen here, so the
 * options always match the rows and the tiles, table and CSV agree.
 */
export default function CountReport({ config, tabs }: { config: CountReportConfig; tabs?: ReactNode }) {
  const { dimensions, measures } = config;
  const filterable = dimensions.filter((dimension) => dimension.filterable !== false);
  const noFilters = Object.fromEntries(filterable.map((dimension) => [dimension.key, 'all']));

  const [page, setPage] = useState(0);
  const [printing, printAll] = usePrintAll(config.title);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [period, setPeriod] = useState('month');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [customEndDate, setCustomEndDate] = useState<Dayjs | null>(dayjs());
  const [business, setBusiness] = useState('all');
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string>>(noFilters);
  const [draftFilters, setDraftFilters] = useState<Record<string, string>>(noFilters);
  const [groupBy, setGroupBy] = useState(config.defaultGroupBy);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);

  const [from, to] = periodRange(period, selectedDate ?? dayjs(), customEndDate);
  const last = to.subtract(1, 'day');
  const report = useSchedulingAppointmentsActivityRetrieve(
    { date_from: from.format(DAY), date_to: last.format(DAY), timezone: TIMEZONE },
    { query: { placeholderData: keepPreviousData } },
  );
  const rows = (report.data?.data.results ?? []).filter((row) => matchesBusiness(row, business));
  const items = config.items(rows);

  const filteredItems = items.filter((item) =>
    filterable.every((dimension) => appliedFilters[dimension.key] === 'all'
      || valuesOf(dimension, item).includes(appliedFilters[dimension.key])),
  );

  // A grouped report shows the chosen dimension only; the others show every one.
  const shown = groupBy ? [dimensions.find((dimension) => dimension.key === groupBy) ?? dimensions[0]] : dimensions;
  const tableRows = countRows(config, filteredItems, shown);
  const visibleRows = printing ? tableRows : tableRows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  const totals = measures.map((measure) => measure.count(filteredItems));
  const filtered = business !== 'all' || Object.values(appliedFilters).some((value) => value !== 'all');

  const columns: DataTableColumn<CountRow>[] = [
    ...shown.map((dimension, index): DataTableColumn<CountRow> => ({
      id: dimension.key,
      label: dimension.label,
      width: dimension.width,
      // The table keeps cells on one line; a sized column's value wraps inside its own box instead.
      render: (row) => (dimension.width ? <Box sx={countReportCellSx(dimension.width)}>{row.cells[index]}</Box> : row.cells[index]),
    })),
    ...measures.map((measure, index): DataTableColumn<CountRow> => ({
      id: measure.label, label: measure.label, render: (row) => row.counts[index].toLocaleString(),
    })),
  ];
  const csvColumns: CsvColumn<CountRow>[] = [
    ...shown.map((dimension, index) => ({ header: dimension.label, value: (row: CountRow) => row.cells[index] })),
    ...measures.map((measure, index) => ({ header: measure.label, value: (row: CountRow) => String(row.counts[index]) })),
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
      {/* Every record the filters leave: visits, procedure lines or appointments. */}
      <Box sx={countReportTabRowSx}>
        {tabs}
        <Typography sx={countReportTotalSx}>Total Count: {report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : filteredItems.length.toLocaleString()}</Typography>
      </Box>
      {/* A plain list (no measures) has no tiles. */}
      {measures.length > 0 && (
        <TileCarousel component="section" aria-label={`${config.title} totals`} sx={endOfYearArSummarySx(measures.length)}>
          {measures.map((measure, index) => (
            <Box key={measure.label} sx={endOfYearArSummaryItemSx}>
              <Typography sx={endOfYearArSummaryLabelSx}>{measure.label}</Typography>
              <Typography sx={endOfYearArSummaryValueSx}>{report.isLoading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : totals[index].toLocaleString()}</Typography>
            </Box>
          ))}
        </TileCarousel>
      )}
      <ReportHeaderActions>
        <Box sx={selectControlSx}>
          <CustomSelect name={`${config.name}-period`} ariaLabel="Report period" placeholder="Select" value={period} items={PERIOD_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => changePeriod(event.target.value)} />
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
          <CustomSelect name={`${config.name}-business`} ariaLabel="Business" placeholder="Select" value={business} items={BUSINESS_FILTER_OPTIONS} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setBusiness(event.target.value); setPage(0); }} />
        </Box>
        {groupBy && (
          <Box sx={selectControlSx}>
            <CustomSelect name={`${config.name}-group-by`} ariaLabel="Group by" placeholder="Select" value={groupBy} items={dimensions.map((dimension) => ({ value: dimension.key, label: `By ${dimension.label}` }))} enableDeselect={false} bgWhite fontSize="13px" onChange={(event) => { setGroupBy(event.target.value); setPage(0); }} />
          </Box>
        )}
        <FilterBadge count={Object.values(appliedFilters).filter((value) => value !== 'all').length}>
          <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} aria-label={`Filter ${config.title}`} onClick={openFilters}>Filter</CustomButton>
        </FilterBadge>
        <PermissionGate permission="reports.export_reports">
          <CustomButton variant="outline" icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={tableRows.length === 0} onClick={() => downloadCsv(`${config.name}${groupBy ? `-by-${groupBy}` : ''}-${from.format(DAY)}-to-${last.format(DAY)}.csv`, toCsv(tableRows, csvColumns))}>Export CSV</CustomButton>
        </PermissionGate>
        <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} aria-label={`Print ${config.title}`} disabled={tableRows.length === 0} onClick={printAll} />
      </ReportHeaderActions>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <DataTable
          // No title: the selected tab already names the report.
          header={report.data?.data.truncated ? (
            <Typography sx={{ fontSize: 12 }}>Showing the newest 20,000 visits — narrow the period to see the rest.</Typography>
          ) : undefined}
          columns={columns}
          rows={visibleRows}
          getRowKey={(row) => row.key}
          // Every column on one line: the wide Procedure & Patient table scrolls sideways.
          minWidth={(shown.length + measures.length) * 130}
          ariaLabel={`${config.title} table`}
          fillHeight
          loading={report.isLoading}
          error={report.isError}
          filtered={filtered}
          footerWhenEmpty
          tableSx={endOfYearArTableSx}
          footerSx={{ borderTop: 0 }}
          footer={(
            <Paginator
              showWhenEmpty
              page={page}
              totalPages={Math.ceil(tableRows.length / rowsPerPage)}
              totalRecord={tableRows.length}
              defaultSize={rowsPerPage}
              rowsPerPageOptions={[10, 20, 50, 100]}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              onRecordsPerPageChange={(size) => { setRowsPerPage(size); setPage(0); }}
            />
          )}
        />
      </Box>
      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { ...listFilterPopoverPaperSx, p: 0, width: filterable.length > 4 ? 560 : 320 } } }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 560 }}>
          <Box sx={{ ...listFilterPanelBodySx, py: 1.5 }}>
            <Box sx={countReportFilterGridSx(filterable.length > 4 ? 2 : 1)}>
              {filterable.map((dimension) => (
                <Box key={dimension.key}>
                  <CustomLabel label={dimension.label.toUpperCase()} />
                  <CustomSelect
                    name={`${config.name}-filter-${dimension.key}`}
                    ariaLabel={dimension.label}
                    placeholder="Select"
                    value={draftFilters[dimension.key]}
                    // Built from the period's rows, so every option matches at least one; "None" picks the unassigned.
                    items={optionsFor(`All ${dimension.plural}`, items.flatMap((item) => valuesOf(dimension, item)))}
                    enableDeselect={false}
                    searchable
                    searchPlaceholder={`Search ${dimension.plural.toLowerCase()}`}
                    bgWhite
                    fontSize="13px"
                    onChange={(event) => setDraftFilters((current) => ({ ...current, [dimension.key]: event.target.value }))}
                  />
                </Box>
              ))}
            </Box>
          </Box>
          <Box sx={listFilterPanelFooterSx}>
            <CustomButton variant="text" size="sm" onClick={() => setDraftFilters(noFilters)}>Clear</CustomButton>
            <CustomButton size="sm" onClick={applyFilters}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
