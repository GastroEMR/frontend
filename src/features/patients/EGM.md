# Patients feature

Patient directory, registration, the patient chart (profile, clinical, history, orders, billing, documents, forms) and eligibility checks.

## Local Interface & Invariants

| Symbol | Source |
|---|---|
| `patientsRoutes` (`/patients`, `/patients/new`, `/patients/:uuid/:section/:tab`, `/patients/:uuid/:section?`, `/patients/:uuid/interview/print`) | [routes.tsx:patientsRoutes] |
| `useChartAlertsSession` (mounted in app shell) | [index.ts], [hooks/use-chart-alerts-session.ts:useChartAlertsSession] |
| `PatientInterviewButton`, `PrintLetterhead`, `ChartPrintLetterhead` | [index.ts] |
| `toVitalRow`, `socialQuantity`, `marginInchesOf` (re-exported from `../settings`) | [index.ts] |
| `DocumentAddDialog/EditDialog`, `VitalsAddDialog/EditDialog`, `HistoryQuickEdit` | [index.ts] |
| Eligibility: `codeLabel`, `groupBenefits`, `eligibilityErrorMessage`, `moneyOrNA`, `EligibilityResultDialog`, `EligibilityStatusChip/Line`, `useEligibilityCheck`, `useLatestPolicyEligibility` | [index.ts] |
| `StripeCardDialog`, `EditCardDialog` | [index.ts] |
| Domain types (`Patient`, `ChartPatient`, `VitalRow`, `LabOrder`, `MedicationRow`, `AllergyRow`, ...) | [types.ts] |

Invariants: each page is its own lazy chunk [routes.tsx:lazy]; the generated SDK is never edited.

## Subdirectories & System Boundaries

- pages: [./pages/EGM.md](./pages/EGM.md) - route pages (directory, add, chart, interview print)
- hooks: [./hooks/EGM.md](./hooks/EGM.md) - React Query hooks per chart resource, pagination and submit helpers
- constants: [./constants/EGM.md](./constants/EGM.md) - option lists, chart nav, tone maps
- data: [./data/EGM.md](./data/EGM.md) - pick-lists and fixtures
- components: [./components/EGM.md](./components/EGM.md) - index of component groups
  - [./components/patient-chart-components/EGM.md](./components/patient-chart-components/EGM.md)
  - [./components/patient-add-components/EGM.md](./components/patient-add-components/EGM.md)
  - [./components/patient-directory-components/EGM.md](./components/patient-directory-components/EGM.md)
  - [./components/patient-forms-components/EGM.md](./components/patient-forms-components/EGM.md)
  - [./components/eligibility/EGM.md](./components/eligibility/EGM.md)

## Global Invariants

- Chart tables paginate server-side; the API is 1-based, the paginator 0-based; page resets on filter or rows-per-page change [hooks/use-chart-page.ts:useChartPage].
- Server field errors map to form fields; unplaced errors show as a submit error [hooks/use-server-submit.ts:useServerSubmit].
- Alert-digest "seen" flag cleared when path leaves `/patients/...` or `/encounters/...` [hooks/use-chart-alerts-session.ts:chartAlertsSeen].
- Default chart section is `profile` [constants/patient-chart-constants.ts:DEFAULT_CHART_SECTION].

## Global Side Effects

- `sessionStorage` key `chart-alerts-seen` [hooks/use-chart-alerts-session.ts:KEY].
- Hooks issue REST calls and invalidate patient chart queries (see hooks EGM).
- Document ZIP download [hooks/use-patient-documents.ts:downloadDocumentsZip].
- Stripe card entry [components/patient-chart-components/stripe-card-dialog.tsx].
- Print pages [pages/patient-interview-print-page.tsx].

## System Verification

- Run: `npm test` from `frontend/`.
