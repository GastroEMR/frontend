# hooks

## Overview
Which patient record the portal is showing. Lists the charts the account can open (a guarantor may have several), resolves the active one from the stored uuid with fallbacks, clears a stale stored choice, and switches records by wiping cached portal queries.

## Interface
- [use-portal-charts.ts:resolveActiveChart] Pure: stored chart, else the `is_self` chart, else the first, else `null` for an empty list.
- [use-portal-charts.ts:isStoredChartStale] Pure: true when a stored uuid is set, the list is non-empty and no chart matches.
- [use-portal-charts.ts:useActivePatientUuid] Subscribes to the active-patient store via `useSyncExternalStore`; server snapshot is `null`.
- [use-portal-charts.ts:usePortalCharts] Returns `{ charts, active, selectChart, canSwitch, isLoading }`.

## Invariants
- An empty chart list is never treated as stale, so a pending load does not clear a good choice. [use-portal-charts.ts:isStoredChartStale]
- `canSwitch` is true only when more than one chart exists. [use-portal-charts.ts:usePortalCharts]
- `selectChart` sets the new uuid before removing cached queries, and removes only queries whose key starts with `/api/patient-portal/`, excluding the charts list key. [use-portal-charts.ts:usePortalCharts]

## Side Effects
- GET portal profile charts list. [use-portal-charts.ts:usePortalCharts]
- Writes the active patient uuid through `setActivePatientUuid` (persistence lives in `api/active-patient`, not here); clears it in an effect when stale. [use-portal-charts.ts:usePortalCharts]
- `removeQueries` on switching records. [use-portal-charts.ts:usePortalCharts]

## Verification
- Run `npm test` from frontend/.
