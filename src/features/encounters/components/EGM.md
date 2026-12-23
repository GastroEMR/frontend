# components

## Overview

Shared building blocks of the encounter screen: the right-hand clinical-data rail, the left step rail, the document frame and the form-document step (spec form, signatures, PDF print sheets), plus small presentational pieces (patient card, alerts band, vitals panel, call button) and the shared MUI style objects. Step-specific screens live in the subdirectories listed below. Only the `.ts`/`.tsx` files directly in this folder (tests excluded) are described here.

## Interface

Clinical rail
- `ClinicalRail` (default) — collapsible right rail with "Clinical data" and "Encounter" tabs; reads the clinical summary, renders one card per section, supports copy/add/edit/delete [clinical-rail.tsx:ClinicalRail]
- `RailAdd` — props contract for the rail's Add/Copy: patient and appointment uuids, `addToNote`, `onError`, `onSuccess`, `onWarning` [clinical-rail.tsx:RailAdd]
- `RailMedicationAdd` (default) — Current Medications add/edit through the triage medication dialog; edits a given triage or this visit's own, creating one on first save [rail-medication-add.tsx:RailMedicationAdd]
- Rail style objects: `railSx`, `railTitleSx`, `railBodySx`, `railActionSx`, `cardSx`, `cardHeadSx`, `cardTitleSx`, `cardDotSx`, `caretSx`, `copySx`, `itemsSx`, `itemSx`, `itemNumSx`, `itemTextSx`, `itemMetaSx`, `itemCopySx`, `itemDeleteSx`, `emptySx`, `noteSx`, `tagSx`, `footSx` [clinical-rail-styles.ts]

Document step and frame
- `DocumentStep` (default) — loads one encounter document by `docKey`, builds a zod form from its spec, autosaves, signs / reopens / saves, and prints/views/downloads PDF [document-step.tsx:DocumentStep]
- `DocumentFormProps` — what a custom body receives from `DocumentStep` [document-step.tsx:DocumentFormProps]
- `DocFrame` (default) — document frame: head row (title, subtitle, Print / View PDF / Download PDF gated by `PRINT_PROCEDURE_FORMS`), tabs, alerts, scrolling body, footer hint and actions [doc-frame.tsx:DocFrame]
- `AlertsBand` (default) — collapsible band of the encounter's alerts, falling back to the patient's allergies; renders nothing when empty [alerts-band.tsx:AlertsBand]
- `SelectWithOther` (default) — select that also accepts a typed answer off its list [select-with-other.tsx:SelectWithOther]

Signatures
- `SignedStamp` — a filed signature (name, optional image, caption) [signature-card.tsx:SignedStamp]
- `SignerNameRow` — read-only signer name plus Sign button, with a status line [signature-card.tsx:SignerNameRow]
- `PatientSignaturePad` (default) — patient's typed name or initials plus e-signature agreement; asks signer type/relationship for a minor [patient-signature-pad.tsx:PatientSignaturePad]
- `PatientMark` — `{ kind: 'typed'; name; signer }` [patient-signature-pad.tsx:PatientMark]

PDF printing
- `PrintSheet` (default) — off-screen portal on the default print configuration letterhead; rasterises once to a PDF blob and calls `onDone` [print-sheet.tsx:PrintSheet]
- `PrintHeader` — title plus patient/procedure/provider/date box [print-sheet.tsx:PrintHeader]
- `PrintSignature` — signature block for paper [print-sheet.tsx:PrintSignature]
- `PrintSection` — bordered section with shaded heading [print-sheet.tsx:PrintSection]
- `DocumentPrintSheet` (default) — prints one spec document (visible answers by section, discharge extras, follow-up, signatures) [document-print-sheet.tsx:DocumentPrintSheet]
- `PrintJob` — spec, values, signer, patient mark and consent quote for one print [document-print-sheet.tsx:PrintJob]

Small components
- `PatientCard` (default) — avatar, name, allergy chip, MRN, DOB, and phone/insurance/provider facts (behind an info tooltip below `md`) [patient-card.tsx:PatientCard]
- `VisitVitalsPanel` (default) — infusion-visit vitals sets (Vital 1..N) with add/edit through the triage vitals dialog [visit-vitals-panel.tsx:VisitVitalsPanel]
- `StepRail` (default) — the encounter's step navigation with status markers and substeps [step-rail.tsx:StepRail]
- `JoinCallControl` (default) — opens a telehealth meeting link in a new tab; disabled with a tooltip when there is no link [join-call-control.tsx:JoinCallControl]
- `RowAction` (default) — icon button for a table row action, with tooltip unless disabled [row-action.tsx:RowAction]
- `Fact` (default) — read-only label over value, "—" when empty [fact.tsx:Fact]

Shared styles
- `sectionCardSx`, `sectionTitleSx`, `fieldLabelSx`, `chipSx`, `badgeSx`, `badgeToneSx`, `cardSx`, `printLabelSx`, `helperSx`, `signedLineSx`, `signedNameSx`, `captionSx`, `noteSx`, `alertSx`, `formErrorSx`, `CHECKS_COLUMN` [styles.ts]

