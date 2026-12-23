# master-constants

## Overview

Vocabularies and CSV import rules for Settings > Master. `master-constants.ts` holds tab ids, status filter options, and the select options for procedures, payers, clinicians, pharmacies and recalls. `master-import-constants.ts` mirrors what the backend CSV parser accepts, with per-entity headers, field rules and literal sample file bodies that are generated in the browser.

## Interface

- `MASTER_TAB_IDS`, `MASTER_TABS`, `DEFAULT_MASTER_TAB`, `RECORD_STATUSES` [master-constants.ts:MASTER_TAB_IDS]
- `ENTITY_STATUS_FILTER_OPTIONS` [master-constants.ts:ENTITY_STATUS_FILTER_OPTIONS]
- `CPT_CATEGORY_OPTIONS`, `UNIT_OF_MEASURE_OPTIONS` [master-constants.ts:CPT_CATEGORY_OPTIONS]
- `PAYER_TYPE_OPTIONS`, `ENROLL_TYPES` [master-constants.ts:ENROLL_TYPES]
- `CLINICIAN_TITLE_OPTIONS`, `PHARMACY_TYPE_OPTIONS`, `OPEN_24_HOURS_OPTIONS`, `RECALL_UNIT_OPTIONS` [master-constants.ts:RECALL_UNIT_OPTIONS]
- `IMPORT_MAX_BYTES`, `IMPORT_MAX_ROWS`, `IMPORT_CATEGORY_VALUES`, `IMPORT_UNIT_VALUES` [master-import-constants.ts:IMPORT_MAX_BYTES]
- `IMPORT_GUIDES` (keyed by `EntityEnum`), `IMPORT_ENTITY_OPTIONS`, types `ImportFieldRule`, `ImportEntityGuide` [master-import-constants.ts:IMPORT_GUIDES]
- `IMPORT_FAILURE_REASONS`, `IMPORT_PARTIAL_NOTE`, `IMPORT_ENCODING_NOTE` [master-import-constants.ts:IMPORT_FAILURE_REASONS]

## Invariants

- Tab ids in order: data-import, icd-10-codes, cpt-codes, payer, instrument, clinician-directory, pharmacy, recall-type; default tab is `icd-10-codes` [master-constants.ts:MASTER_TAB_IDS] [master-constants.ts:DEFAULT_MASTER_TAB]
- Status filter values are `all`, `1` (Active), `0` (Inactive); record statuses are `active`, `inactive` [master-constants.ts:ENTITY_STATUS_FILTER_OPTIONS] [master-constants.ts:RECORD_STATUSES]
- Unit of measure options are ML, MG, GR, UN, F2, EA; enroll types are `era`, `1500`, `elig`; recall units are `week`, `month`, `year` [master-constants.ts:UNIT_OF_MEASURE_OPTIONS] [master-constants.ts:ENROLL_TYPES] [master-constants.ts:RECALL_UNIT_OPTIONS]
- Clinician titles (MD, DO, NP, PA, PA-C, APRN, CNP, RN, DPM, DDS) must stay in sync with backend `CLINICIAN_TITLES` in settings/master/importers.py [master-constants.ts:CLINICIAN_TITLE_OPTIONS]
- Import limits are 5 MiB (`5 * 1024 * 1024`) and 20,000 rows; CPT categories are ENDOSCOPY, OFFICE_VISIT, DIAGNOSTIC, PATHOLOGY, ANESTHESIA, INFUSION, RADIOLOGY [master-import-constants.ts:IMPORT_MAX_BYTES] [master-import-constants.ts:IMPORT_MAX_ROWS] [master-import-constants.ts:IMPORT_CATEGORY_VALUES]
- `IMPORT_GUIDES` defines exactly seven entities (ICD_CODES, CPT_CODES, PAYERS, INSTRUMENTS, CLINICIANS, PHARMACIES, RECALL_TYPES); `IMPORT_ENTITY_OPTIONS` lists them in that order [master-import-constants.ts:IMPORT_GUIDES] [master-import-constants.ts:IMPORT_ENTITY_OPTIONS]
- Every guide's `status` field is optional, accepts Active or Inactive (0/1 rejected), and defaults to Active when blank [master-import-constants.ts:COMMON_FIELDS]
- Re-imports match on `payer_id` (payers), `serial_number` (instruments) and `name` (recall types); the clinician directory has no unique key [master-import-constants.ts:IMPORT_GUIDES]
- A file with bad rows lands the valid rows and returns the rest as a download; plain CSV from Excel is rejected as non-UTF-8 [master-import-constants.ts:IMPORT_PARTIAL_NOTE] [master-import-constants.ts:IMPORT_ENCODING_NOTE]
- `CPT_CATEGORY_OPTIONS` values are the SDK `CategoryEnum`; `PAYER_TYPE_OPTIONS` derives from `PAYER_TYPES` in lib/payer-options [master-constants.ts:CPT_CATEGORY_OPTIONS] [master-constants.ts:PAYER_TYPE_OPTIONS]

## Side Effects

None. Sample CSVs are string literals; downloading them is done by consuming components, not here [master-import-constants.ts:IMPORT_GUIDES]

## Files

| File | Role |
|---|---|
| master-constants.ts | Tab ids/labels, status filter, select vocabularies |
| master-import-constants.ts | CSV import limits, per-entity guides, sample CSVs, failure notes |

## Verification

Run `npm test` from `frontend/`.
