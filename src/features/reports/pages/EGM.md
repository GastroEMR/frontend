# pages

## Overview
Route-level screens. `ReportsPage` renders the catalogue rail (filtered by permission) and switches on the `:report` URL param to the chosen report body; `TimeReportPage` and `TimeExceptionsPage` are the two time-clock reports, keeping filters and tab in the URL.

## Interface
- [reports-page.tsx:default] rail plus report pane for `/reports/:report`.
- [time-report-page.tsx:default] Time Report: tiles, summary/entries tabs, filters, CSV/print export, add/adjust drawer.
- [time-exceptions-page.tsx:default] Time Exceptions: pattern tiles, review/patterns tabs, filters incl. exception type.

## Invariants
- An unknown or unpermitted report id redirects to the first permitted report [reports-page.tsx:ReportsPage].
- Rail entries are filtered with each entry's permission [reports-page.tsx:ReportsPage].
- Period, dates, employee, kind and tab are read from the query string; an invalid period falls back to `DEFAULT_PERIOD` and unknown kinds are dropped [time-exceptions-page.tsx:TimeExceptionsPage], [time-report-page.tsx:TimeReportPage].
- URL writes use `replace`, so filter changes do not add history entries [time-report-page.tsx:writeParams], [time-exceptions-page.tsx:writeParams].
- Export and Add entry buttons require `reports.export_time_report` / `reports.edit_time_entry`; the Edit action is passed only to users with `reports.edit_time_entry` [time-report-page.tsx:TimeReportPage].
- Clicking a summary row only drills in for admins with no employee selected; it sets `focus` without touching the Employee filter [time-report-page.tsx:TimeReportPage].
- Export CSV is disabled with no rows [time-report-page.tsx:TimeReportPage].
- The live Time Report is `data-no-print`; the print sheet is what prints [time-report-page.tsx:TimeReportPage].

## Side Effects
- Navigation: redirect from invalid report ids [reports-page.tsx:ReportsPage]; query-string updates for filters/tab [time-report-page.tsx:TimeReportPage], [time-exceptions-page.tsx:TimeExceptionsPage]; rail links close the drawer [reports-page.tsx:ReportsPage].
- CSV download of both Time Report tables [time-report-page.tsx:exportCsv].
- `window.print()` from the Export menu [time-report-page.tsx:TimeReportPage].
- Network via child hooks: shifts, practice profile, exceptions [time-report-page.tsx:TimeReportPage], [time-exceptions-page.tsx:TimeExceptionsPage].
- Toasts via `report.snackbar` from add/adjust [time-report-page.tsx:TimeReportPage].
- Scrolls the open rail row into view [reports-page.tsx:ReportsPage].

## Verification
`npm test` from `frontend/`.
