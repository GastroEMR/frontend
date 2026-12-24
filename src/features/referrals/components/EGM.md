# components

## Overview
All UI for the Referrals page: the four queue rails and detail panes (received fax/email, sent fax/email), the PDF and email-content viewers, the reject/forward dialogs, the Create Document Out drawer with its fax and email send forms, and the full-screen Process-document flow that reviews OCR output per patient and merges into or creates a patient chart. It also holds the zod schemas, merge/payload builders, formatters and sx style modules those views use.

## Interface
Queues and panes
- [referral-queue-shell.tsx:default]: shared left rail (channel tabs, search, status and From/To filters, quick-view chips, infinite-scroll list).
- [referral-fax-queue.tsx:default], [referral-email-queue.tsx:default], [referral-sent-queue.tsx:default], [referral-sent-email.tsx:ReferralSentEmailQueue]: the four rails, each rendering its card type in the shell.
- [referral-fax-pane.tsx:default], [referral-email-pane.tsx:default], [referral-sent-pane.tsx:default], [referral-sent-email.tsx:ReferralSentEmailPane]: the four centre panes.
- [referral-fax-pane.tsx:PdfViewer], [referral-fax-pane.tsx:FaxDocument]: blob-loaded PDF viewer with paging, zoom, download and print; the fax wrapper shows a placeholder until the fax is stored.
- [referral-fax-agent.tsx:default]: the Fax Intake Agent beside the fax it read. A design on the dummy data: approving changes this screen only.
- [agent-working.tsx:default]: an agent at work, its steps ticked off on a timer, then `onDone`. Shared by the fax, insurance and recall outreach designs. Save the decision before showing it: leaving the screen stops the timer.
- [referral-email-content.tsx:default]: email subject, text and attachments (PDFs open in the viewer, others download).
- [referral-badges.tsx:TonePill], [referral-badges.tsx:StatPill]: status pill by tone and the STAT mark.

Dialogs, drawer, forms
- [referral-reject-dialog.tsx:default], [referral-reject-schema.ts:rejectSchema]: reject with reason, note and notify-sender checkbox.
- [referral-forward-dialog.tsx:default], [referral-forward-schema.ts:forwardSchema], [referral-forward-schema.ts:forwardDefaults], [referral-forward-schema.ts:COVER_PAGE_OPTIONS]: forward a received fax through SRFax.
- [referral-email-forward-dialog.tsx:default]: forward a received email.
- [referral-email-schema.ts:forwardEmailSchema], [referral-email-schema.ts:sendEmailSchema], [referral-email-schema.ts:splitEmails], [referral-email-schema.ts:SEND_EMAIL_DEFAULTS], [referral-email-schema.ts:MAX_EMAIL_FILES], [referral-email-schema.ts:MAX_EMAIL_ATTACHMENT_BYTES]: email form schemas and address splitting.
- [referral-create-drawer.tsx:default]: Create Document Out drawer switching between the two send forms.
- [referral-send-fax-form.tsx:default], [referral-send-fax-schema.ts:sendFaxSchema], [referral-send-fax-schema.ts:SEND_FAX_DEFAULTS], [referral-send-fax-schema.ts:RETRY_OPTIONS], [referral-send-fax-schema.ts:MAX_NUMBERS], [referral-send-fax-schema.ts:MAX_FILES], [referral-send-fax-schema.ts:SEND_ACCEPT]: send-fax form and schema.
- [referral-send-email-form.tsx:default]: send-email form.

Process-document flow
- [referral-process.tsx:default], [referral-process.tsx:ProcessSource], [referral-process.tsx:ProcessEntry]: orchestrator that reads a document, makes one tab per patient, and files each to a chart.
- [referral-process-sources.tsx:faxProcessSource], [referral-process-sources.tsx:emailProcessSource]: build a `ProcessSource` for a fax or email.
- [referral-process-view.tsx:default]: the full-screen review form (identity, demographics, contact, address, guarantor for minors, referral, insurance, subscriber) beside the document, with the OCR scan scrim.
- [referral-process-form-schema.ts:processFormSchema], [referral-process-form-schema.ts:buildProcessDefaults], [referral-process-form-schema.ts:resolvePayer], [referral-process-form-schema.ts:matchPayer], [referral-process-form-schema.ts:isMinorDob], [referral-process-form-schema.ts:ProcessFormValues], [referral-process-form-schema.ts:PayerMatch]: form schema, OCR prefill and payer matching.
- [referral-merge.ts:compareRows], [referral-merge.ts:coverageRows], [referral-merge.ts:mergePayload], [referral-merge.ts:policyPayload], [referral-merge.ts:guarantorPayload], [referral-merge.ts:carrierLabel], [referral-merge.ts:chartHasPolicy]: chart-versus-referral comparison and API payload builders.
- [referral-convert-dialogs.tsx:OverridePatientDialog], [referral-convert-dialogs.tsx:CreatePatientPreviewDialog]: existing-chart override confirm and new-patient preview.
- [referral-process-dialogs.tsx:MatchDialog], [referral-process-dialogs.tsx:NewPatientDialog], [referral-process-dialogs.tsx:ClassifyDialog]: mock-flow match, new-profile and document-type dialogs.
- [referral-insurance-update-dialog.tsx:InsuranceUpdateDialog], [referral-insurance-update-schema.ts:insuranceUpdateSchema], [referral-insurance-update-schema.ts:updateRows]: fax-versus-corrected insurance dialog (the button that opens it is commented out in the view).

