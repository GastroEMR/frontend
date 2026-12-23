# audit-components

## Overview

Read-only UI for the Settings activity (audit) log: a paged, sortable table of audit entries, a filter panel (date range, patient, event type, category, outcome, user) and a detail drawer for one entry. Paging, filter state and fetching of the log itself live in `../../hooks/audit-hooks/audit-use-log`; this directory only renders and edits draft filters. [audit-log-table.tsx:AuditLogTable] [audit-filters-panel.tsx:AuditFiltersPanel] [view-audit-entry-drawer.tsx:ViewAuditEntryDrawer]

## Interface

- `AuditLogTable(props)` default export; props rows/page/totalPages/totalRows/rowsPerPage/searched/filtered/error/loading/directionFor/onToggleSort/onPageChange/onRowsPerPageChange/onView?. [audit-log-table.tsx:AuditLogTableProps]
- `AuditFiltersPanel({filters, users, onChange, onDone})` default export; `users` is `{value: uuid, label: name}[]`. [audit-filters-panel.tsx:AuditFiltersPanelProps]
- `ViewAuditEntryDrawer({entry, onClose})` default export; `entry === null` closes it. [view-audit-entry-drawer.tsx:ViewAuditEntryDrawerProps]

## Invariants

- Table is read-only: the only row action is "View details"; when `onView` is absent (role lacks `settings.search_audit_log`) the row click is unset and the menu item is disabled with `ACCESS_DENIED_TOOLTIP`. [audit-log-table.tsx:AuditLogTableProps] [audit-log-table.tsx:columns]
- Responsive columns: `role`/`resource` hidden below md; also `category`/`patient` hidden below sm; table min widths 640/820/1240; rows keyed by `uuid`. [audit-log-table.tsx:HIDDEN_BELOW_MD] [audit-log-table.tsx:HIDDEN_BELOW_SM] [audit-log-table.tsx:AuditLogTable]
- Blank user/role/patient/resource cells render an em dash; sortable keys are `timestamp`, `user_name`, `event`. [audit-log-table.tsx:dash] [audit-log-table.tsx:columns]
- Date Range radios (`AUDIT_RANGE_OPTIONS`: Today, Last 7 Days / 1 Month / 6 Months / 1 Year, Custom; none picked by default, the API then reads the last year); the From/To calendars show only under Custom, which opens blank (switching range clears both dates); neither date is in the future, From is capped by To and To floored by From, and the two stay within one year (`yearBefore` / `yearAfter`, the API's limit); dates stored as `YYYY-MM-DD` or `''`; "Clear all" is disabled when `activeAuditFilterCount` is 0. [audit-filters-panel.tsx:setDate] [audit-filters-panel.tsx:AuditFiltersPanel]
- Patient and event typeaheads are debounced 300 ms; event-type search is only sent when the trimmed term is non-empty; a denied patient lookup shows `LookupDeniedHint` instead of blocking. [audit-filters-panel.tsx:AuditFiltersPanel]
- Drawer body renders only when `entry` is non-null (CustomDrawer stays mounted). [view-audit-entry-drawer.tsx:ViewAuditEntryDrawer]

## Side Effects

- Network: `useSettingsAuditLogsEventsList` (SDK) for event-type options, `usePatientSearch` for patient options. [audit-filters-panel.tsx:useSettingsAuditLogsEventsList] [audit-filters-panel.tsx:usePatientSearch]
- Navigation: None. Toasts: None. Downloads: None. [audit-log-table.tsx:AuditLogTable]
- Draft filters are committed through `useDraftFilters` (`onDone` applies). [audit-filters-panel.tsx:useDraftFilters]

## Files

| file | role |
|---|---|
| audit-filters-panel.tsx | Filter panel with typeaheads and checkbox groups |
| audit-log-table.tsx | Audit log DataTable with paginator |
| view-audit-entry-drawer.tsx | Read-only entry detail drawer |

## Verification

`npm test` from frontend/. [audit-log-table.tsx:AuditLogTable]
