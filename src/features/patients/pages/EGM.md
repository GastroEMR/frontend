# Patients Pages

## Overview

Route-level screens for the patients feature: the directory, the add-patient form (with lead conversion and drafts), the chart shell, and a direct-link interview print page, plus their style objects.

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| `PatientDirectoryPage` (default) | Roster. Uses `usePatientsTable`; search box, filter popover with badge count, pinned-patients banner, paginated table. "New Patient" is behind `PermissionGate permission="patients.add_patient"` and navigates to `/patients/new`. Row click navigates to `/patients/<id>`. | [patient-directory-page.tsx:PatientDirectoryPage] |
| `PatientAddPage` (default) | Gate. With `?lead=` it loads `useLeadsRetrieve`, then the lead's draft via `usePatientsRetrieve` (`draft.patient_uuid`); renders nothing until loaded; on load failure shows retry. | [patient-add-page.tsx:PatientAddPage] |
| `PatientAddForm` (internal) | react-hook-form + zod (`patientAddSchema`). Create: `usePatientsCreate` wrapped by `useInvalidatingMutation`, invalidating patients list, leads list and leads open-count keys. Save draft (lead only): same mutation with `buildDraftPayload`. Handles 409 `DUPLICATE_PATIENT` with a confirm dialog that resubmits with `confirm_duplicate: true`. | [patient-add-page.tsx:PatientAddForm] |
| `DUPLICATE_ERRORS`, `DUPLICATE_FIELDS` | Five fields flagged on a duplicate refusal | [patient-add-page.tsx:DUPLICATE_ERRORS], [patient-add-page.tsx:DUPLICATE_FIELDS] |
| `PatientChartPage` (default) | Chart shell. Loads `usePatientChart`, alert notes, active allergies, active diagnoses (all `page_size:200`). Maps the URL section to a module via `CHART_MODULES`; sections with no module show `SectionPlaceholder`. | [patient-chart-page.tsx:PatientChartPage], [patient-chart-page.tsx:CHART_MODULES] |
| `PatientInterviewPrintPage` (default) | `/patients/:uuid/interview/print`; renders `InterviewPrintSheet`, a Back button to the Forms section, and an error toast if PDF generation fails | [patient-interview-print-page.tsx:PatientInterviewPrintPage] |
| `pageSx`, `headSx`, `titleSx`, `scrollRegionSx`, `footSx`, `footNoteSx`, `loadErrorSx` | Add-page layout styles | [patient-add-page-styles.ts:pageSx], [patient-add-page-styles.ts:headSx], [patient-add-page-styles.ts:titleSx], [patient-add-page-styles.ts:scrollRegionSx], [patient-add-page-styles.ts:footSx], [patient-add-page-styles.ts:footNoteSx], [patient-add-page-styles.ts:loadErrorSx] |
| `chartPageSx`, `chartStateSx` | Chart page and state-panel styles (print-aware) | [patient-chart-page-styles.ts:chartPageSx], [patient-chart-page-styles.ts:chartStateSx] |

## Invariants

- The add form mounts only after the lead and draft have loaded, because `defaultValues` are read once [patient-add-page.tsx:PatientAddPage].
- A saved draft overrides the lead's prefilled fields [patient-add-page.tsx:PatientAddForm].
- Guarantor section shows only when `isMinor(dob)` [patient-add-page.tsx:PatientAddForm].
- "Save draft" is rendered only for lead conversions; a draft needs a first and last name (no zod) [patient-add-page.tsx:PatientAddForm].
- After create: with a lead and HTTP 201 a created-dialog opens; otherwise navigate to `/leads/active` (lead) or `/patients` [patient-add-page.tsx:PatientAddForm].
- Duplicate confirm resubmits the held form values, not the current form state [patient-add-page.tsx:PatientAddForm].
- Chart page states are checked in order: loading, forbidden (AccessDenied), error or no patient (retry), then content [patient-chart-page.tsx:PatientChartPage].
- If the role lacks permission for the section: a bare `/patients/<uuid>` redirects (replace) to the first allowed section; a typed URL shows `NoAccessPage` [patient-chart-page.tsx:PatientChartPage].
- The alerts digest shows once per chart opening: it requires loaded data and at least one alert, allergy or problem, and not yet seen for this uuid (`chartAlertsSeen`) [patient-chart-page.tsx:PatientChartPage].
- The module is keyed by section so state resets per section [patient-chart-page.tsx:PatientChartPage].
- Directory "New Patient" is hidden without `patients.add_patient` [patient-directory-page.tsx:PatientDirectoryPage].
- Directory does not send a default `ordering` (the hook adds one only after a user sort) [../hooks/use-patients-table.ts:usePatientsTable].

## Side Effects

- Router navigation (`useNavigate`, `Navigate`) in all four pages.
- Network: patients create (and draft), lead and draft retrieve [patient-add-page.tsx], chart reads [patient-chart-page.tsx].
- Cache invalidation after create: patients list, leads list, leads open count [patient-add-page.tsx:PatientAddForm].
- Snackbars on errors [patient-add-page.tsx:PatientAddForm], [patient-interview-print-page.tsx:PatientInterviewPrintPage].
- `sessionStorage` write when the alert digest is dismissed [patient-chart-page.tsx:PatientChartPage] (via `chartAlertsSeen.set`).
- Card images are processed through `withCardImages` before submit [patient-add-page.tsx:PatientAddForm].

## Verification

Run from `frontend/`: `npm test`. There are no page-level tests (`.test.tsx` files do not run in this repo); logic is covered by hook tests. For UI behaviour use the `run-frontend` skill.
