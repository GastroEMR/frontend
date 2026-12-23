# Patients Hooks

## Overview

TanStack Query hooks (over the generated SDK in `src/sdk/`) that feed the patient directory, the add flow and every chart module. Each list hook adapts API rows to feature row types, and each write is a `mutateAsync` wrapper. Writes go through `useInvalidatingMutation` ([../../../hooks/use-invalidating-mutation.ts:useInvalidatingMutation]), which on success calls `invalidateQueries` for each key passed. Test files (`*.test.ts`) were not documented.

## Interface

Shared conventions: list hooks take `patientUuid` and set `enabled: !!patientUuid`. Paged hooks take `PageParams` from [use-chart-page.ts:PageParams].

| symbol | purpose | [file:symbol] |
|---|---|---|
| `useChartPage(signature)` | Page and rows-per-page state. `params` is `{page: page+1, page_size}`. Page resets to 0 when `signature` or rows-per-page changes (re-anchored during render). | [use-chart-page.ts:useChartPage] |
| `DEFAULT_ROWS_PER_PAGE`, `PageParams` | Default 10; the params type | [use-chart-page.ts:DEFAULT_ROWS_PER_PAGE], [use-chart-page.ts:PageParams] |
| `usePatientsTable()` | Directory state: debounced search (250 ms), filters, sort, paging, URL-pinned `?uuid=`. Query: `usePatientsList` (`GET` patients list, `keepPreviousData`). No mutation. | [use-patients-table.ts:usePatientsTable] |
| `toggleSort`, `activeFilterCount`, `fromApi`, `sexInitial`, `fullName`, `EMPTY_PATIENT_FILTERS`, `DEFAULT_ROWS_PER_PAGE` | Pure helpers: sort cycle asc, desc, none; filter badge count; API row to `Patient`; initial of sex; empty filters | [use-patients-table.ts:toggleSort], [use-patients-table.ts:activeFilterCount], [use-patients-table.ts:fromApi], [use-patients-table.ts:sexInitial], [use-patients-table.ts:fullName], [use-patients-table.ts:EMPTY_PATIENT_FILTERS] |
| `usePatientStatusToggle()` | Directory/chart Active-Inactive switch. Mutation: `usePatientsPartialUpdate` (PATCH patient). Invalidates `getPatientsListQueryKey()` and `getPatientsRetrieveQueryKey(uuid)`. Shows snackbar success/error. Returns `toggle`, `pendingId`, `snackbar`. | [use-patient-status.ts:usePatientStatusToggle] |
| `isTogglableStatus` | False only for `Deceased` | [use-patient-status.ts:isTogglableStatus] |
| `usePatientChart(uuid)` | Query: `usePatientsRetrieve`. Returns adapted `patient`, raw `detail`, `isLoading`, `isError`, `isForbidden`, `refetch`. | [use-patient-chart.ts:usePatientChart] |
| `toChartPatient`, `ageOf`, `addressLine`, `primaryProviderOf`, `balanceLabel`, `dash` | Pure adapters from `PatientDetail` to `ChartPatient`. Insurances sort by `COVERAGE_ORDER_OPTIONS`. Guarantor shown only for minors. | [use-patient-chart.ts:toChartPatient], [use-patient-chart.ts:ageOf], [use-patient-chart.ts:addressLine], [use-patient-chart.ts:primaryProviderOf], [use-patient-chart.ts:balanceLabel], [use-patient-chart.ts:dash] |
| `useChartSection()`, `sectionFromParam`, `chartSectionPath` | URL section (`/patients/<uuid>/<section>[/<tab>]`); unknown id falls back to `DEFAULT_CHART_SECTION` | [use-chart-section.ts:useChartSection], [use-chart-section.ts:sectionFromParam], [use-chart-section.ts:chartSectionPath] |
| `chartAlertsSeen`, `useChartAlertsSession()` | sessionStorage flag (key `chart-alerts-seen`) for the dismissed alert digest. The hook clears it on navigation away from `/patients/...` and `/encounters/...`. | [use-chart-alerts-session.ts:chartAlertsSeen], [use-chart-alerts-session.ts:useChartAlertsSession] |
| `useServerSubmit(handleSubmit, setError, onSave, paths, fallback)` | Form submit. A rejection is placed under named fields via `applyServerFieldErrors`; otherwise `submitError` holds `describeApiError`. | [use-server-submit.ts:useServerSubmit] |
| `usePatientFlags(uuid)` | Queries: `usePatientsFlagsList`, and `useSettingsProviderPatientFlagsList({page_size:200})` for the catalogue. Mutations: `usePatientsFlagsCreate`, `usePatientsFlagsDestroy`; both invalidate `getPatientsFlagsListQueryKey(uuid)`. Catalogue excludes flags already pinned. | [use-patient-flags.ts:usePatientFlags] |
| `usePatientNotes(uuid, page)` | Query `usePatientsNotesList`. Mutations `usePatientsNotesCreate`, `PartialUpdate`, `Destroy`; invalidate `getPatientsNotesListQueryKey`. Default page `{page_size:200}`. | [use-patient-notes.ts:usePatientNotes] |
| `usePatientAlertNotes(uuid, page)` | Query `usePatientsAlertNotesList`. Mutations `usePatientsAlertNotesCreate`, `PartialUpdate` (also used by `setActive`), `Destroy`; invalidate `getPatientsAlertNotesListQueryKey`. `activeAlerts` is sorted by priority. | [use-patient-notes.ts:usePatientAlertNotes] |
| `usePatientLetters(uuid, page?)` | Read-only `usePatientsLettersList`; enabled only when a `page` is passed | [use-patient-notes.ts:usePatientLetters] |
| `toNoteRow`, `toAlertNoteRow`, `activeByPriority` | Row adapters; active-only, priority-ordered filter | [use-patient-notes.ts:toNoteRow], [use-patient-notes.ts:toAlertNoteRow], [use-patient-notes.ts:activeByPriority] |
| `usePatientMedicalHistory(uuid, page+status)` | Query `usePatientsHistoryMedicalList`. Mutations `usePatientsHistoryMedicalCreate/PartialUpdate/Destroy`; invalidate `getPatientsHistoryMedicalListQueryKey`. | [use-patient-history.ts:usePatientMedicalHistory] |
| `usePatientSurgicalHistory(uuid, page)` | Same pattern with `usePatientsHistorySurgical*`; invalidates `getPatientsHistorySurgicalListQueryKey` | [use-patient-history.ts:usePatientSurgicalHistory] |
| `usePatientSocialHistory(uuid, page)` | Same pattern with `usePatientsHistorySocial*`; invalidates `getPatientsHistorySocialListQueryKey` | [use-patient-history.ts:usePatientSocialHistory] |
| `toMedicalRow`, `toSurgicalRow`, `toSocialRow`, `socialQuantity` | Row adapters and the quantity-line formatter | [use-patient-history.ts:toMedicalRow], [use-patient-history.ts:toSurgicalRow], [use-patient-history.ts:toSocialRow], [use-patient-history.ts:socialQuantity] |
| `usePatientAllergies(uuid, status, page)` | Query `usePatientsAllergiesList` (`status` sent only when non-empty). Mutations `usePatientsAllergies*`; invalidate `getPatientsAllergiesListQueryKey`. | [use-patient-allergies.ts:usePatientAllergies] |
| `usePatientDiagnoses(uuid, status, page)` | Query `usePatientsDiagnosesList`. Mutations `usePatientsDiagnoses*`; invalidate `getPatientsDiagnosesListQueryKey`. | [use-patient-diagnoses.ts:usePatientDiagnoses] |
| `usePatientVitals(uuid, date, page)` | Query `usePatientsVitalsList` (`date` formatted `YYYY-MM-DD`). Mutations `usePatientsVitals*`; invalidate `getPatientsVitalsListQueryKey`. | [use-patient-vitals.ts:usePatientVitals] |
| `measure`, `toVitalRow`, `hasAnyNote` | Display formatting; row adapter; note presence check | [use-patient-vitals.ts:measure], [use-patient-vitals.ts:toVitalRow], [use-patient-vitals.ts:hasAnyNote] |
| `usePatientMedications(uuid, tab, search, page)` | Two queries, only one enabled: `usePatientsMedicationsActiveList` (tab `active`) or `usePatientsMedicationsList` (past/procedure, via `medicationParams`). Read-only. | [use-patient-medications.ts:usePatientMedications] |
| `medicationParams`, `toMedicationRow`, `toActiveMedicationRow`, `MED_SOURCE` | Params builder (`scope` is `past` or `active`); row adapters; source labels | [use-patient-medications.ts:medicationParams], [use-patient-medications.ts:toMedicationRow], [use-patient-medications.ts:toActiveMedicationRow], [use-patient-medications.ts:MED_SOURCE] |
| `useChartMedications(uuid)` | Writes only: `usePatientsMedicationEntriesCreate/PartialUpdate/Destroy`; invalidate `getPatientsMedicationsActiveListQueryKey(uuid)` | [use-chart-medications.ts:useChartMedications] |
| `usePatientLabOrders(uuid, search, page)` | Query `usePatientsLabOrdersList` (`keepPreviousData`, `search` only if set). Mutations `usePatientsLabOrdersCreate/PartialUpdate/Destroy`; invalidate `getPatientsLabOrdersListQueryKey`. | [use-patient-lab-orders.ts:usePatientLabOrders] |
| `toLabOrder`, `labOrderStatus`, `labReceivedOn`, `icdLabels` | Adapter and derived labels (Received/Ordered) | [use-patient-lab-orders.ts:toLabOrder], [use-patient-lab-orders.ts:labOrderStatus], [use-patient-lab-orders.ts:labReceivedOn], [use-patient-lab-orders.ts:icdLabels] |
| `usePatientLabResults(uuid)` | Query `usePatientsLabResultsList({lab_order:'none', page_size:100})`. Mutation `usePatientsLabResultsCreate` (multipart); invalidates lab-results, lab-orders and documents list keys. | [use-patient-lab-results.ts:usePatientLabResults] |
| `toLabResult` | Row adapter (uses `toDocumentRow`) | [use-patient-lab-results.ts:toLabResult] |
| `usePatientImagingOrders(uuid, page)` | Query `usePatientsImagingOrdersList` (`keepPreviousData`). Mutations `usePatientsImagingOrders*`; invalidate `getPatientsImagingOrdersListQueryKey`. | [use-patient-imaging-orders.ts:usePatientImagingOrders] |
| `usePatientNonVisitOrders(uuid, page)` | Query `usePatientsNonVisitOrdersList` (`keepPreviousData`). Mutations `usePatientsNonVisitOrders*`; invalidate `getPatientsNonVisitOrdersListQueryKey`. | [use-patient-non-visit-orders.ts:usePatientNonVisitOrders] |
| `toImagingOrder`, `toNonVisitOrder` | Row adapters | [use-patient-imaging-orders.ts:toImagingOrder], [use-patient-non-visit-orders.ts:toNonVisitOrder] |
| `usePatientDocuments(uuid, filters, page)` | Query `usePatientsDocumentsList` with `documentListParams`. Mutations: upload (via `useUploadPatientDocument`), `usePatientsDocumentsPartialUpdate`, `usePatientsDocumentsDestroy`; invalidate `getPatientsDocumentsListQueryKey`. | [use-patient-documents.ts:usePatientDocuments] |
| `useUploadPatientDocument(uuid)` | Mutation `usePatientsDocumentsCreate` (multipart); invalidates documents list | [use-patient-documents.ts:useUploadPatientDocument] |
| `documentListParams`, `orderingParam` | Params builder; `ordering` only when the user set a sort | [use-patient-documents.ts:documentListParams], [use-patient-documents.ts:orderingParam] |
| `downloadDocumentsZip(patient, uuids)` | `POST` to `getPatientsDocumentsDownloadCreateUrl` via `apiFetchBlob`, then `downloadBlob` | [use-patient-documents.ts:downloadDocumentsZip] |
| `usePatientPaymentCards(uuid, page)` | Query `usePatientsPaymentCardsList`. Mutations `usePatientsPaymentCardsCreate/PartialUpdate/Destroy` and `usePatientsPaymentCardsStripeCreate` invalidate `getPatientsPaymentCardsListQueryKey`. `usePatientsPaymentCardsStripeSetupCreate` is not invalidating. | [use-patient-payment-cards.ts:usePatientPaymentCards] |
| `toPaymentCardRow` | Adapter; masks the number, computes `isExpired` | [use-patient-payment-cards.ts:toPaymentCardRow] |
| `usePatientInsurances(uuid)` | Mutations `usePatientsInsurancesCreate/PartialUpdate/Destroy`; invalidate `getPatientsRetrieveQueryKey(uuid)`, plus every query whose key[0] starts with `/api/billing/`. `setPrimary` patches `coverage_order: 'Primary'`. | [use-patient-insurances.ts:usePatientInsurances] |
| `useEligibilityHistory`, `useLatestPolicyEligibility`, `useEligibilityCheck` | Queries `useSchedulingEligibilityCheckList` (history; latest with `page_size:1`). Mutation `useSchedulingEligibilityCheckCreate`; invalidates `getSchedulingEligibilityCheckListQueryKey()`. | [use-eligibility-checks.ts:useEligibilityHistory], [use-eligibility-checks.ts:useLatestPolicyEligibility], [use-eligibility-checks.ts:useEligibilityCheck] |
| `usePatientAppointments(uuid, when, page, extra)` | Query `useSchedulingAppointmentsList` (sends `timezone` and `ordering`; `keepPreviousData`) | [use-patient-appointments.ts:usePatientAppointments] |
| `usePatientAppointmentOptions(uuid)` | Same list, `page_size:50`, mapped to select items | [use-patient-appointments.ts:usePatientAppointmentOptions] |
| `usePatientVisitNotes(uuid, page)` | Query `useSchedulingVisitNotesList` (`keepPreviousData`) | [use-patient-visit-notes.ts:usePatientVisitNotes] |
| `usePatientRecalls(uuid, page, status)` | Query `useTasksRecallsList` | [use-patient-recalls.ts:usePatientRecalls] |
| `usePatientLedger`, `usePatientVisitLedgers`, `usePatientBillingSummary`, `usePatientInvoices`, `usePatientClaims`, `usePatientPayments`, `usePatientEstimates`, `usePatientEncounterPayments` | Read-only billing queries (`useBillingPatients*`); each takes `enabled` so only the open tab fetches. | [use-patient-billing.ts:usePatientLedger], [use-patient-billing.ts:usePatientVisitLedgers], [use-patient-billing.ts:usePatientBillingSummary], [use-patient-billing.ts:usePatientInvoices], [use-patient-billing.ts:usePatientClaims], [use-patient-billing.ts:usePatientPayments], [use-patient-billing.ts:usePatientEstimates], [use-patient-billing.ts:usePatientEncounterPayments] |
| `usePatientInterview(uuid)` | Query `usePatientsInterviewRetrieve` (`retry:false`; 404 means no interview, `interview` null). Mutations `usePatientsInterviewCreate`, `usePatientsInterviewReviewCreate`, `usePatientsInterviewPartialUpdate` (paper, kiosk, draft); after success it invalidates interview, interview-diff and patient-retrieve keys. | [use-patient-interview.ts:usePatientInterview] |
| `useInterviewDiff`, `subjectOf`, `INTERVIEW_TONE`, `InterviewChange` | Query `usePatientsInterviewDiffRetrieve`; header block; status tone map; change type | [use-patient-interview.ts:useInterviewDiff], [use-patient-interview.ts:subjectOf], [use-patient-interview.ts:INTERVIEW_TONE], [use-patient-interview.ts:InterviewChange] |

