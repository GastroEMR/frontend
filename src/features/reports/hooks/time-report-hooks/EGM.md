# time-report-hooks

## Overview
Data layer for the Time Report and Time Exceptions screens. `time-report-math` is pure arithmetic (date ranges, row building, daily overtime, totals, CSV-shared source columns); `use-time-report` fetches shifts and runs add/adjust mutations with permission-based scoping; `use-time-exceptions` fetches the server-paged exception queue and pattern counts.

## Interface
- [time-report-math.ts:rangeFor] date window for a period preset.
- [time-report-math.ts:startOfWeek] Monday 00:00 of a date's week.
- [time-report-math.ts:buildRows] API shifts to `ReportRow`s with status, worked/break/overtime ms.
- [time-report-math.ts:inRange], [time-report-math.ts:totalsOf], [time-report-math.ts:byEmployee], [time-report-math.ts:summaryTiles], [time-report-math.ts:decimalHours] range filter, totals, per-employee totals, seven summary tiles, CSV hours.
- [time-report-math.ts:SOURCE_COLUMNS] Manual / Manual Reason / Adjusted / Adjusted Reason column definitions.
- [time-report-math.ts:DateRange], `ReportRow`, `RowStatus`, `Totals`, `EmployeeTotals` types.
- [use-time-report.ts:useTimeReport] shifts, rows, totals, employees, add/adjust mutations and snackbar.
- [use-time-report.ts:EMPTY_REPORT_FILTERS], [use-time-report.ts:activeFilterCount], types `ReportFilters`, `Employee`.
- [use-time-exceptions.ts:useTimeExceptions] exception list with paging, patterns and counts.
- [use-time-exceptions.ts:EMPTY_EXCEPTION_FILTERS], [use-time-exceptions.ts:exceptionFilterCount], [use-time-exceptions.ts:exceptionParams], [use-time-exceptions.ts:countsByGroup], type `ExceptionFilters`.

## Invariants
- Non-custom ranges derive from `now`, and a custom end before the start collapses to one day, end exclusive [time-report-math.ts:rangeFor].
- A shift with no end started today is `running`, an older one is `needs_review`; a missing punch contributes 0 worked and 0 break [time-report-math.ts:buildRows].
- Overtime-typed shifts are fully overtime; other shifts count only time past 8 hours per employee per start day [time-report-math.ts:dailyOvertime].
- Running shifts are excluded from every figure and row [use-time-report.ts:useTimeReport].
- Only users with `reports.view_all_time` send a `user` param ('all' by default); others see only their own employee entry [use-time-report.ts:useTimeReport].
- The staff list is fetched only when the user can view all time or edit entries [use-time-report.ts:useTimeReport].
- Exception queries bound `since`/`until` by range and send `kind` only when kinds are chosen [use-time-exceptions.ts:exceptionParams].
- Changing page size resets to page 0; `totalPages` is at least 1 [use-time-exceptions.ts:useTimeExceptions].

## Side Effects
- GET shifts and staff list [use-time-report.ts:useTimeReport]; GET exceptions, patterns and staff list [use-time-exceptions.ts:useTimeExceptions].
- POST manual entry and PATCH shift adjust; both invalidate the shifts list [use-time-report.ts:useTimeReport].
- Success and error snackbars on add/adjust [use-time-report.ts:useTimeReport].
- Reads the stored auth session for the current user [use-time-report.ts:useTimeReport].
- Page-1 results stay visible while the next exceptions page loads (`keepPreviousData`) [use-time-exceptions.ts:useTimeExceptions].

## Verification
`npm test` from `frontend/` (covers [time-report-math.test.ts], [use-time-exceptions.test.ts]).
