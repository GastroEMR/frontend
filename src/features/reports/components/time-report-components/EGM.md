# time-report-components

## Overview
Presentational pieces of the Time Report and Time Exceptions screens: the filters panel, stat tiles, summary/entries/exceptions/patterns tables, a print sheet, and the add/adjust time-entry drawer with its zod schema. They receive rows and callbacks from `pages/` and the `hooks/time-report-hooks` math; only the drawer, the print sheet and the permission-gated row menu touch anything outside props.

## Interface
- [add-time-entry-schema.ts:addTimeEntrySchema] zod schema for the entry form, including break/clock-in/clock-out cross-field rules.
- [add-time-entry-schema.ts:AddTimeEntryValues] form value type inferred from the schema.
- [add-time-entry-schema.ts:breakMinutesBetween] whole minutes between two ISO instants, floored at 0.
- [add-time-entry-schema.ts:toAdjust] form values to the `PatchedShiftAdjust` payload shared by create and edit.
- [add-time-entry-schema.ts:toManualEntry] `toAdjust` plus `user`, as a `ManualEntry`.
- [time-entry-drawer.tsx:default] drawer that adds a shift or, with `editing`, corrects one; shows correction history.
- [time-exception-patterns-table.tsx:default] per-employee exception counts with a "Repeated" chip.
- [time-exceptions-table.tsx:default] server-paged review queue (employee, type chip, when, details).
- [time-report-entries-table.tsx:default] client-paged shift detail table with responsive column hiding and an optional Adjust action.
- [time-report-filters-panel.tsx:default] generic date-range/employee filter panel with `renderExtra` for report-specific groups.
- [time-report-print-sheet.tsx:default] screen-hidden, print-only document of the whole filtered report under the default letterhead.
- [time-report-stats.tsx:default] four hours tiles (or skeletons while loading).
- [time-report-styles.ts] shared sx objects (`pinnedHeadSx`, `scrollBodySx`, `rangeLineSx`, `tableSectionSx`, `sectionTitleSx`, `employeeCellSx`, `employeeRoleSx`, `exceptionBannerSx`, `printTotalsSx`, `formGridSx`, `breakRowSx`).
- [time-report-summary-table.tsx:default] one row per employee with totals; optional row click.

## Invariants
- A manual entry needs employee, shift type, clock in, clock out and a reason; reason `other` also requires a note [add-time-entry-schema.ts:addTimeEntrySchema].
- Clock in and clock out cannot be in the future and clock out must be after clock in [add-time-entry-schema.ts:addTimeEntrySchema].
- Break start and end are both set or both empty, end after start, and inside the shift; otherwise a total break must be shorter than the shift [add-time-entry-schema.ts:addTimeEntrySchema].
- Create and edit send the same fields built by one function [add-time-entry-schema.ts:toAdjust].
- When both break times are set the total-minutes field is disabled and overwritten from them [time-entry-drawer.tsx:TimeEntryDrawer].
- The drawer employee field is disabled when editing, and the reason is reset to blank on each open [time-entry-drawer.tsx:valuesOf].
- The drawer stays open if the save promise rejects [time-entry-drawer.tsx:TimeEntryDrawer].
- Filters "Done" is disabled for a custom period until both dates are chosen; "Clear" is disabled when no filter is active [time-report-filters-panel.tsx:TimeReportFiltersPanel].
- The entries table has no Action column unless `onEdit` is passed, and the menu item is permission-gated to `reports.edit_time_entry` [time-report-entries-table.tsx:TimeReportEntriesTable].
- The pattern table shows "Repeated" only for keys listed in `row.repeated` [time-exception-patterns-table.tsx:TimeExceptionPatternsTable].

## Side Effects
- Print sheet reads the default print configuration, sets the paper size, and fetches the practice profile [time-report-print-sheet.tsx:TimeReportPrintSheet].
- Drawer resets its form on open or when the edited row changes [time-entry-drawer.tsx:TimeEntryDrawer].
- Drawer calls the `onSave`/`onAdjust` callbacks it is given (the network calls live in the hook) [time-entry-drawer.tsx:TimeEntryDrawer].
- Draft filter state is kept in `useDraftFilters` and committed through `onChange` [time-report-filters-panel.tsx:TimeReportFiltersPanel].

## Verification
`npm test` from `frontend/` (covers [add-time-entry-schema.test.ts]).
