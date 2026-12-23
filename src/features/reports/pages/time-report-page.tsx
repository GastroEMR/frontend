import { useState } from "react";
import { Badge, Box, Menu, MenuItem, Popover, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import dayjs from "../../../lib/dayjs";
import { useSearchParams } from "react-router-dom";
import {
  CustomButton,
  MaterialSymbol,
  PillTabs,
  actionMenuPaperSx,
  listFilterPopoverPaperSx,
} from "../../../components/common";
import { downloadCsv, toCsv, type CsvColumn } from "../../../lib/csv";
import { useSettingsPracticeProfilesList } from "../../../sdk/settings-practice-profiles";
import { formatDate, formatTime } from "../../../lib/formatters";
import { palette } from "../../../theme/palette";
import SettingsToneChip from "../../settings/components/settings-tone-chip";
import TimeEntryDrawer from "../components/time-report-components/time-entry-drawer";
import TimeReportEntriesTable from "../components/time-report-components/time-report-entries-table";
import TimeReportFiltersPanel from "../components/time-report-components/time-report-filters-panel";
import TimeReportPrintSheet from "../components/time-report-components/time-report-print-sheet";
import TimeReportStats from "../components/time-report-components/time-report-stats";
import { printReport } from "../hooks/use-print-all";
import TimeReportSummaryTable from "../components/time-report-components/time-report-summary-table";
import {
  exceptionBannerSx,
  pinnedHeadSx,
  rangeLineSx,
  scrollBodySx,
  sectionTitleSx,
} from "../components/time-report-components/time-report-styles";
import {
  DEFAULT_PERIOD,
  isPeriod,
  EMPTY_CELL,
  shiftTypeLabel,
  type Period,
} from "../constants/time-report-constants/time-report-constants";
import {
  decimalHours,
  rangeFor,
  SOURCE_COLUMNS,
  type EmployeeTotals,
  type ReportRow,
} from "../hooks/time-report-hooks/time-report-math";
import {
  activeFilterCount,
  useTimeReport,
  type ReportFilters,
} from "../hooks/time-report-hooks/use-time-report";
import { duration } from "../../navbar/components/navbar/time-clock-math";
import ReportHeaderActions from '../components/report-header-actions';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan } from '../../auth/hooks/use-permissions';
import { DATE_FORMAT } from '../../../lib/formatters';

const DAY = "YYYY-MM-DD";
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The two tables, one at a time (KAN-1821); the tab lives in the URL with the filters. */
type ReportTab = "summary" | "entries";
const TABS = [
  { value: "summary", label: "Hours by employee" },
  { value: "entries", label: "Time entry details" },
] as const satisfies readonly { value: ReportTab; label: string }[];

/**
 * The CSV is the two tables on screen, in the same order with the same columns
 * (the Action column has no data), each under its own title and a blank row
 * apart. Hours are decimals (`0.30`, not `0h 18m`): the file feeds the external
 * payroll system (AC11).
 */
const SUMMARY_CSV_COLUMNS: CsvColumn<EmployeeTotals>[] = [
  { header: "Employee", value: (row) => row.employee.full_name || EMPTY_CELL },
  { header: "Days", value: (row) => row.days },
  { header: "Shifts", value: (row) => row.shifts },
  { header: "Break", value: (row) => decimalHours(row.breaks) },
  { header: "Regular", value: (row) => decimalHours(row.regular) },
  { header: "Overtime", value: (row) => decimalHours(row.overtime) },
  // Break + Regular + Overtime, the same Total the screen shows.
  { header: "Total", value: (row) => decimalHours(row.total + row.breaks) },
];

const ENTRIES_CSV_COLUMNS: CsvColumn<ReportRow>[] = [
  { header: "Date", value: (row) => formatDate(row.shift.start.toISOString()) },
  { header: "Employee", value: (row) => row.employee.full_name || EMPTY_CELL },
  { header: "Clock In", value: (row) => formatTime(row.shift.start.toISOString()) },
  {
    header: "Clock Out",
    value: (row) => (row.shift.end ? formatTime(row.shift.end.toISOString()) : "Not recorded"),
  },
  { header: "Break", value: (row) => decimalHours(row.breaks) },
  { header: "Total Hours", value: (row) => decimalHours(row.worked) },
  { header: "Type", value: (row) => shiftTypeLabel(row.shiftType) },
  { header: "Notes", value: (row) => row.shift.notes || EMPTY_CELL },
  // Manual / Manual Reason / Adjusted / Adjusted Reason, as the table shows them (KAN-2534, KAN-2537).
  ...SOURCE_COLUMNS,
];