## Subdirectories & Boundaries

- [checklist](./checklist/EGM.md) — pre-procedure checklist sheet and its practice-default controls (Set / Use / Preview Default), built on `DocumentStep`.
- [checkout](./checkout/EGM.md) — step 6 front-desk check-out: patient overview, readiness, discharge details, signature.
- [intra](./intra/EGM.md) — step 2 intra-procedure: strip of logs, medication inventory, nursing times, to-recovery, and the intra print sheet.
- [logs](./logs/EGM.md) — generic log pane, table, entry and end dialogs, and staff-initials confirmation.
- [post-procedure](./post-procedure/EGM.md) — step 7 (MD): complications, pathology, letters, and closing the encounter.
- [procedure](./procedure/EGM.md) — procedure report pieces: region diagrams, findings drawer, biopsies, fax dialog, discharge sheet, consent quote, kiosk mode, medication orders.
- [spec-form](./spec-form/EGM.md) — renders a `DocSpec` as a form (`SpecForm`) with per-type field controls (`spec-field`).
- [visit-note](./visit-note/EGM.md) — clinic visit note: document, coding card, sign-and-lock and withdraw-signature dialogs, lookup fields.

## Invariants

- `DocFrame` Print / View PDF / Download PDF are wrapped in `PermissionGate` with `PRINT_PROCEDURE_FORMS`; while a PDF builds, the other buttons are disabled via `busy` [doc-frame.tsx:DocFrame]
- `DocumentStep` is read-only when the document is signed or the encounter status is `closed`, and when the user lacks `DOC_SAVE_PERMISSION[docKey]` [document-step.tsx:DocumentStepBody]
- `DocumentStep` signing requires no outstanding answers, a filed or entered patient mark when the spec needs one, and a signer name [document-step.tsx:DocumentStepBody]
- `DocumentStep` rebuilds its zod schema only when `docKey`, `spec.version` or the encounter start change [document-step.tsx:DocumentStepBody]
- A newer server copy replaces the form only while nothing has been typed since the last seed [document-step.tsx:DocumentStepBody]
- An answer failing the schema is not filed: the save keeps the server's value for that key [document-step.tsx:DocumentStepBody]
- `PatientSignaturePad` signs only once a name is typed, the signer is ready, and the agreement box is ticked; the only mark kind is `'typed'` [patient-signature-pad.tsx:PatientSignaturePad]
- `SignerNameRow` name is read-only; the button is shut when disabled, nameless, awaiting `ready` (if `blockUntilReady`) or `blockedBy` is set [signature-card.tsx:SignerNameRow]
- `PrintSheet` captures once per mount, after the default config and logo are ready, waits up to 5000 ms for `[data-pending]`, and calls `onDone(null)` on failure [print-sheet.tsx:PrintSheet]
- A vitals set already bound to this visit is not filed again; a set from another visit is re-created for this one [clinical-rail.tsx:bindVitals, useRailAdd]
- The rail hides sections with no items unless they are addable and an appointment exists; Vitals is dropped when `hideVitals` [clinical-rail.tsx:ClinicalRail]
- "Show all" reads are capped at one page of at most 200 rows [clinical-rail.tsx:pageOf]
- `AlertsBand` renders nothing when there are neither alerts nor allergies [alerts-band.tsx:AlertsBand]
- `VisitVitalsPanel` ignores a second Save while a create/update is pending [visit-vitals-panel.tsx:VisitVitalsPanel]

## Side Effects

- Rail copy writes to the clipboard and may insert into the visit note via `addToNote` [clinical-rail.tsx:useRailAdd]
- Rail Add/Copy PATCHes chart rows (diagnoses, allergies, medical/surgical/social history) with the appointment, and PATCHes or creates vitals; invalidates the vitals list and clinical-summary queries [clinical-rail.tsx:LINK, bindVitals, useRailAdd]
- Rail medication edit/delete/add saves triage medications (`saveTriageMedications`, `schedulingTriageCreate`) [clinical-rail.tsx:DatedSetsSection, rail-medication-add.tsx:RailMedicationAdd]
- `DocumentStep` saves the document on leave/unmount, as a draft 1.5 s after the last change, on Sign/Save, and signs/unsigns it; registers a `beforeunload` listener; reads and writes session defaults [document-step.tsx:DocumentStepBody]
- `DocumentStep` builds PDFs through `usePdfActions` and `useSheetJob` [document-step.tsx:DocumentStepBody]
- `PrintSheet` mounts an off-screen node on `document.body`, fetches the logo, and lazily imports `lib/print-to-pdf` [print-sheet.tsx:PrintSheet]
- `JoinCallControl` opens a new browser tab with `noopener,noreferrer` [join-call-control.tsx:JoinCallControl]
- `VisitVitalsPanel` creates/updates patient vitals and invalidates the vitals list and clinical-summary queries [visit-vitals-panel.tsx:VisitVitalsPanel]
- `ClinicalRail` scrolls itself into view when opened below 900 px width [clinical-rail.tsx:ClinicalRail]

## Verification
- Run: `npm test` (from frontend/)
