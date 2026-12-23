# forms

## Overview
The patient portal's Forms section: a list page for forms the practice has sent and the Patient Interview Form editor, backed by a hook module for fetching, autosaving and submitting. The barrel exposes the pages and the query hook to the rest of the app.

## Interface
- [index.ts:PatientFormsPage] Re-export of the forms list page.
- [index.ts:PatientInterviewFormPage] Re-export of the interview form page.
- [index.ts:usePortalInterview] Re-export of the interview query hook.
- Children: [hooks](./hooks/EGM.md), [pages](./pages/EGM.md)

## Invariants
None

## Side Effects
None

## Verification
- Run `npm test` from frontend/.
