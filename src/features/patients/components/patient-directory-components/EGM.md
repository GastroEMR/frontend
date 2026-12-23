# Patient Directory Components

## Overview

Presentational table and filter popover for the patient directory list. State (rows, filters, sort) is owned by the caller; these components render and report changes [patient-directory-table.tsx:PatientDirectoryTableProps], [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanelProps].

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| PatientDirectoryTable | DataTable of patients: MRN, name link with avatar, DOB(age), phone, last appointment, insurance, status; sortable headers; row click opens chart | [patient-directory-table.tsx:PatientDirectoryTable] |
| PatientDirectoryTableProps | rows, searched, filtered, error, loading, directionFor, onToggleSort, onOpen, footer | [patient-directory-table.tsx:PatientDirectoryTableProps] |
| PatientDirectoryFiltersPanel | Draft-based filter popover: status, insurance (+carrier when Insured only), coverage, portal, last-appointment range, name/MRN/DOB, Clear/Done | [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanel] |
| PatientDirectoryFiltersPanelProps | filters, onChange, onDone | [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanelProps] |
| nameCellSx, nameSx, mutedSx, filterFieldSx | Shared sx | [patient-directory-styles.ts:nameCellSx], [patient-directory-styles.ts:filterFieldSx] |

## Invariants

- The name link goes to `/patients/${id}` and stops click propagation so the row click does not fire twice [patient-directory-table.tsx:PatientDirectoryTable].
- Status is read-only here; displayed via `displayStatus(status, invitePending)` [patient-directory-table.tsx:PatientDirectoryTable].
- The insurance cell shows a coverage chip only when insurance is 'Self Pay' and a chip exists for the coverage status; otherwise the payer name [patient-directory-table.tsx:PatientDirectoryTable].
- Table uses fixed layout, minWidth 1100, fillHeight [patient-directory-table.tsx:PatientDirectoryTable].
- Filters do not apply until Done; closing discards the draft, per the component comment (mechanism is `useDraftFilters`, not read here) [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanel].
- The carrier picker appears only when the insurance filter is exactly ['Insured'] [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanel].
- Clear is disabled when `activeFilterCount(filters) === 0` and resets to EMPTY_PATIENT_FILTERS [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanel].
- Date filters are disableFuture; From/To bound each other; state stores ISO via toIsoDate [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanel].
- No default `ordering` is sent by these components; they only report sort toggles [patient-directory-table.tsx:PatientDirectoryTableProps].

## Side Effects

- Filters panel: payer multi-pick hook (`usePayerMultiPick`) may issue payer searches [patient-directory-filters-panel.tsx:PatientDirectoryFiltersPanel].
- Table builds avatar URL via `getPatientsAvatarRetrieveUrl` (loads image when avatarUrl set) [patient-directory-table.tsx:PatientDirectoryTable].

## Verification

`npm test` from frontend/. No colocated tests exist in this directory.
