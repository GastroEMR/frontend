# components

## Overview
Report bodies for the Reports screen, plus the shared header-actions portal and styles. Each server-backed report (End of year AR, Productivity Analysis, DPGI TB/RRM, Patient by Carrier, Payment Analysis, Posted Procedures, Appointment Cancellations, quality measures, CAHPS, General counts) owns its period/filter state, fetches via a generated SDK hook, filters and totals rows client-side, and offers CSV export and print. Time Report pieces live in the child directory.

## Interface
Child: [time-report-components/EGM.md]
- [ar-activity-table.tsx:default] A/R activity grouped by a "Report by" dimension, with month/year-to-date columns and a Total row.
- [ar-activity-table.tsx:ReportBy] option type for the grouping dimension.
- [appointment-cancellation-report.tsx:default] cancelled and no-show visits for a period, with group-by, filters, CSV and print.
- [appointment-cancellation-print-sheet.tsx:default] print-only table of all filtered cancellation rows under the letterhead.
- [cahps-report-table.tsx:default] OAS CAHPS eligible/excluded patient view; export downloads the CSV and records it as sent.
- [count-report.tsx:default] generic General count report driven by a `CountReportConfig`.
- [general-report.tsx:default] URL-tabbed host for the three General count reports.
- [patient-by-carrier-table.tsx:default] patients per carrier with percentage and a Total row.
- [payment-analysis-table.tsx:default] every payment in the period with filters, DOS range and grouping.
- [posted-procedures-table.tsx:default] posted charge lines with balances, filters and grouping.
- [procedure-activity-table.tsx:default] charge lines with WRVU and money columns for DPGI TB, RRM and RRM Procedures.
- [quality-report-table.tsx:default] colonoscopy quality measure (ADR or ASC-09), summary by group or per-procedure view.
- [filter-badge.tsx:default] count badge wrapper for filter buttons.
- [filter-count.ts:countApplied] number of filter keys differing from defaults, with a skip list.
- [report-actions-slot.ts:ReportActionsSlot] context holding the page-head DOM node.
- [report-header-actions.tsx:default] portals its children into that slot.
- [reports-styles.ts] page, rail, drawer, pane and head sx objects.
- [end-of-year-ar-table-styles.ts] shared table, tile, total-row and count-report sx objects.

## Invariants
- The period fetched for ranged reports is derived by `periodRange`, so the request never exceeds the server's day cap [../constants/report-period.ts:periodRange].
- Tiles, table, CSV and print all derive from the same filtered row array in each report, e.g. [appointment-cancellation-report.tsx:AppointmentCancellationReport], [payment-analysis-table.tsx:PaymentAnalysisTable].
- Filter and group changes apply only on Done (draft/applied split) and reset the page to 0 [posted-procedures-table.tsx:PostedProceduresTable].
- Export CSV is rendered only for users holding `reports.export_reports` [ar-activity-table.tsx:ArActivityTable] (same gate in each report) and is disabled with no rows.
- `ReportHeaderActions` renders nothing until the page head slot exists [report-header-actions.tsx:ReportHeaderActions].
- The Total row is appended to the visible page, only when there are rows [ar-activity-table.tsx:ArActivityTable], [patient-by-carrier-table.tsx:PatientByCarrierTable].
- `CountReport` is remounted per tab via `key`, so each report starts with fresh filters [general-report.tsx:GeneralReport].
- CAHPS export disables while the mark-sent mutation is pending [cahps-report-table.tsx:CahpsReportTable].

## Side Effects
- Network reads via SDK hooks: [ar-activity-table.tsx:ArActivityTable] (billing AR activity), [appointment-cancellation-report.tsx:AppointmentCancellationReport], [count-report.tsx:CountReport] (appointment activity), [patient-by-carrier-table.tsx], [payment-analysis-table.tsx], [posted-procedures-table.tsx], [procedure-activity-table.tsx], [quality-report-table.tsx], [cahps-report-table.tsx].
- Network write: CAHPS export posts "sent" and invalidates the CAHPS query [cahps-report-table.tsx:CahpsReportTable].
- Toasts: success/error snackbar after CAHPS mark-sent [cahps-report-table.tsx:CahpsReportTable].
- CSV file downloads in every report's Export CSV button, e.g. [count-report.tsx:CountReport].
- `window.print()` in the Print button of AR, Cancellation, CAHPS, Patient by Carrier, Payment Analysis, Posted Procedures, Procedure Activity and Quality reports.
- Print sheet reads print config and the practice profile [appointment-cancellation-print-sheet.tsx:AppointmentCancellationPrintSheet].
- Portals content into the page head [report-header-actions.tsx:ReportHeaderActions].

## Verification
`npm test` from `frontend/`.
