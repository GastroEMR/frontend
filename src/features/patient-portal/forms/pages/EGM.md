# pages

## Overview
Two portal screens: the Forms list (a single card for the Patient Interview Form, or an empty state) and the full-page interview editor with autosave, a typed-signature block and a sticky submit bar. Submitted forms open read-only with the signature shown.

## Interface
- [patient-forms-page.tsx:default] `PatientFormsPage`, the `/patient/forms` list.
- [patient-interview-form-page.tsx:default] `PatientInterviewFormPage`, the `/patient/forms/interview` editor/viewer.

## Invariants
- The list shows loading skeleton, error text, empty state or the card, in that order; the button reads "View form" when locked, "Continue form" when IN_PROGRESS, else "Start form". [patient-forms-page.tsx:PatientFormsPage]
- The editor remounts per interview `uuid`. [patient-interview-form-page.tsx:PatientInterviewFormPage]
- Autosave fires only on real `change` events, 2000 ms after the last edit, and never when the form is locked. [patient-interview-form-page.tsx:InterviewEditor, AUTOSAVE_MS]
- Submit requires a non-blank signed name and, unless the saved signature is used, a non-blank signature, on top of schema validation; failure shows an error and scrolls to `#interview-signature`. [patient-interview-form-page.tsx:InterviewEditor]
- Locked forms render in `view` mode with no submit bar or progress. [patient-interview-form-page.tsx:InterviewEditor]
- Signing name defaults to the profile's first and last name. [patient-interview-form-page.tsx:InterviewEditor]

## Side Effects
- Navigates to `/patient/forms/interview` and `/patient/forms`. [patient-forms-page.tsx:PatientFormsPage] [patient-interview-form-page.tsx:InterviewEditor]
- Autosave PATCH via `save`, submit POST via `submit` (which invalidates interview and profile queries). [patient-interview-form-page.tsx:InterviewEditor]
- Error and success snackbars on save failure, validation failure and submit. [patient-interview-form-page.tsx:InterviewEditor]
- Smooth `scrollIntoView` to the signature or first error after a failed submit. [patient-interview-form-page.tsx:InterviewEditor]
- ResizeObserver on the sticky header to measure rail offset. [patient-interview-form-page.tsx:InterviewEditor]
- Loads the signature image from the portal signature URLs. [patient-interview-form-page.tsx:SignedBlock]

## Verification
- Run `npm test` from frontend/.