/**
 * The timesheet behind the navbar clock. Filters live in the URL so Back and
 * Refresh keep the report; the navbar's "View report" lands on `DEFAULT_PERIOD`.
 */
export default function TimeReportPage() {
  const [params, setParams] = useSearchParams();
  const [exceptionsOnly, setExceptionsOnly] = useState(false);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(null);
  /** The entry drawer: a row to correct, `'new'` to add, or closed. */
  const [entry, setEntry] = useState<ReportRow | "new" | null>(null);

  const filters: ReportFilters = {
    period: isPeriod(params.get("period"))
      ? (params.get("period") as Period)
      : DEFAULT_PERIOD,
    from: params.get("from") ? dayjs(params.get("from")) : null,
    to: params.get("to") ? dayjs(params.get("to")) : null,
    employee: params.get("employee"),
  };
  /*
   * A row clicked in the summary opens that person's report without filling
   * the Employee filter in (KAN-1732): it lives in `focus`, the filter only
   * ever holds what the reader picked in the panel. Picking or clearing an
   * employee there drops the focus.
   */
  const focus = params.get("focus");
  const shownEmployee = filters.employee ?? focus;
  const tab: ReportTab = params.get("tab") === "entries" ? "entries" : "summary";
  const writeParams = (merged: ReportFilters, nextFocus: string | null, nextTab: ReportTab = tab) =>
    setParams(
      {
        period: merged.period,
        ...(merged.from ? { from: merged.from.format(DAY) } : {}),
        ...(merged.to ? { to: merged.to.format(DAY) } : {}),
        ...(merged.employee ? { employee: merged.employee } : {}),
        ...(nextFocus ? { focus: nextFocus } : {}),
        ...(nextTab === "entries" ? { tab: nextTab } : {}),
      },
      { replace: true },
    );
  const setFilters = (next: Partial<ReportFilters>) =>
    writeParams({ ...filters, ...next }, "employee" in next ? null : focus);

  // A custom period only reaches the URL with both dates (the panel's Done
  // waits for them); today stands in only for a hand-edited link.
  const range = rangeFor(filters.period, filters.from ?? dayjs(), filters.to ?? dayjs());
  const canEdit = useCan("reports.edit_time_entry");
  const report = useTimeReport({
    range,
    employee: shownEmployee,
    exceptionsOnly,
  });
  const last = range.to.subtract(1, "day");
  const rangeLabel =
    filters.period === "this_month"
      ? range.from.format("MMMM YYYY")
      : filters.period === "today"
        ? range.from.format(DATE_FORMAT)
        : `${range.from.format(DATE_FORMAT)} — ${last.format(DATE_FORMAT)}`;
  const employeeName = report.employees.find(
    (row) => row.uuid === shownEmployee,
  )?.name;
  const filterCount = activeFilterCount(filters);

  /** Closes the Export menu, then runs the choice. */
  const pick = (choice: () => void) => () => {
    setExportAnchor(null);
    choice();
  };
  // Same practice the print sheet names; the query is shared, so this costs no extra request.
  const practiceName = useSettingsPracticeProfilesList().data?.data[0]?.name ?? "";
  const quote = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const exportCsv = () =>
    downloadCsv(
      `time-report-${range.from.format(DAY)}-to-${last.format(DAY)}.csv`,
      [
        // Who, what period and when — the same heading the printed sheet carries (KAN-2113 AC4).
        quote(practiceName),
        quote(`Time Report — ${employeeName ?? report.scopeLabel} · ${rangeLabel}`),
        quote(`Generated ${dayjs().format("MM-DD-YYYY h:mm A")}`),
        "",
        '"Hours by employee"',
        toCsv(report.byEmployee, SUMMARY_CSV_COLUMNS),
        "",
        '"Time entry details"',
        toCsv(report.rows, ENTRIES_CSV_COLUMNS),
      ].join("\r\n"),
    );

  return (
    <Box
      sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
      {/* The whole live report is screen-only: what prints is the sheet below. */}
      <Box
        data-no-print
        sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
      >
        <ReportHeaderActions>
          <Badge
            badgeContent={filterCount}
            color="primary"
            invisible={filterCount === 0}
            sx={{
              "& .MuiBadge-badge": {
                fontSize: 10,
                height: 16,
                minWidth: 16,
              },
            }}
          >
            <CustomButton
              variant="outline"
              icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />}
              onClick={(event) => setFilterAnchor(event.currentTarget)}
              aria-label={
                filterCount ? `Filters, ${filterCount} applied` : "Filters"
              }
            >
              Filters
            </CustomButton>
          </Badge>

          <PermissionGate permission="reports.export_time_report">
            <CustomButton
              variant="outline"
              icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
              onClick={(event) => setExportAnchor(event.currentTarget)}
              aria-haspopup="menu"
            >
              Export
              <KeyboardArrowDownIcon sx={{ fontSize: 16, ml: 0.5 }} />
            </CustomButton>
          </PermissionGate>

          <PermissionGate permission="reports.edit_time_entry">
            <CustomButton
              icon={<AddIcon sx={{ fontSize: 16 }} />}
              onClick={() => setEntry("new")}
            >
              Add entry
            </CustomButton>
          </PermissionGate>
        </ReportHeaderActions>

        <Box sx={pinnedHeadSx}>
          {/* Section-sized: the page h1 and the rail already say "Reports". */}
          <Typography component="h2" sx={sectionTitleSx}>
            Time Report
          </Typography>
          <Box sx={rangeLineSx}>
            {employeeName ? (
              <>
                <SettingsToneChip label={employeeName} tone="brand" outlined />
                <CustomButton
                  variant="text"
                  size="sm"
                  onClick={() => setFilters({ employee: null })}
                >
                  All employees
                </CustomButton>
              </>
            ) : (
              <span>{report.scopeLabel}</span>
            )}
            <span>· {rangeLabel}</span>
            {!report.isLoading && (
              <span>
                · {plural(report.totals.shifts, "shift")} ·{" "}
                {plural(report.totals.days, "day")} ·{" "}
                {duration(report.totals.average)} avg/day
              </span>
            )}
          </Box>
        </Box>

        <Box sx={scrollBodySx}>
          {report.exceptions.length > 0 && (
            <Box role="status" sx={exceptionBannerSx}>
              <MaterialSymbol name="warning" size={20} />
              <span>
                {report.exceptions.length === 1
                  ? "1 entry has no clock-out"
                  : `${report.exceptions.length} entries have no clock-out`}
                {" — totals are wrong until fixed."}
              </span>
              <Box sx={{ ml: "auto" }}>
                <CustomButton
                  variant="text"
                  size="sm"
                  onClick={() => setExceptionsOnly((value) => !value)}
                >
                  {exceptionsOnly ? "Show all" : "Show only these"}
                </CustomButton>
              </Box>
            </Box>
          )}

          <TimeReportStats
            totals={report.totals}
            loading={report.isLoading}
          />

          <Box sx={{ flexShrink: 0 }}>
            <PillTabs
              value={tab}
              options={TABS}
              onChange={(next) => writeParams(filters, focus, next)}
              ariaLabel="Time report tables"
            />
          </Box>

          {tab === "summary" ? (
            <TimeReportSummaryTable
              rows={report.byEmployee}
              loading={report.isLoading}
              // An employee's row opens their entries: the hours are already on this row.
              onSelect={report.isAdmin && !shownEmployee ? (uuid) => writeParams(filters, uuid, "entries") : undefined}
            />
          ) : (
            <TimeReportEntriesTable
              rows={report.rows}
              loading={report.isLoading}
              filtered={filterCount > 0 || exceptionsOnly}
              // Read-only for everyone else: no action column at all (AC5).
              onEdit={canEdit ? setEntry : undefined}
            />
          )}
        </Box>
      </Box>

      <TimeReportPrintSheet
        rows={report.rows}
        byEmployee={report.byEmployee}
        totals={report.totals}
        employeeName={employeeName ?? report.scopeLabel}
        rangeLabel={rangeLabel}
      />

      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}
      >
        <TimeReportFiltersPanel
          filters={filters}
          onChange={setFilters}
          employees={report.employees}
          showEmployee={report.isAdmin}
          onDone={() => setFilterAnchor(null)}
        />
      </Popover>

      <Menu
        open={exportAnchor !== null}
        anchorEl={exportAnchor}
        onClose={() => setExportAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: actionMenuPaperSx } }}
      >
        <MenuItem
          disabled={report.rows.length === 0}
          onClick={pick(exportCsv)}
        >
          <FileDownloadOutlinedIcon sx={{ fontSize: 18, color: palette.text.secondary }} />
          Export CSV
        </MenuItem>
        <MenuItem
          disabled={report.rows.length === 0}
          onClick={pick(() => void printReport("Time Report"))}
        >
          <PrintOutlinedIcon sx={{ fontSize: 18, color: palette.text.secondary }} />
          Print
        </MenuItem>
      </Menu>

      <TimeEntryDrawer
        open={entry !== null}
        employees={report.employees}
        editing={entry === "new" || entry === null ? undefined : entry}
        saving={report.isAdding}
        onClose={() => setEntry(null)}
        onSave={report.addEntry}
        onAdjust={report.adjustEntry}
      />
      {report.snackbar}
    </Box>
  );
}
