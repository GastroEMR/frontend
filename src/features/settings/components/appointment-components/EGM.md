# appointment-components

## Overview

Presentational and form components for the Settings > Appointments screens: provider availability roster (with provider filter), appointment status list and edit drawer, appointment type list/editor (two-pane), provider availability editing (day slots, date ranges, date-specific overrides, block days) and the cancellation policy card. Data, paging and persistence live in `../../hooks/appointment-hooks/*`; these files render state and own only the react-hook-form + zod form wiring and local UI state. [appointment-status-tab.tsx:AppointmentStatusTab] [appointment-types-tab.tsx:AppointmentTypesTab] [availability-day-slots-tab.tsx:AvailabilityDaySlotsTab]

## Interface

- `AppointmentAvailabilityTable({query, providerFilter, onSelect})` default export; list of providers with slot/block counts, uses `useAppointmentAvailabilityTable`. [appointment-availability-table.tsx:AppointmentAvailabilityTable]
- `AppointmentFiltersPopover({value, onChange})` default export; provider checkbox filter with count badge, Clear and Done. [appointment-filters-popover.tsx:AppointmentFiltersPopover]
- `AppointmentStatusTab({query})` default export; list plus edit drawer plus delete confirm. [appointment-status-tab.tsx:AppointmentStatusTab]
- `AppointmentStatusTable(props)` default export; props rows/page/totalPages/totalRows/rowsPerPage/query/loading/directionFor/onToggleSort/onPageChange/onRowsPerPageChange/onEdit/onDelete. [appointment-status-table.tsx:AppointmentStatusTableProps]
- `AppointmentStatusDrawer({open,onClose,editing,onSubmit,isSaving,onDelete})` default export. [appointment-status-drawer.tsx:AppointmentStatusDrawer]
- `buildAppointmentStatusSchema()` and `AppointmentStatusFormValues`. [appointment-status-schema.ts:buildAppointmentStatusSchema]
- `AppointmentTypesTab({search})`, `AppointmentTypeList({types,selectedId,onSelect,onCreate})`, `AppointmentTypeEditor({type,existingTitles,providerOptions,saveError,isSaving,onSave,onDelete})`. [appointment-types-tab.tsx:AppointmentTypesTab] [appointment-type-list.tsx:AppointmentTypeList] [appointment-type-editor.tsx:AppointmentTypeEditor]
- `buildAppointmentTypeSchema(existingTitles)`, `INSTRUCTIONS_MAX_LENGTH`, re-exports `APPOINTMENT_TITLE_MAX_LENGTH`, `MAX_DURATION_MINUTES`, `MIN_DURATION_MINUTES`, type `AppointmentTypeFormValues`. [appointment-type-schema.ts:buildAppointmentTypeSchema] [appointment-type-schema.ts:INSTRUCTIONS_MAX_LENGTH]
- `AvailabilityDaySlotsTab({providerId})`, `AvailabilityDateRangeCard`, `AvailabilityDayRow`, `AvailabilityDateOverrides` (all default exports; callbacks per range/day/slot). [availability-day-slots-tab.tsx:AvailabilityDaySlotsTab] [availability-date-range-card.tsx:AvailabilityDateRangeCard] [availability-day-row.tsx:AvailabilityDayRow] [availability-date-overrides.tsx:AvailabilityDateOverrides]
- `DAY_GRID`, `SLOT_GRID`, `FIELD_FONT_SIZE`, `FIELD_CAPTION_SX` shared style constants (kept in .ts for fast refresh). [availability-day-slots-styles.ts:SLOT_GRID]
- `AvailabilityBlockDaysTab({providerId})`, `BlockDaysTable({groups,editingId,onEdit,onDelete})`, `buildBlockDaySchema()`, `BlockDayFormValues`, re-export `BLOCK_DAY_TITLE_MAX_LENGTH`. [availability-block-days-tab.tsx:AvailabilityBlockDaysTab] [block-days-table.tsx:BlockDaysTable] [block-day-schema.ts:buildBlockDaySchema]
- `CancellationPolicyTab()` default export, `buildCancellationPolicySchema()`, `CancellationPolicyFormValues`. [cancellation-policy-tab.tsx:CancellationPolicyTab] [cancellation-policy-schema.ts:buildCancellationPolicySchema]

## Invariants

