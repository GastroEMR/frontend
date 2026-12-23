# pages

## Overview
The read-only Health Records page: pill tabs for Medications (Current/Past) and Allergies, each a paginated DataTable, with a button that downloads the whole list as CSV. Columns for the table and CSV come from one shared definition per list.

## Interface
- [patient-health-records-page.tsx:default] `PatientHealthRecordsPage`.

## Invariants
- Table columns are derived from the CSV column definitions, so table and CSV agree; empty cells render as an em dash. [patient-health-records-page.tsx:toColumns]
- Pharmacy, schedule, end date and stop columns are always blank (not recorded). [patient-health-records-page.tsx:notRecorded]
- Allergy severity maps Mild/Moderate/Severe to info/warning/negative tags, otherwise neutral. [patient-health-records-page.tsx:SEVERITY_TONE]
- The download button is disabled while downloading or when the open list's count is 0. [patient-health-records-page.tsx:PatientHealthRecordsPage]
- A list error replaces the table with an error message. [patient-health-records-page.tsx:PatientHealthRecordsPage]

## Side Effects
- Downloads `allergies.csv`, `current-medications.csv` or `past-medications.csv` after fetching all rows. [patient-health-records-page.tsx:PatientHealthRecordsPage]
- Error snackbar on download failure. [patient-health-records-page.tsx:PatientHealthRecordsPage]
- Network reads via `usePortalHealthRecords`. [patient-health-records-page.tsx:PatientHealthRecordsPage]

## Verification
- Run `npm test` from frontend/.
