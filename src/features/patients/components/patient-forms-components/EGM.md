# Patient Forms Components

## Overview

UI for the Patient Interview Form on a patient chart. `PatientFormsModule` is the chart's Forms tab: a one-row table with a kebab menu to open, fill in, run kiosk mode, mark reviewed and print. It mounts the other components as needed. The drawer is the staff and read-only view of the form. The kiosk flow hands a staff device to a patient who has no portal. The review dialog applies form answers that differ from the record. The button opens the same drawer from the Appointment Details drawer. [patient-forms-module.tsx:PatientFormsModule]

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| `PatientFormsModule` (default) | Forms tab. Lists the patient's interview as one row, with Send, Open, Kiosk, Review and Print actions | [patient-forms-module.tsx:PatientFormsModule] |
| `FormRow` / `toRow` (internal) | Table row shape and the mapping from `PatientInterview` to a row. Builds the Progress text: Reviewed, Submitted or "—" | [patient-forms-module.tsx:toRow] |
| `PatientInterviewFormDrawer` (default) | One drawer, two modes. Read-only when status is SUBMITTED or REVIEWED, otherwise editable. Provides Save & mark reviewed and Save as draft | [patient-interview-form-drawer.tsx:PatientInterviewFormDrawer] |
| `PatientInterviewReviewDialog` (default) | Lists demographic changes with checkboxes ticked by default. Confirm passes the ticked `{field: proposed}` map | [patient-interview-review-dialog.tsx:PatientInterviewReviewDialog] |
| `InterviewKioskFlow` (default) | Full-screen patient-facing form with a signature block, draft autosave and a thank-you screen | [interview-kiosk-flow.tsx:InterviewKioskFlow] |
| `PatientInterviewButton` (default) | "Patient Interview" button that opens the drawer. Disabled with a tooltip reason when no interview exists or loading failed | [patient-interview-button.tsx:PatientInterviewButton] |
| `subjectFrom` (internal) | Builds an `InterviewSubject` from a name, MRN and date of birth. Splits the name on the first space and computes age | [patient-interview-button.tsx:subjectFrom] |

## Invariants

- The drawer is read-only exactly when `interview.status` is SUBMITTED or REVIEWED. [patient-interview-form-drawer.tsx:PatientInterviewFormDrawer]
- Save & mark reviewed needs the schema-valid answers, a non-empty signed name and a signature. Save as draft skips validation, using `getValues` directly. [patient-interview-form-drawer.tsx:PatientInterviewFormDrawer]
- A signature value of `'saved'` means keep the stored one. It is sent as `''` and "Sign again" clears it. [patient-interview-form-drawer.tsx:PatientInterviewFormDrawer]
- Kiosk autosave fires `AUTOSAVE_MS` (3000 ms) after the last real edit (`type === 'change'`) and sends `''` for signature and name. [interview-kiosk-flow.tsx:InterviewKioskFlow]
- Kiosk exit with no edits and no signature calls `onExit(false)` without saving. Otherwise it saves a draft first and calls `onExit(true)`, and a failed save keeps the kiosk open with an error. [interview-kiosk-flow.tsx:InterviewKioskFlow]
- The kiosk starts on the thank-you screen if the interview is already SUBMITTED or REVIEWED. Its popup layer is raised via `raisePopups` so menus sit above the full-screen flow. [interview-kiosk-flow.tsx:raisePopups]
- Kiosk mode reopens after a reload if `getKioskLock()` equals the current pathname. The kiosk renders only when an interview exists. [patient-forms-module.tsx:PatientFormsModule]
- "Send interview form" shows only when no interview exists and loading is done. Fill in, kiosk and Mark reviewed are gated by `chart.send_form` and disabled when `patient.locked`. Mark reviewed shows only for SUBMITTED. Fill in kiosk mode shows only when not locked (status not SUBMITTED or REVIEWED) and `kioskAccess` is true. [patient-forms-module.tsx:PatientFormsModule]
- Review confirm sends only fields not unticked. An empty change list is still a valid review. [patient-interview-review-dialog.tsx:PatientInterviewReviewDialog]
- The Print sheet is mounted off-screen (`left: -10000px`), not `display: none`, so it can be measured. [patient-forms-module.tsx:PatientFormsModule]
- The button is disabled when there is no interview. Its tooltip reason is empty while loading. [patient-interview-button.tsx:PatientInterviewButton]

## Side Effects

- Kiosk flow: `setKioskLock(pathname)` on mount and path change. Calls `onSaveDraft` and `onSubmit` (network via parent). Sets a timer. Scrolls the signature or first error into view. [interview-kiosk-flow.tsx:InterviewKioskFlow]
- Forms module: network through `usePatientInterview` (send, review, enterFromPaper, saveDraft, submitFromKiosk). Reads the kiosk lock from `getKioskLock`. Shows snackbars. Portals the print sheet into `document.body`. [patient-forms-module.tsx:PatientFormsModule]
- Drawer: reads the pending signature image through `readPendingImage`. Fetches the signature image from `getPatientsInterviewSignatureRetrieveUrl` via `SignaturePreview`. Calls `onSave` and `onSaveDraft`. [patient-interview-form-drawer.tsx:PatientInterviewFormDrawer]
- Review dialog: loads the diff via `useInterviewDiff`. [patient-interview-review-dialog.tsx:PatientInterviewReviewDialog]
- Button: loads the interview via `usePatientInterview`. [patient-interview-button.tsx:PatientInterviewButton]

## Verification

Run `npm test` from `frontend/`. No test file in this directory covers these components. `vitest.config.ts` includes only `*.test.ts`, so verify the UI manually.
