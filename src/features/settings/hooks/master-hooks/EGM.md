# master-hooks

## Overview
Hooks for Settings > Master data: shared table state (`useMasterServerTable`, `toggleSort`, status/favorite param helpers), per-entity list hooks (clinicians, instruments, payers, pharmacies, recall types, codes, import history), CSV export and failed-row download, and an optimistic favourite toggle. Entity hooks map API rows to feature types and API bodies from drawer values. See [../EGM.md](../EGM.md).

## Interface
- `useMasterServerTable<ApiRow, Row, Key>({ search, orderingFor, fromApi, extraParams?, useList })` returns `{ listParams, visibleRows, totalRows, totalPages, page, rowsPerPage, isLoading, isStale, isError, directionFor, handleToggleSort, handlePageChange, handleRowsPerPageChange }` [master-use-table.ts:useMasterServerTable]
- `toggleSort`, `DEFAULT_ROWS_PER_PAGE` (10), `statusParams`, `favoriteParams`, types `EntityStatusFilter`, `ServerListParams`, `ServerListQuery` [master-use-table.ts:toggleSort]
- `useMasterCliniciansTable`, `useMasterInstrumentsTable`, `useMasterPayersTable`, `useMasterPharmaciesTable`, `useMasterRecallsTable`, each `(search, statusFilter, favoritesOnly = false)`, with `fromApi*`/`toApi*` mappers (`toApiRepairs` for instruments) [master-use-clinicians-table.ts:useMasterCliniciansTable] [master-use-instruments-table.ts:useMasterInstrumentsTable] [master-use-payers-table.ts:useMasterPayersTable] [master-use-pharmacies-table.ts:useMasterPharmaciesTable] [master-use-recalls-table.ts:useMasterRecallsTable]
- `usePayerEnrollments(payerUuid)` returns `{ practices, enrollments, isLoading, denied, enroll }` [master-use-payers-table.ts:usePayerEnrollments]
- `useMasterCodesTable(codeType, search, statusFilter = 'all', favoritesOnly = false)` returns `{ rows, page, pageSize, totalRows, totalPages, isLoading, isError, directionFor, handleToggleSort, handlePageChange, handleRowsPerPageChange }`; `toRecordStatus`, `CodeSortKey` [master-use-codes-table.ts:useMasterCodesTable]
- `useMasterImportsTable(search, entityFilter, statusFilter)` same shape as codes; `ImportSortKey`, `EntityFilter`, `ImportStatusFilter` [master-use-imports-table.ts:useMasterImportsTable]
- `useExportEntity(showError)` returns `{ exportEntity(entity, filters?), isExporting }`; `ExportFilters` [master-use-export-entity.ts:useExportEntity]
- `useDownloadImportErrors(batch)` returns `{ download(event), isDownloading, error, label }` [master-use-download-import-errors.ts:useDownloadImportErrors]
- `useToggleFavorite(showSuccess, showError)` returns `async toggleFavorite({ listKey, uuid, isFavorite, label, patch })` [master-use-toggle-favorite.ts:useToggleFavorite]

## Invariants
- Sort cycle is unsorted, ascending, descending, unsorted; a different column starts ascending [master-use-table.ts:toggleSort]
- Page index is stored with a `filterSignature` (search, sort, rowsPerPage, extraParams) so any change resets to page 0; wire page is `page + 1`; search trimmed and debounced 300 ms; `keepPreviousData`; `ordering` only when sorted, `-` prefix for desc [master-use-table.ts:useMasterServerTable]
- `statusParams` sends numeric `status` 1/0 and omits on `all`; `favoriteParams` sends `is_favorite: true` only when on [master-use-table.ts:statusParams] [master-use-table.ts:favoriteParams]
- Imports history defaults to sort `created_at` desc (newest first) and sends only generated enum values for entity/status [master-use-imports-table.ts:useMasterImportsTable]
- Codes list always sends `code_type`; sort keys are API field names (`code, description, category, status`) [master-use-codes-table.ts:useMasterCodesTable]
- Ordering maps: clinicians `name -> last_name`; instruments `repairs -> repair_count`; payers `payerId -> payer_id`, `type -> payer_type`; pharmacies `type -> pharmacy_type`; recalls pass names through [master-use-clinicians-table.ts:API_ORDERING] [master-use-instruments-table.ts:API_ORDERING] [master-use-payers-table.ts:API_ORDERING] [master-use-pharmacies-table.ts:API_ORDERING] [master-use-recalls-table.ts:API_ORDERING]
- Instrument dates are sent as `YYYY-MM-DD` (local day) or `null`; repair list replaced wholesale [master-use-instruments-table.ts:toApiDate] [master-use-instruments-table.ts:toApiRepairs]
- Recall units map `WEEK/MONTH/YEAR` to lowercase singular both ways [master-use-recalls-table.ts:FROM_API_UNIT] [master-use-recalls-table.ts:TO_API_UNIT]
- Optional text fields map to `undefined` when empty; `status` derives from `is_active`; `isFavorite` defaults false [master-use-clinicians-table.ts:fromApiClinician] [master-use-pharmacies-table.ts:fromApiPharmacy]
- Payer enrollments: `denied` is true if either read is forbidden; enroll invalidates `getBillingEnrollmentsListQueryKey()` [master-use-payers-table.ts:usePayerEnrollments]
- Export filename is the import guide's `sampleFileName` minus `-sample`; failed-rows file is `<file_name sans extension>-failed-rows.csv`; label includes `failed_count` locale-formatted when > 0 [master-use-export-entity.ts:useExportEntity] [master-use-download-import-errors.ts:useDownloadImportErrors]
- `showError`/`showSuccess` are the page's, not a new `useSnackbar` [master-use-export-entity.ts:useExportEntity] [master-use-toggle-favorite.ts:useToggleFavorite]

## Side Effects
- GET list endpoints via the generated hooks (clinicians, instruments, payers, pharmacies, recall types, codes, imports) [master-use-clinicians-table.ts:useMasterCliniciansTable] [master-use-codes-table.ts:useMasterCodesTable] [master-use-imports-table.ts:useMasterImportsTable]
- CSV downloads: `settingsMasterExportRetrieve` and `settingsMasterImportsErrorsRetrieve` through `useCsvDownload`; errors go to the page's `showError` / local `error` state [master-use-export-entity.ts:useExportEntity] [master-use-download-import-errors.ts:useDownloadImportErrors]
- Favourite toggle optimistically patches cached rows under `listKey`, calls the entity PATCH, toasts `response.data.message`, then invalidates `listKey`; on rejection restores the snapshot and shows `<label> could not be updated.` [master-use-toggle-favorite.ts:toggleFavorite]
- Enroll mutation POSTs a billing enrollment [master-use-payers-table.ts:usePayerEnrollments]

## Files
| file | role |
|---|---|
| master-use-table.ts | Shared server table hook, sort toggle, status/favorite params |
| master-use-clinicians-table.ts | Clinician list and mappers |
| master-use-codes-table.ts | CPT/ICD codes list |
| master-use-download-import-errors.ts | Failed import rows CSV |
| master-use-export-entity.ts | Entity CSV export |
| master-use-imports-table.ts | Import history list |
| master-use-instruments-table.ts | Instrument list, repairs mappers |
| master-use-payers-table.ts | Payer list and enrollments |
| master-use-pharmacies-table.ts | Pharmacy list and mappers |
| master-use-recalls-table.ts | Recall type list and mappers |
| master-use-toggle-favorite.ts | Optimistic favourite flip |

## Verification
Run `npm test` from `frontend/`.
