# Patients Constants

## Overview

Static option lists, tab definitions, tone maps and small pure helpers for the add form, the directory and the chart. No network or state.

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| Option lists (`PREFIX_OPTIONS`, `SUFFIX_OPTIONS`, `BIRTH_SEX_OPTIONS`, `COUNTRY_OPTIONS`, `CONTACT_PREFERENCE_OPTIONS`, `PREFERRED_LAB_OPTIONS` (empty), `PATIENT_TYPE_OPTIONS`, `NATIONALITY_OPTIONS`, `MARITAL_STATUS_OPTIONS`, `PATIENT_STATUS_OPTIONS`, `RACE_OPTIONS`, `ETHNICITY_OPTIONS`, `TRIBAL_AFFILIATION_OPTIONS`, `SEXUAL_ORIENTATION_OPTIONS`, `PRONOUN_OPTIONS`, `SEX_FOR_CLINICAL_USE_OPTIONS`, `PROTECT_DATA_OPTIONS`, `MEDICATION_HISTORY_IMPORT_OPTIONS`, `CAHPS_OPTIONS`, `COVERAGE_ORDER_OPTIONS`, `RELATIONSHIP_TO_INSURED_OPTIONS`, `SUBSCRIBER_SEX_OPTIONS`, `GUARANTOR_RELATIONSHIP_OPTIONS`, `GUARANTOR_GENDER_OPTIONS`, `PHARMACY_TYPE_OPTIONS`) | Add-patient form select values | [patient-add-constants.ts:PREFIX_OPTIONS] ... [patient-add-constants.ts:PHARMACY_TYPE_OPTIONS] |
| `RACE_DETAILS`, `ETHNICITY_DETAILS` | Detail options keyed by the chosen race or ethnicity; absent keys have none | [patient-add-constants.ts:RACE_DETAILS], [patient-add-constants.ts:ETHNICITY_DETAILS] |
| Re-exports: `US_STATE_NAME_BY_CODE`, `US_STATE_OPTIONS`, `stateName` | From `lib/us-states` | [patient-add-constants.ts:US_STATE_OPTIONS] |
| Re-exports: `LANGUAGE_OPTIONS`, `languageLabel`, `languageName`, `GENDER_IDENTITY_OPTIONS`, `SUPPORT_RELATIONSHIP_OPTIONS` | From `lib/demographics` | [patient-add-constants.ts:LANGUAGE_OPTIONS], [patient-add-constants.ts:SUPPORT_RELATIONSHIP_OPTIONS] |
| `PatientDisplayStatus`, `displayStatus(status, invitePending)` | Active plus pending invite reads `Invited`; otherwise the record status | [patient-directory-constants.ts:displayStatus] |
| `PATIENT_STATUS_TONE` | Chip tone per display status | [patient-directory-constants.ts:PATIENT_STATUS_TONE] |
| `INSURANCE_OPTIONS` | `['Insured','Self-pay']` filter boxes | [patient-directory-constants.ts:INSURANCE_OPTIONS] |
| `COVERAGE_STATUS_PARAM`, `COVERAGE_OPTIONS`, `COVERAGE_CHIP` | Coverage filter label to API value; box labels; chip label and tone by `coverage_status` | [patient-directory-constants.ts:COVERAGE_STATUS_PARAM], [patient-directory-constants.ts:COVERAGE_OPTIONS], [patient-directory-constants.ts:COVERAGE_CHIP] |
| `PORTAL_STATUS_PARAM`, `PORTAL_STATUS_OPTIONS` | Portal filter label to API value | [patient-directory-constants.ts:PORTAL_STATUS_PARAM], [patient-directory-constants.ts:PORTAL_STATUS_OPTIONS] |
| `BLANK` | The `—` placeholder | [patient-chart-constants.ts:BLANK] |
| `ChartSectionId`, `DEFAULT_CHART_SECTION`, `CHART_NAV` | Sidebar rows with id, label, icon and required permission; default is `profile` | [patient-chart-constants.ts:CHART_NAV], [patient-chart-constants.ts:DEFAULT_CHART_SECTION] |
| `PROFILE_TABS`, `MEDICATION_TABS`, `HISTORY_TABS`, `NOTES_TABS`, `BILLING_TABS` and types `ProfileTab`, `MedicationTab`, `HistoryTab`, `NotesTab`, `BillingTab`, `AppointmentsTab` | Tab definitions and value types | [patient-chart-constants.ts:PROFILE_TABS], [patient-chart-constants.ts:MEDICATION_TABS], [patient-chart-constants.ts:HISTORY_TABS], [patient-chart-constants.ts:NOTES_TABS], [patient-chart-constants.ts:BILLING_TABS] |
| `ALERT_VISIBLE_AT`, `ALERT_PRIORITIES`, `AlertPriority`, `PRIORITY_TONE` | Alert note options and tones | [patient-chart-constants.ts:ALERT_VISIBLE_AT], [patient-chart-constants.ts:ALERT_PRIORITIES], [patient-chart-constants.ts:PRIORITY_TONE] |
| `VITAL_NOTE_FIELDS` | Eight vitals note keys and labels (the comment says "six"; the array holds eight) | [patient-chart-constants.ts:VITAL_NOTE_FIELDS] |
| `toItems` | Strings to `{value,label}` select items | [patient-chart-constants.ts:toItems] |
| `ConditionStatus`, `CONDITION_STATUS_TONE`, `byConditionStatus` | Medical history status tones; stable sort by status order then newest `recordedDate` | [patient-chart-constants.ts:CONDITION_STATUS_TONE], [patient-chart-constants.ts:byConditionStatus] |
| `SURGICAL_PROCEDURES`, `SURGICAL_FACILITIES`, `SOCIAL_QUESTIONS` | Pick-lists | [patient-chart-constants.ts:SURGICAL_PROCEDURES], [patient-chart-constants.ts:SURGICAL_FACILITIES], [patient-chart-constants.ts:SOCIAL_QUESTIONS] |
| `asksSmoking`, `asksDrinking` | Whether a social answer asks for a quantity | [patient-chart-constants.ts:asksSmoking], [patient-chart-constants.ts:asksDrinking] |
| `DIAGNOSIS_TYPES`, `DiagnosisStatus`, `DIAGNOSIS_STATUS_TONE` | Diagnosis options | [patient-chart-constants.ts:DIAGNOSIS_TYPES], [patient-chart-constants.ts:DIAGNOSIS_STATUS_TONE] |
| `ALLERGY_TYPES`, `ALLERGY_SEVERITY_TONE`, `AllergyStatus`, `ALLERGY_STATUS_TONE` | Allergy options | [patient-chart-constants.ts:ALLERGY_TYPES], [patient-chart-constants.ts:ALLERGY_SEVERITY_TONE], [patient-chart-constants.ts:ALLERGY_STATUS_TONE] |
| `LAB_TEST_OPTIONS`, `OTHER_LAB_TEST` | Common lab tests (no master in the API); sentinel `'other'` for a typed test | [patient-chart-constants.ts:LAB_TEST_OPTIONS], [patient-chart-constants.ts:OTHER_LAB_TEST] |

