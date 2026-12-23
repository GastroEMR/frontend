# components

## Overview
Presentational pieces for the Appointment section: the upcoming visit card with its cancellation policy note, the cancel and reschedule-request dialogs (with the reschedule zod schema), the past-visit filter panel, and the visit summary body and printable sheet. `appointment-styles.ts` holds the shared sx objects.

## Interface
- [upcoming-appointment-card.tsx:UpcomingAppointmentCard] Default export; one upcoming visit with cancel/reschedule/join actions.
- [cancellation-policy-note.tsx:CancellationPolicyNote] Default export; info popper explaining the policy for a visit.
- [cancel-appointment-dialog.tsx:CancelAppointmentDialog] Default export; requires a reason, names any late fee.
- [reschedule-request-dialog.tsx:RescheduleRequestDialog] Default export; form for preferred dates, window and note.
- [reschedule-request-schema.ts:rescheduleRequestSchema] Zod schema for the request form.
- [reschedule-request-schema.ts:RescheduleRequestValues] Inferred form type.
- [reschedule-request-schema.ts:RESCHEDULE_NOTE_MAX] Note limit (500).
- [reschedule-request-schema.ts:rescheduleRequestDefaults] Next-week, 09:00-17:00, browser-zone defaults.
- [reschedule-request-schema.ts:toRescheduleRequest] Maps form values to the API body.
- [past-filters-panel.tsx:PastFiltersPanel] Default export; appointment type, provider, status and date filters.
- [visit-summary-body.tsx:VisitSummaryBody] Default export; Visit Details, cards and closing note, shared by screen and print.
- [visit-summary-print-sheet.tsx:VisitSummaryPrintSheet] Default export; letterhead plus summary rendered to PDF for print or download.
- [appointment-styles.ts:upcomingCardSx], [appointment-styles.ts:factSx], [appointment-styles.ts:sectionTitleSx], [appointment-styles.ts:factRowSx], [appointment-styles.ts:cardFooterSx], [appointment-styles.ts:footerActionsSx], [appointment-styles.ts:joinIconSx], [appointment-styles.ts:intakeLinkSx], [appointment-styles.ts:upcomingRowSx], [appointment-styles.ts:rowArrowSx], [appointment-styles.ts:feeNoticeSx], [appointment-styles.ts:detailsBoxSx], [appointment-styles.ts:policyNoteSx], [appointment-styles.ts:policyNoteTextSx], [appointment-styles.ts:visitSectionSx], [appointment-styles.ts:visitSectionTitleSx], [appointment-styles.ts:bandWrapSx], [appointment-styles.ts:bandSx], [appointment-styles.ts:bandCellSx], [appointment-styles.ts:bandLabelSx], [appointment-styles.ts:bandValueSx], [appointment-styles.ts:bandNoteSx], [appointment-styles.ts:visitParaSx], [appointment-styles.ts:visitListSx], [appointment-styles.ts:visitFootSx] Shared MUI sx styles.

## Invariants
- Cancel requires a non-blank reason (trimmed, max 2000); the fee-accept flag passed up equals the policy's `fee_due` [cancel-appointment-dialog.tsx:CancelAppointmentDialog].
- Both dialogs cannot be dismissed while their request is pending [cancel-appointment-dialog.tsx:CancelAppointmentDialog], [reschedule-request-dialog.tsx:RescheduleRequestDialog].
- Reschedule: From Date not in the past, To Date not before From Date, End Time after Start Time [reschedule-request-schema.ts:rescheduleRequestSchema].
- Time zone field is hidden but still submitted with the browser zone default [reschedule-request-dialog.tsx:RescheduleRequestDialog].
- Reschedule button is disabled when the visit is already `reschedule_req` or the account is blocked; Join Video appears only for telehealth with a meeting link [upcoming-appointment-card.tsx:UpcomingAppointmentCard].
- Zero-fee policy reads "cancelled or rescheduled at any time" [cancellation-policy-note.tsx:CancellationPolicyNote].
- Filters apply only on Done; Done is disabled for an invalid or backwards date range; future dates are disabled [past-filters-panel.tsx:PastFiltersPanel].
- Empty summary shows a "hasn't shared a summary" notice; group labels show only when a block has more than one group [visit-summary-body.tsx:VisitSummaryBody].
- The PDF capture runs once, only after the letterhead (and logo) finish loading or fail; a letterhead failure still prints [visit-summary-print-sheet.tsx:VisitSummaryPrintSheet].
- Sheet width follows letterhead orientation (11in landscape, else 8.5in) [visit-summary-print-sheet.tsx:VisitSummaryPrintSheet].

## Side Effects
- GET past statuses list [past-filters-panel.tsx:PastFiltersPanel]; GET filter options via hook [past-filters-panel.tsx:PastFiltersPanel].
- GET letterhead and logo (5-minute stale time) [visit-summary-print-sheet.tsx:VisitSummaryPrintSheet].
- `elementToPdf` then `printPdfBlob` (window print) or `downloadBlob` (file `visit-summary-<date>.pdf`), 500ms timer, reports via `onDone` [visit-summary-print-sheet.tsx:VisitSummaryPrintSheet].
- Join Video opens the meeting link in a new tab; intake link navigates to `/patient/forms` [upcoming-appointment-card.tsx:UpcomingAppointmentCard].

## Verification
- Run: `npm test` (from frontend/)
