# pages

## Overview
Two routed screens: the Appointment page (upcoming cards plus a searchable, filterable, paged past-visits table with cancel and reschedule flows) and the Visit Summary page for one completed visit, with print/download to PDF.

## Interface
- [patient-appointment-page.tsx:PatientAppointmentPage] Default export; upcoming carousel, past table, filter popover, cancel and reschedule dialogs.
- [visit-summary-page.tsx:VisitSummaryPage] Default export; Visit Details plus note-derived cards for `?appointment=<uuid>`.

## Invariants
- Past search and filters live in URL params (`q`, `status`, `provider`, `type`, `from`, `to`), written with `replace` [patient-appointment-page.tsx:PatientAppointmentPage].
- Search is debounced 250ms and trimmed before querying [patient-appointment-page.tsx:PatientAppointmentPage].
- Carousel arrows show only with more than two upcoming visits [patient-appointment-page.tsx:PatientAppointmentPage].
- Reschedule is disabled on cards when the profile is in collections [patient-appointment-page.tsx:PatientAppointmentPage].
- "View Visit Summary" appears only when `has_summary`, otherwise "No visit summary" [patient-appointment-page.tsx:columns].
- The summary query runs only when an `appointment` param exists and does not retry [visit-summary-page.tsx:VisitSummaryPage].
- A missing/non-200 summary renders a "No visit summary" fallback with a back link [visit-summary-page.tsx:VisitSummaryPage].
- Print/Download buttons are disabled while an export runs; the off-screen sheet mounts only during export [visit-summary-page.tsx:VisitSummaryPage].
- Back link returns to the list with its saved query string [visit-summary-page.tsx:VisitSummaryPage].

## Side Effects
- Navigates to `/patient/appointment/visit-summary?appointment=<uuid>` passing the list's search string in state [patient-appointment-page.tsx:PatientAppointmentPage].
- After a cancel that raised a fee invoice, navigates to `/patient/billing/pay/<invoice>` with a notice; otherwise shows a success snackbar [patient-appointment-page.tsx:PatientAppointmentPage].
- Success/error snackbars for cancel and reschedule [patient-appointment-page.tsx:PatientAppointmentPage].
- Cancel and reschedule POSTs and list invalidation via hooks [patient-appointment-page.tsx:PatientAppointmentPage].
- GET visit summary [visit-summary-page.tsx:VisitSummaryPage].
- Portals the print sheet into `document.body` during export [visit-summary-page.tsx:VisitSummaryPage].

## Verification
- Run: `npm test` (from frontend/)
