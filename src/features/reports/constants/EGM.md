# constants

## Overview
Static configuration for the Reports feature: the report catalogue with per-report permissions, the shared period/business options and date-range helper, and the declarative configs and grouping logic behind the General count reports. Time Report vocabulary is in the child directory.

## Interface
Child: [time-report-constants/EGM.md]
- [report-catalogue.ts:REPORTS] ordered rail entries (id, label, optional permission).
- [report-catalogue.ts:ReportEntry] entry type.
- [report-catalogue.ts:DEFAULT_REPORT] id of the first entry (`general`).
- [report-period.ts:PERIOD_OPTIONS], [report-period.ts:BUSINESS_OPTIONS] select options.
- [report-period.ts:DAY], [report-period.ts:MAX_RANGE_DAYS] date format and the 366-day cap.
- [report-period.ts:periodRange] `[from, to)` for a period, week/month/quarter/year or a clamped custom range.
- [report-period.ts:optionsFor] "All" option plus sorted distinct non-blank values.
- [general-reports.ts:SERVICE_COUNT], [general-reports.ts:PROCEDURE_PATIENT_COUNT], [general-reports.ts:APPOINTMENT_COUNT] report configs.
- [general-reports.ts:countRows] groups items into table rows with counts.
- [general-reports.ts:valuesOf] dimension values for an item, blanks as "None".
- [general-reports.ts:NONE] and types `CountItem`, `CountDimension`, `CountMeasure`, `CountReportConfig`, `CountRow`.

## Invariants
- A custom range never exceeds 366 days and an end before the start becomes that one day [report-period.ts:periodRange].
- A blank dimension value is counted as "None", never dropped [general-reports.ts:valuesOf].
- Each item lands in exactly one row; with no measures each item is its own row (index in the key) [general-reports.ts:countRows].
- Rows sort newest date first, then by the other columns, when a date column is shown [general-reports.ts:countRows].
- Service and Procedure counts include only completed visits; Appointment Count includes no-show, cancelled or rescheduled [general-reports.ts:SERVICE_COUNT], [general-reports.ts:APPOINTMENT_COUNT].
- `DEFAULT_REPORT` is whichever entry is first in `REPORTS` [report-catalogue.ts:DEFAULT_REPORT].
- Option lists exclude '' and '—' values and sort numerically-aware [report-period.ts:optionsFor].

## Side Effects
- Reads the browser timezone at module load [general-reports.ts:TIMEZONE]. No network or UI effects.

## Verification
`npm test` from `frontend/` (covers [general-reports.test.ts]).