## Invariants

- `COVERAGE_OPTIONS` and `PORTAL_STATUS_OPTIONS` are derived from the keys of their `*_PARAM` maps, so they cannot drift [patient-directory-constants.ts:COVERAGE_OPTIONS], [patient-directory-constants.ts:PORTAL_STATUS_OPTIONS].
- `COVERAGE_ORDER_OPTIONS` order (Primary, Secondary, Tertiary) is the display sort order for insurances (used by [../hooks/use-patient-chart.ts:toChartPatient]).
- `ALERT_PRIORITIES` order (High, Medium, Low) defines alert ordering (used by [../hooks/use-patient-notes.ts:activeByPriority]).
- Deceased is not a registration option [patient-add-constants.ts:PATIENT_STATUS_OPTIONS].
- Guarantor relationships exclude Self [patient-add-constants.ts:GUARANTOR_RELATIONSHIP_OPTIONS].
- State and demographics lists live in `lib/` (the patient portal may not import from this feature) [patient-add-constants.ts:US_STATE_OPTIONS].
- Each `CHART_NAV` row carries a permission code; a role lacking it is hidden and shown Access denied by [../pages/patient-chart-page.tsx:PatientChartPage].
- Visit Payments billing tab is intentionally commented out [patient-chart-constants.ts:BILLING_TABS].
- Colours come through tones (`PatientChipTone`), not hex values.

## Side Effects

None.

## Verification

Run from `frontend/`: `npm test`. No test file targets these constants directly; they are exercised by hook tests (e.g. `use-patients-table.test.ts`, `use-patient-chart.test.ts`).