- Status: name trimmed, required, max `STATUS_NAME_MAX_LENGTH`; both colours must parse via `normaliseHex`; duplicate names are left to the API. [appointment-status-schema.ts:buildAppointmentStatusSchema]
- Status drawer defaults to background `#f28b82` with `readableTextOn` font colour; contrast below 4.5:1 only warns, never blocks; submit trims the name then closes the drawer. [appointment-status-drawer.tsx:DEFAULT_BACKGROUND] [appointment-status-drawer.tsx:MIN_CONTRAST] [appointment-status-drawer.tsx:submit]
- Status tab cannot create statuses (system_code is DB-seeded); the drawer is keyed by `editing?.id ?? 'closed'` to remount with fresh defaults; Edit/Delete row actions gated by `settings.manage_appointment_statuses`. [appointment-status-tab.tsx:AppointmentStatusTab] [appointment-status-table.tsx:useItemGate]
- Type title: trimmed, required, max `APPOINTMENT_TITLE_MAX_LENGTH`, case-insensitive unique against other types; instructions max 2000. [appointment-type-schema.ts:buildAppointmentTypeSchema] [appointment-type-schema.ts:INSTRUCTIONS_MAX_LENGTH]
- Type durations are digit-only strings; bounds `MIN_DURATION_MINUTES`..`MAX_DURATION_MINUTES` are checked in minutes (hour unit x60); provider overrides are always minutes and checked against the same bounds. [appointment-type-schema.ts:wholeNumber] [appointment-type-schema.ts:buildAppointmentTypeSchema]
- Type editor: a draft (`DRAFT_ID`) shows Cancel instead of Delete; Save disabled unless `isDirty` and not saving; each provider can be overridden once (added providers are filtered from the picker); new override seeded with the current duration or '30'; Save/Delete/New gated by `settings.manage_appointment_types`. [appointment-type-editor.tsx:AppointmentTypeEditor] [appointment-type-list.tsx:AppointmentTypeList]
- Block day: title required, max `BLOCK_DAY_TITLE_MAX_LENGTH`; dates/times/location required; at least one appointment type and one weekday; end date not before start; end time strictly after start time. [block-day-schema.ts:buildBlockDaySchema]
- Block day add rejects a past start date (`msg.notPast`), edits are exempt; server field errors are mapped snake_case to camelCase onto fields; form resets only when no field was rejected; whole-day defaults `WHOLE_DAY_START`/`WHOLE_DAY_END`. [availability-block-days-tab.tsx:submit] [availability-block-days-tab.tsx:EMPTY_VALUES]
- Day slots: each weekday keeps at least one block (delete disabled when single); backwards (end <= start) and overlapping slots flagged only on enabled days; Location required and at least one appointment type once `showErrors`; copy needs more than one enabled day. [availability-day-row.tsx:AvailabilityDayRow] [availability-date-range-card.tsx:enabledCount]
- Date range: a card opens collapsed unless `isNew`; start is not past (new cards get a today floor), end must be after start and not past; delete confirmed. [availability-date-range-card.tsx:AvailabilityDateRangeCard]
- Date overrides: only one empty-date draft at a time; duplicate dates and past dates are flagged; a date always keeps one slot; fully unavailable dates are Block Days. [availability-date-overrides.tsx:hasEmptyDraft] [availability-date-overrides.tsx:duplicateDates]
- Day slots Save/Discard bar only appears when `isDirty`; Save gated by `settings.edit_availability`; nothing is sent until Save. [availability-day-slots-tab.tsx:AvailabilityDaySlotsTab]
- Cancellation policy: window and fee are whole numbers (a decimal is refused, not rounded); window at least 1 and at most `MAX_CANCELLATION_WINDOW_HOURS` (day unit x24); fee at most `MAX_CANCELLATION_FEE_AMOUNT`; `feeKind` is always saved as 'amount'; Save gated by `settings.edit_cancellation_policy`. [cancellation-policy-schema.ts:buildCancellationPolicySchema] [cancellation-policy-tab.tsx:submit]
- Availability table hides `updatedBy`/`lastUpdatedOn` below md; status table hides `createdDate` below md and `updatedDate` below sm. [appointment-availability-table.tsx:HIDDEN_BELOW_MD] [appointment-status-table.tsx:HIDDEN_BELOW_SM]

## Side Effects

- Network only through hooks: `useAppointmentAvailabilityTable` / `useAvailabilityRows` (provider roster, search, sort, paging). [appointment-availability-table.tsx:useAppointmentAvailabilityTable] [appointment-filters-popover.tsx:useAvailabilityRows]
- Status list/save/delete via `useAppointmentStatuses`; types via `useAppointmentTypes`, CPT lookup via `useCptSearch`; policy via `useCancellationPolicy`. [appointment-status-tab.tsx:useAppointmentStatuses] [appointment-types-tab.tsx:useAppointmentTypes] [appointment-type-editor.tsx:useCptSearch] [cancellation-policy-tab.tsx:useCancellationPolicy]
- Availability via `useAppointmentDaySlots` and `useAppointmentBlockDays`; option lists via `useActiveLocationOptions` and `useAppointmentTypeOptions`. [availability-day-slots-tab.tsx:useAppointmentDaySlots] [availability-block-days-tab.tsx:useAppointmentBlockDays] [availability-day-row.tsx:useActiveLocationOptions]
- Toasts: hook-provided `snackbar` node rendered by the tabs. [appointment-status-tab.tsx:snackbar] [appointment-types-tab.tsx:snackbar] [availability-block-days-tab.tsx:snackbar] [cancellation-policy-tab.tsx:snackbar]
- Navigation: `onSelect(provider)` hands a row click to the page; no router calls. [appointment-availability-table.tsx:onSelect]
- Downloads: None.

## Files

| file | role |
|---|---|
| appointment-availability-table.tsx | Provider availability roster table |
| appointment-filters-popover.tsx | Provider filter button and popover |
| appointment-status-drawer.tsx | Create/edit status drawer with colour preview |
| appointment-status-schema.ts | Zod schema for a status |
| appointment-status-table.tsx | Status table with gated actions |
| appointment-status-tab.tsx | Status tab container |
| appointment-type-editor.tsx | Right-pane type editor form |
| appointment-type-list.tsx | Left-pane type list |
| appointment-type-schema.ts | Zod schema for a type |
| appointment-types-tab.tsx | Types tab, two-pane layout |
| availability-block-days-tab.tsx | Block days form and list |
| availability-date-overrides.tsx | Date-specific hours section |
| availability-date-range-card.tsx | Collapsible date range card |
| availability-day-row.tsx | One weekday with slot rows |
| availability-day-slots-styles.ts | Shared grid style constants |
| availability-day-slots-tab.tsx | Day slots tab with unsaved bar |
| block-day-schema.ts | Zod schema for a block day |
| block-days-table.tsx | Month-grouped block list |
| cancellation-policy-schema.ts | Zod schema for the policy |
| cancellation-policy-tab.tsx | Policy sentence form |
| appointment-type-schema.test.ts, cancellation-policy-schema.test.ts | Tests (not documented) |

## Verification

`npm test` from frontend/. [appointment-type-schema.test.ts] [cancellation-policy-schema.test.ts]