## Invariants

- Every query is gated by `enabled: !!patientUuid` (extra gates: `use-patient-lab-results.ts`, `use-patient-billing.ts` `enabled` args, `use-patient-notes.ts:usePatientLetters` needs `page`, `use-patient-medications.ts` per-tab). Exceptions: [use-patient-interview.ts:usePatientInterview], [use-eligibility-checks.ts:useEligibilityHistory] and [use-patients-table.ts:usePatientsTable] have no patientUuid gate on the main query.
- No hook sends a default `ordering` except [use-patient-appointments.ts:usePatientAppointments] (explicit per KAN-1930) and when the user sorts: [use-patient-documents.ts:documentListParams], [use-patients-table.ts:usePatientsTable].
- Page index sent to the API is 1-based (`page + 1`) [use-chart-page.ts:useChartPage], [use-patients-table.ts:usePatientsTable].
- Write helpers return `mutateAsync` promises so callers can await and handle errors; `isSaving` ORs the pending flags (it excludes Stripe setup in [use-patient-payment-cards.ts:usePatientPaymentCards]).
- Insurance writes also invalidate all `/api/billing/*` queries [use-patient-insurances.ts:usePatientInsurances].
- Interview writes always refresh interview, diff and patient detail [use-patient-interview.ts:usePatientInterview].
- Status toggle is not optimistic; it re-reads from the server [use-patient-status.ts:usePatientStatusToggle].
- Deceased charts cannot be toggled [use-patient-status.ts:isTogglableStatus].
- Directory insurance carriers filter only applies when Insured is the only insurance box ticked [use-patients-table.ts:activeFilterCount].
- Chart `locked` is true for any non-Active status [use-patient-chart.ts:toChartPatient].
- The portal status shows Inactive when the chart is not Active [use-patient-chart.ts:toChartPatient].
- No hooks use raw `Date` or `dayjs` imports; they use `lib/dayjs` ([use-patient-vitals.ts:usePatientVitals], [use-patients-table.ts:usePatientsTable]).

## Side Effects

- `sessionStorage` read/write/remove for key `chart-alerts-seen` (errors swallowed) [use-chart-alerts-session.ts:chartAlertsSeen].
- `useChartAlertsSession` clears it on route change [use-chart-alerts-session.ts:useChartAlertsSession].
- URL search params: `uuid` is deleted by `clearPinned` [use-patients-table.ts:usePatientsTable].
- Snackbar toasts on status change [use-patient-status.ts:usePatientStatusToggle].
- Browser file download of a zip [use-patient-documents.ts:downloadDocumentsZip].
- Cache invalidation after each write (see Interface).
- Network calls through the SDK for all queries and mutations.

## Verification

Run from `frontend/`: `npm test`. Tests exist for `use-patient-documents`, `use-patient-vitals`, `use-patient-notes`, `use-patient-payment-cards`, `use-patient-chart`, `use-patients-table`, `use-patient-medications` (colocated `*.test.ts`).
