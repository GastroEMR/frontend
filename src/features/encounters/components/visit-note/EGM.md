# visit-note

## Overview
The clinic visit note UI: a template-driven editable note (`VisitNote`), a read-back document for screen and paper (`VisitNoteDocument`), master / chart lookup controls (`LookupField`), the billing Coding card with autosave (`VisitCodingCard`), and the Sign and Lock and Withdraw Signature dialogs. State is owned by the caller; these components receive values, callbacks and flags.

## Interface
- `VisitNote` (default): template picker, section cards, field controls, footer with Save as Draft / Save & Sign / Withdraw Signature [visit-note.tsx:VisitNote]
- `VisitNoteDocument` (default): note rendered as cards or print type, plus signature block [visit-note-document.tsx:VisitNoteDocument]
- `FlowsheetPrint`: filled table rows as a grid [visit-note-document.tsx:FlowsheetPrint]
- `VitalsAnswer`: vitals entries as a table plus typed lines [visit-note-document.tsx:VitalsAnswer]
- `LookupField` (default): people, providers, clinicians, ICD, CPT, vitals picker [lookup-field.tsx:LookupField]
- `ExtraLines`: stored lines not among the options, removable [lookup-field.tsx:ExtraLines]
- `VisitCodingCard` (default): diagnoses (ICD) and procedure lines with units, modifiers, pointers [visit-coding-card.tsx:VisitCodingCard]
- `visitCodingSchema`, `VisitCodingValues`, `VisitCodingLineValues`: coding form schema and types [visit-coding-schema.ts:visitCodingSchema]
- `MAX_DIAGNOSES`, `MAX_LINES`, `MAX_POINTERS`, `POINTER_LETTERS`, `VISIT_CODING_ID`, `scrollToCoding`: limits, pointer letters, anchor id and scroll helper [visit-coding-schema.ts:scrollToCoding]
- `fromCoding`, `initialCoding`, `lineFromPick`, `toCodingPayload`, `noteCodes`: mapping between server read, form and PUT body [visit-coding-schema.ts:toCodingPayload, visit-coding-schema.ts:initialCoding]
- `SignAndLockDialog` (default): typed signer name with signature preview and optional "Go to Coding" [sign-and-lock-dialog.tsx:SignAndLockDialog]
- `WithdrawSignatureDialog` (default): reason form for unlocking [withdraw-signature-dialog.tsx:WithdrawSignatureDialog]
- `withdrawSignatureSchema`, `UNLOCK_REASON_MAX`, `WithdrawSignatureValues`: reason schema [withdraw-signature-schema.ts:withdrawSignatureSchema]
- `signatureBoxSx`, `signatureMarkSx`, `signatureMetaSx`, `oneLineSx`, `signedLineSx`, `codingRowSx`, `codingBadgeSx`, `codingCautionSx`: styles [visit-note-styles.ts:codingCautionSx]

## Invariants
- The note is read-only whenever `signed` is set [visit-note.tsx:VisitNote]
- Only `encounters.sign_note` holders see Save & Sign, which is disabled unless `canSign` (the page also requires `encounters.final_signoff`, KAN-2456); Save as Draft needs `encounters.create_visit_note`; Withdraw needs `encounters.unlock_note`; the template picker is disabled without `encounters.use_templates` [visit-note.tsx:VisitNote]
- A section with no title and one field takes that field's label as title [visit-note.tsx:VisitNote]
- An answer not listed in the options is shown, not dropped [visit-note.tsx:ChoicePicker]
- Flowsheet opens with one blank row; blank rows are not an answer; deleting a row with data asks first; read-only shows only rows with data [visit-note.tsx:FlowsheetTable]
- Multiselect keeps the template's option order; unknown lines kept separately [visit-note.tsx:Field]
- Lookup values are stored as labels, one per line; a code line must match `CODE - Description` [lookup-field.tsx:isCodeLine]
- A lookup with denied access falls back to a plain textarea with a hint [lookup-field.tsx:LookupField]
- Nurses rows list provider accounts, staff rows list user accounts [lookup-field.tsx:USER_TYPE]
- Document shows only answered fields and non-empty sections; `print` changes presentation only [visit-note-document.tsx:VisitNoteDocument]
- Coding limits: 12 diagnoses, 50 lines, 4 modifiers, 4 pointers per line; units 0.01-99; every pointer must reference a listed diagnosis [visit-coding-schema.ts:visitCodingSchema, visit-coding-schema.ts:MAX_DIAGNOSES]
- Payload sends diagnoses in order, pointers as 1-based sequences, modifiers trimmed uppercase with blanks dropped [visit-coding-schema.ts:toCodingPayload]
- Coding autosaves 600 ms after the last valid change, skips identical payloads, rolls back `lastSaved` on failure, flushes on unmount, and is read-only when `!coding.editable` [visit-coding-card.tsx:CodingForm]
- Coding card renders nothing when `coding.hidden` [visit-coding-card.tsx:VisitCodingCard]
- Removing a diagnosis removes it from every line's pointers [visit-coding-card.tsx:Diagnoses]
- Unpicked pointer boxes disable once 4 are picked [visit-coding-card.tsx:Lines]
- Sign button disabled while the name is blank [sign-and-lock-dialog.tsx:SignAndLockDialog]
- Withdraw reason is required, max 500; dialog stays open if withdrawal returns false [withdraw-signature-schema.ts:withdrawSignatureSchema, withdraw-signature-dialog.tsx:WithdrawSignatureDialog]

## Side Effects
- Lookup option fetches via `useLookupOptions` (people, providers, clinicians, icd, cpt, vitals, medications) [lookup-field.tsx:LookupField, visit-note.tsx:FlowsheetTable]
- Visit coding read and save via `useVisitCoding` [visit-coding-card.tsx:VisitCodingCard]
- ICD master lookup `settingsMasterCodesList` when copying impressions [visit-coding-card.tsx:Diagnoses]
- `scrollIntoView` on the coding card element [visit-coding-schema.ts:scrollToCoding]
- Reads the session (`getSession`) for the default signer name and role [sign-and-lock-dialog.tsx:SignAndLockDialog]
- Callback outputs only for save / sign / withdraw: `onSaveDraft`, `onSign`, `onWithdraw`, `onChange`, `onTemplate`, `onWithdraw(reason)` [visit-note.tsx:VisitNote, withdraw-signature-dialog.tsx:WithdrawSignatureDialog]
- No storage or navigation.

## Verification
- Run: `npm test` (from frontend/)
