# appointment-hooks

## Overview
Data hooks for the Settings > Appointments screens: availability provider list, per-provider weekly slots and date overrides, block days, appointment types, appointment statuses, the practice cancellation policy and a CPT code search. Each hook wraps generated SDK queries and mutations, maps API rows (`uuid`, snake_case) to the feature's own types, and surfaces toasts through `useSnackbar`. See [../EGM.md](../EGM.md) for the sibling hooks.

## Interface
- `useAvailabilityRows(): { rows: ProviderAvailability[]; isLoading }` [appointment-use-availability-table.ts:useAvailabilityRows]
- `useAppointmentAvailabilityTable(query: string, providerFilter: ProviderFilter)` returns `{ rowsPerPage, visibleRows, totalRows, totalPages, page, isLoading, directionFor, handleToggleSort, handlePageChange, handleRowsPerPageChange }` [appointment-use-availability-table.ts:useAppointmentAvailabilityTable]
- `ProviderFilter = string[]` and `EMPTY_PROVIDER_FILTER` [appointment-use-availability-table.ts:ProviderFilter]
- `useAppointmentBlockDays(providerId)` returns `{ blocks, groups, editing, editingId, isLoading, snackbar, setEditingId, handleSubmit(draft): Promise<Record<string,string>>, isSaving, handleDelete }` [appointment-use-block-days.ts:useAppointmentBlockDays]
- `groupBlockDaysByMonth(blocks): BlockDayGroup[]`; types `BlockDayDraft`, `BlockDayGroup` [appointment-use-block-days.ts:groupBlockDaysByMonth]
- `useAppointmentDaySlots(providerId)` returns state (`ranges, overrides, conflicts, showErrors, lastAddedRangeId, providerName, isLoading, isDirty, isSaving, snackbar`) and handlers (`handleSave, handleDiscard, handleAddRange, handleDeleteRange, handleRangeDatesChange, handleToggleDay, handleAddSlot, handleDeleteSlot, handleSlotChange, handleCopyDay, handleAddOverride, handleDeleteOverride, handleOverrideDateChange, handleAddOverrideSlot, handleDeleteOverrideSlot, handleOverrideSlotChange`) [appointment-use-day-slots.ts:useAppointmentDaySlots]
- Pure helpers `emptyWeek, fromApi, toApiBody, rangeConflicts, startsInPast, endsInPast, overrideInPast, hasBlockingErrors`; type `SlotPatch` [appointment-use-day-slots.ts:hasBlockingErrors]
- `useAppointmentStatuses({ query })` returns table state spread plus `{ saveError, snackbar, handleSubmit(draft, id|null), handleDelete, isSaving }` [appointment-use-statuses.ts:useAppointmentStatuses]
- `useAppointmentTypes(search)` returns `{ types, selected, selectedId, providerOptions, isLoading, isSaving, saveError, snackbar, setSelectedId, handleSave, handleCreate, handleDelete }`; exports `DRAFT_ID`, `AppointmentTypeDraft` [appointment-use-types.ts:useAppointmentTypes]
- `useCancellationPolicy()` returns `{ policy, isLoading, loadError, isSaving, save(policy): Promise<boolean>, snackbar }` [appointment-use-cancellation-policy.ts:useCancellationPolicy]
- `useCptSearch()` returns `{ options: {key,value,chip}[], setQuery, loading, loadMore }` [appointment-use-cpt-search.ts:useCptSearch]