Helpers and styles
- [referral-format.ts:DIRECTION_LABEL], [referral-format.ts:splitName], [referral-format.ts:whenLabel], [referral-format.ts:longWhen]: labels and date formatting.
- Style modules: [referral-control-styles.ts], [referral-badges-styles.ts], [referral-document-pane-styles.ts], [referral-fax-styles.ts], [referral-queue-styles.ts], [referral-process-view-styles.ts], [referral-process-dialogs-styles.ts], [referral-reject-dialog-styles.ts], [referral-create-drawer-styles.ts], [referral-insurance-update-styles.ts]: sx objects and button/dialog size helpers.

Uses hooks in [../hooks/EGM.md] and data in [../data/EGM.md].

## Invariants
- Queue filters: a reversed From/To range is flagged on the To field and not counted as applied; the filter panel opens initially if any filter is already set: [referral-queue-shell.tsx:ReferralQueueShell].
- Sent-fax Status select and Queued/Sent/Failed chips are one setting: [referral-sent-queue.tsx:default].
- Reject and Process buttons are disabled once every patient is rejected (fax) or filed or rejected (email); Reject needs the fax stored and at least one undecided patient; Forward and Download need a stored fax: [referral-fax-pane.tsx:default], [referral-email-pane.tsx:default].
- A reason is required to reject; notify-sender defaults on only when a sender label exists: [referral-reject-schema.ts:rejectSchema], [referral-reject-dialog.tsx:default].
- Email address lists: To required, every address validated, split on commas, semicolons or whitespace: [referral-email-schema.ts:emailList], [referral-email-schema.ts:splitEmails]. Attachments at most 10 files and 20 MB combined: [referral-email-schema.ts:sendEmailSchema].
- Fax send needs 1 to 20 valid numbers and 1 to 10 files, PDF only; a single fax sends only the first number; Send is disabled while SRFax sending is unconfigured: [referral-send-fax-schema.ts:sendFaxSchema], [referral-send-fax-form.tsx:default].
- Forward fax requires a destination number: [referral-forward-schema.ts:forwardSchema].
- The process form requires first and last name, DOB, sex, address, state, city, ZIP, and mobile phone or skip note; adults need email or skip note; a minor needs guarantor relationship, name, phone, email and, unless "same address", an address: [referral-process-form-schema.ts:processFormSchema].
- Any coverage field makes carrier, Member ID and relationship required; "Other" payer needs Payer ID and name; a non-Self subscriber needs name and (unless same address) address; end date cannot precede start date: [referral-process-form-schema.ts:refineCoverage].
- Payer match order is Payer ID, then name (exact, containment, or edit distance within 10%), else "Other": [referral-process-form-schema.ts:resolvePayer], [referral-process-form-schema.ts:matchPayer].
- A blank referral field never erases chart data when merging; address parts fall back to the chart's: [referral-merge.ts:mergePayload], [referral-merge.ts:compareRows].
- Guarantor payload exists only for a minor: [referral-merge.ts:guarantorPayload].
- The Process view's Continue is disabled when the entry is already filed or rejected: [referral-process-view.tsx:default]. Fields with OCR confidence under 0.75 are flagged: [referral-process-view.tsx:ExtractedField].
- Process source read fails unless OCR status is DONE and at least one patient was found: [referral-process-sources.tsx:patientsOf].
- The active tab defaults to the first undecided entry; the flow closes only when every entry is decided: [referral-process.tsx:default].
- The override dialog requires choosing an insurance option when the chart already has policies and the referral's differs; changes need a second confirmation: [referral-convert-dialogs.tsx:OverridePatientDialog].
- Insurance update requires an insurer and Member ID, plus Payer ID and name for "Other": [referral-insurance-update-schema.ts:insuranceUpdateSchema].

## Side Effects
- PDF and attachment reads use cached blob queries; errors surface in place or via `onError`: [referral-fax-pane.tsx:PdfViewer], [referral-email-content.tsx:default].
- Download navigates via `window.location.assign`; print opens the print dialog: [referral-email-content.tsx:default], [referral-fax-pane.tsx:default], [referral-sent-pane.tsx:default].
- Reject, forward and mark-unread call the hook mutations and report through `onSuccess` / `onError`: [referral-fax-pane.tsx:default], [referral-email-pane.tsx:default], [referral-forward-dialog.tsx:default], [referral-email-forward-dialog.tsx:default].
- Send forms post to the outbound fax/email endpoints, invalidate the sent-list query, and call `onSent` with a message and the new uuid: [referral-send-fax-form.tsx:default], [referral-send-email-form.tsx:default]. The fax form also reads the sender setup: [referral-send-fax-form.tsx:default].
- Process reads OCR via the source, then on merge PATCHes the patient, optionally adds a Primary insurance, invalidates the patients list, and links the entry; on create it POSTs the patient, invalidates the patients list and links the entry; each done step updates the cached read, invalidates the source list key and toasts: [referral-process.tsx:default].
- Continue looks up a chart by email, then runs a `validate_only` create to detect duplicates: [referral-process.tsx:findByEmail], [referral-process.tsx:findDuplicate].
- The payer master is searched by Payer ID and name during review: [referral-process-view.tsx:default].
- On a read error the flow toasts and closes itself: [referral-process.tsx:default].
- Observes scroll with `IntersectionObserver` to page lists: [referral-queue-shell.tsx:ReferralQueueShell].
- Timers drive the OCR scan scrim: [referral-process-view.tsx:default].

## Verification
Run `npm test` from `frontend/`.
