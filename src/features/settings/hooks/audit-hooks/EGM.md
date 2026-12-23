# audit-hooks

## Overview
A single read-only hook for the Settings > Audit log: filtering, searching, sorting and paging `/api/settings/audit/logs/`. There is deliberately no create, update or delete. The filter-to-params function is shared so an export can download exactly what the table shows. See [../EGM.md](../EGM.md).

## Interface
- `useAuditLog(search: string, filters: AuditFilters)` returns `{ rows, page, rowsPerPage, totalRows, totalPages, isLoading, isError, directionFor, handleToggleSort, handlePageChange, handleRowsPerPageChange }` [audit-use-log.ts:useAuditLog]
- `AuditFilters { categories, outcomes, users: string[]; patients, events: AutoCompleteOption[]; range: AuditRange; dateFrom, dateTo: string }` — a preset's days come from `auditRangeDays` (counted back from today); the dates are read only when `range` is `custom` [audit-use-log.ts:AuditFilters]
- `AuditFilterGroup = 'categories' | 'outcomes' | 'users'` [audit-use-log.ts:AuditFilterGroup]
- `EMPTY_AUDIT_FILTERS` [audit-use-log.ts:EMPTY_AUDIT_FILTERS]
- `activeAuditFilterCount(filters): number` [audit-use-log.ts:activeAuditFilterCount]
- `toggleAuditFilter(filters, group, value): AuditFilters` [audit-use-log.ts:toggleAuditFilter]
- `auditListParams(search, filters): SettingsAuditLogsListParams` [audit-use-log.ts:auditListParams]

## Invariants
- `ordering` is sent only after a column header is clicked (endpoint is already newest-first); sort cycle is `toggleSort` [audit-use-log.ts:useAuditLog] [audit-use-log.ts:toggleSort]
- Empty filter groups are omitted (`csv` returns `undefined`); groups serialize as comma-joined strings; patients and events send option `key`s [audit-use-log.ts:auditListParams]
- `date_from`/`date_to` are the browser's start/end of day as ISO instants, not bare dates (KAN-1728) [audit-use-log.ts:auditListParams]
- Search is trimmed and debounced 300 ms; page is 1-based on the wire (`page + 1`); page resets to 0 when the signature of search, filters, sort or page size changes; `keepPreviousData` is used; default page size is `AUDIT_ROWS_PER_PAGE` [audit-use-log.ts:useAuditLog]

## Side Effects
- Single GET via `useSettingsAuditLogsList` [audit-use-log.ts:useAuditLog]
- No toasts, downloads or invalidations (None) [audit-use-log.ts:useAuditLog]
- No mutations: read-only by design [audit-use-log.ts:useAuditLog]

## Files
| file | role |
|---|---|
| audit-use-log.ts | Audit log list hook, filter types, param builder |

## Verification
Run `npm test` from `frontend/`.