## Invariants
- Availability lists always request `status: 'active'` (KAN-1733); page is sent 1-based (`page + 1`); `ordering` is sent only once a column is sorted, mapped `name -> name`, `lastUpdatedOn -> last_updated` [appointment-use-availability-table.ts:useAppointmentAvailabilityTable] [appointment-use-availability-table.ts:ORDERING]
- Page index is derived from a `filterSignature` (search, filter, sort, rowsPerPage) so any filter change resets to page 0 without an effect; search is debounced 300 ms and uses `keepPreviousData` [appointment-use-availability-table.ts:useAppointmentAvailabilityTable]
- Unpaged lists use `page_size: 200` (providers, types, block days) [appointment-use-availability-table.ts:useAvailabilityRows] [appointment-use-types.ts:useAppointmentTypes] [appointment-use-block-days.ts:useAppointmentBlockDays]
- Block days are grouped client-side by start month, oldest first, ties by title (`localeCompare`, base sensitivity); default times `00:00`/`20:00`; empty location sent as `null` [appointment-use-block-days.ts:groupBlockDaysByMonth] [appointment-use-block-days.ts:fromApiBlockDay] [appointment-use-block-days.ts:toApiBody]
- Slot schedule is one state object seeded once per provider (`seeded` ref); past ranges and overrides are dropped on load; save is refused while `hasBlockingErrors` (overlaps, past starts/ends, missing fields, end before start, duplicate override dates, incomplete slot) and only complete slots and enabled days are sent; `handleAddRange` starts today or the day after the last end, open-ended [appointment-use-day-slots.ts:useAppointmentDaySlots] [appointment-use-day-slots.ts:toApiBody] [appointment-use-day-slots.ts:fromApi] [appointment-use-day-slots.ts:hasBlockingErrors]
- A day's slot list is never emptied; deleting the last slot blanks it (override slots get a fresh `emptySlot()`); `handleCopyDay` copies only onto other enabled days with fresh ids [appointment-use-day-slots.ts:handleDeleteSlot] [appointment-use-day-slots.ts:handleDeleteOverrideSlot] [appointment-use-day-slots.ts:handleCopyDay]
- Timezone for saved times comes from `detectTimezone()` on block-day and slot saves [appointment-use-block-days.ts:handleSubmit] [appointment-use-day-slots.ts:handleSave]
- Status `updatedDate` is blank unless `updated_at` differs from `created_at` by at least 1 s; `system_code` is never sent [appointment-use-statuses.ts:fromApi] [appointment-use-statuses.ts:toApiBody]
- Appointment type: duration displays as hours only when >= 60 and a whole hour multiple, default 30 min; overrides for providers missing from the full provider list are dropped; the unsaved draft is held outside `types` under `DRAFT_ID`; first row auto-selected when nothing chosen; new-type color cycles `palette.swatchGrid[1]` [appointment-use-types.ts:fromApi] [appointment-use-types.ts:useAppointmentTypes] [appointment-use-types.ts:handleCreate]
- Cancellation policy: `fee_kind` always sent as `'amount'` [appointment-use-cancellation-policy.ts:toApiBody]
- CPT search: `code_type: 'CPT'`, `status: 1`, `page_size: 50`, debounced [appointment-use-cpt-search.ts:useCptSearch]
- Sort cycling and `useMasterServerTable` come from the master hooks [appointment-use-availability-table.ts:toggleSort] [appointment-use-statuses.ts:useMasterServerTable]; status table orders by `name`, `created_at`, `updated_at` [appointment-use-statuses.ts:useAppointmentStatuses]

## Side Effects
- Block-day writes invalidate the provider's block-day list key and the availability providers list key; toasts `Block day added./updated./deleted.` or `describeApiError` on failure [appointment-use-block-days.ts:invalidate] [appointment-use-block-days.ts:mutation]
- Slot save PUTs via `useSettingsAvailabilityProvidersSlotsUpdate`, then invalidates providers list and that provider's slots retrieve key; toasts `Availability saved.` / `Fix the highlighted fields before saving.` [appointment-use-day-slots.ts:handleSave]
- Status create/patch/destroy invalidate the statuses list key; create jumps to page 0 [appointment-use-statuses.ts:invalidate] [appointment-use-statuses.ts:handleSubmit]
- Type create/patch/destroy invalidate the types list key; create selects the returned `uuid` and clears the draft; toasts per action [appointment-use-types.ts:invalidate] [appointment-use-types.ts:handleSave]
- Cancellation policy PATCH, then awaits invalidation of the retrieve key and toasts `Cancellation policy saved.` [appointment-use-cancellation-policy.ts:save]
- CPT search calls `settingsMasterCodesList` through `usePagedList` [appointment-use-cpt-search.ts:useCptSearch]

## Files
| file | role |
|---|---|
| appointment-use-availability-table.ts | Provider availability list (search, filter, sort, page) and unpaged provider rows |
| appointment-use-block-days.ts | Provider block days CRUD and month grouping |
| appointment-use-cancellation-policy.ts | Singleton cancellation policy load/save |
| appointment-use-cpt-search.ts | Debounced paged CPT code picker options |
| appointment-use-day-slots.ts | Weekly ranges and date overrides editor state, validation, bulk save |
| appointment-use-statuses.ts | Appointment status table and writes |
| appointment-use-types.ts | Appointment type list, draft, selection and writes |

## Verification
Run `npm test` from `frontend/`.
