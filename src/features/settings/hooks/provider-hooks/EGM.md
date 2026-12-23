# provider-hooks

## Overview
Hooks for Settings > Provider patient flags: a server-paged, searchable, sortable flag list with create, update and delete, plus a lookup of other flags' names for the drawer's duplicate check. See [../EGM.md](../EGM.md).

## Interface
- `usePatientFlags(query = '')` returns `{ visibleRows, totalRows, totalPages, page, rowsPerPage, isLoading, directionFor, handleToggleSort, handlePageChange, handleRowsPerPageChange, handleSubmit(draft, id|null), handleDelete(id) }` [provider-use-patient-flags.ts:usePatientFlags]
- `useOtherFlagNames(exceptId: string | undefined): string[]` [provider-use-patient-flags.ts:useOtherFlagNames]
- `fromApiFlag(row): PatientFlag` [provider-use-patient-flags.ts:fromApiFlag]
- `PatientFlagDraft = Pick<PatientFlag, 'name' | 'color' | 'description'>` [provider-use-patient-flags.ts:PatientFlagDraft]

## Invariants
- Ordering maps `name -> name`, `createdDate -> created_at`, `updatedDate -> updated_at`; sent only when sorted [provider-use-patient-flags.ts:API_ORDERING] [provider-use-patient-flags.ts:usePatientFlags]
- Page resets via signature of query, sort, rowsPerPage; wire page is `page + 1`; `keepPreviousData`; default page size `AVAILABILITY_ROWS_PER_PAGE` [provider-use-patient-flags.ts:usePatientFlags]
- Dates are truncated to `YYYY-MM-DD`; `updatedDate` is blank unless updated at least 1000 ms after created [provider-use-patient-flags.ts:fromApiFlag] [provider-use-patient-flags.ts:wasEdited]
- All three writes invalidate `getSettingsProviderPatientFlagsListQueryKey()`; delete is soft on the server [provider-use-patient-flags.ts:useFlagMutation] [provider-use-patient-flags.ts:handleDelete]
- Duplicate-check lookup fetches `page_size: 200` and excludes `exceptId` [provider-use-patient-flags.ts:useOtherFlagNames] [provider-use-patient-flags.ts:ALL_FLAGS_PAGE_SIZE]

## Side Effects
- GET list, POST create, PATCH update, DELETE via generated SDK hooks; mutations reject to the caller [provider-use-patient-flags.ts:usePatientFlags]
- List invalidation on every write via `useInvalidatingMutation` [provider-use-patient-flags.ts:useFlagMutation]
- No toasts or downloads (None) [provider-use-patient-flags.ts:usePatientFlags]

## Files
| file | role |
|---|---|
| provider-use-patient-flags.ts | Patient flags list, writes, name lookup |

## Verification
Run `npm test` from `frontend/`.
