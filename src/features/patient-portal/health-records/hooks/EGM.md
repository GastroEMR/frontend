# hooks

## Overview
Data hook for the portal Health Records screen: pages through the open tab's list (allergies, current medications or past medications) and exposes fetchers that pull every row for CSV download. Read-only.

## Interface
- [use-portal-health-records.ts:usePortalHealthRecords] Returns the three row lists, `count`, loading/error flags, `page`, `rowsPerPage`, `goToPage`, `setRowsPerPage` for a given tab and scope.
- [use-portal-health-records.ts:HealthRecordsTab] `'medications' | 'allergies'`.
- [use-portal-health-records.ts:MedicationScope] `'active' | 'past'`.
- [use-portal-health-records.ts:fetchAllAllergies] Fetches up to 200 allergies.
- [use-portal-health-records.ts:fetchAllCurrentMedications] Fetches up to 200 active medications.
- [use-portal-health-records.ts:fetchAllPastMedications] Fetches up to 200 past medications.

## Invariants
- Only the query for the open tab and scope is enabled. [use-portal-health-records.ts:usePortalHealthRecords]
- Page resets to 0 when the active patient uuid, tab, scope or page size changes. [use-portal-health-records.ts:usePortalHealthRecords]
- Default page size is 10; previous data is kept while paging. [use-portal-health-records.ts:usePortalHealthRecords]
- Download fetchers request `page_size` 200 only (no further paging). [use-portal-health-records.ts:DOWNLOAD_PAGE_SIZE]
- No ordering param is sent. [use-portal-health-records.ts:usePortalHealthRecords]

## Side Effects
- GET allergies, active medications and (scope `past`) medications list endpoints. [use-portal-health-records.ts:usePortalHealthRecords]
- One-off GETs for the download fetchers. [use-portal-health-records.ts:fetchAllAllergies]

## Verification
- Run `npm test` from frontend/.
