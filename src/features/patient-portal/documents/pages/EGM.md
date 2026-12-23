# pages

## Overview
The Documents page: a debounced-search, paged table of filed documents with preview, download and patient upload dialogs.

## Interface
- [patient-documents-page.tsx:PatientDocumentsPage] Default export; the documents screen.

## Invariants
- Search is debounced 250ms [patient-documents-page.tsx:PatientDocumentsPage].
- No delete or column sort is offered; only one dialog (upload or preview) is open at a time [patient-documents-page.tsx:PatientDocumentsPage].
- A load failure replaces the table with an error line [patient-documents-page.tsx:PatientDocumentsPage].
- A failed upload rethrows so the dialog can show field errors [patient-documents-page.tsx:PatientDocumentsPage].

## Side Effects
- Fetches a signed URL then `window.location.assign` to download; error toast on failure [patient-documents-page.tsx:PatientDocumentsPage].
- Upload success toast and dialog close; error toast on failure [patient-documents-page.tsx:PatientDocumentsPage].
- List and upload network calls via `usePortalDocuments` [patient-documents-page.tsx:PatientDocumentsPage].

## Verification
- Run: `npm test` (from frontend/)
