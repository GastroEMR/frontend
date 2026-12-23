# Patients Data

## Overview

Two static modules: pick-lists for the imaging and non-visit-order Add dialogs, and medication fixtures from before a medication API existed.

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| `IMAGING_MODALITIES`, `IMAGING_FACILITIES`, `NON_VISIT_ORDER_TYPES` | Pick-lists "until the API defines them" | [orders-mock.ts:IMAGING_MODALITIES], [orders-mock.ts:IMAGING_FACILITIES], [orders-mock.ts:NON_VISIT_ORDER_TYPES] |
| `ActiveMedication`, `PastMedication`, `ProcedureMedication` | Fixture row types | [patient-medications.ts:ActiveMedication], [patient-medications.ts:PastMedication], [patient-medications.ts:ProcedureMedication] |
| `ACTIVE_MEDICATIONS`, `PAST_MEDICATIONS`, `PROCEDURE_MEDICATIONS` | Hardcoded fixture rows, the same for every patient | [patient-medications.ts:ACTIVE_MEDICATIONS], [patient-medications.ts:PAST_MEDICATIONS], [patient-medications.ts:PROCEDURE_MEDICATIONS] |

## Invariants

- Fixtures are UI-only; the file header says to delete it once the section uses an API [patient-medications.ts]. The live Medication tab reads the API through [../hooks/use-patient-medications.ts:usePatientMedications], not these fixtures (not verified whether anything still imports them).
- `PastMedication` is `ActiveMedication` minus `lot`, plus `status` (`Completed` or `Discontinued`) [patient-medications.ts:PastMedication].
- Medical content here is sample data, not real patient records.

## Side Effects

None.

## Verification

Run from `frontend/`: `npm test`. No tests cover these files.
