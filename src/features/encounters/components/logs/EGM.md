# logs
## Overview
Generic encounter log UI driven by `LOGS` definitions: `LogPane` composes the card, `LogTable`, add/edit `LogEntryDialog`, delete confirmation and `LogEndDialog` (IV/oxygen). Supporting `ConfirmInitials` control and end-dialog zod schemas.
## Interface
- Default `LogPane` (encounter, logKey, readOnly, onError, onSuccess, filter, above, onView, onPrint, addSignal, title, subtitle, action) [log-pane.tsx:LogPane]
- Default `LogTable` (def, rows, loading, readOnly, onEdit/onDelete/onEnd/onView/onPrint, filtered): table, splits rows into active/done when `def.split` [log-table.tsx:LogTable]
- Default `LogEntryDialog` (def, open, editing, allergies, encounterUuid, day, onClose, onSubmit, onSaved) with field renderers for toggle, yesno, initials, select/dose, textarea, date, datetime, time, combo, medication, person, recipient [log-entry-dialog.tsx:LogEntryDialog]
- Default `LogEndDialog` (kind 'iv'|'oxygen', row, busy, onClose, onEnd) [log-end-dialog.tsx:LogEndDialog]
- Default `ConfirmInitials` (value, onChange, error, disabled) [confirm-initials.tsx:ConfirmInitials]
- `buildIvEndSchema`, `IvEndValues`, `OXYGEN_ENDS_BEFORE_START`, `buildOxygenEndSchema`, `OxygenEndValues` [log-end-schema.ts]
## Invariants
- Drawer opens while `addSignal` differs from the acknowledged value and not readOnly [log-pane.tsx:LogPane]
- Edit/Delete offered only when `def.editable ?? true`; End only when `def.endable` [log-pane.tsx:LogPane]
- `above` and `action` functions receive all rows (unfiltered) [log-pane.tsx:LogPane]
- Edit/End/Remove require `!readOnly` and `LOG_PERMISSION[def.key]`; View is ungated; Print gated by `PRINT_PROCEDURE_FORMS` [log-table.tsx:Table]
- Rows arrive oldest-first; newest matching `def.latest` gets a "Latest" badge [log-table.tsx:Table]
- Active/done split uses `r[split.field] === split.active`; End shown only in the active table [log-table.tsx:LogTable]
- Long values are clipped with tooltip unless `multiline`; clip is removed in print media [log-table.tsx:clipSx, Table]
- Entry form validates via `buildLogSchema(def.fields, { start })` with mode 'onTouched'; server field errors map to fields, else a banner [log-entry-dialog.tsx:LogEntryDialog]
- Letter drafts fetched only when `def.key === 'letters'`, not editing, and a kind is chosen; draft replaces subject/body only if untouched [log-entry-dialog.tsx:LogEntryDialog]
- Dialog closes and `onSaved` fires only after `onSubmit` resolves [log-entry-dialog.tsx:submit]
- Required pick selects have no deselect (`enableDeselect={!required}`) [log-entry-dialog.tsx:Field]
- Recipient options always end with `OTHER_RECIPIENT` [log-entry-dialog.tsx:RecipientField]
- `stock_dose` is form-only and never sent [log-entry-dialog.tsx:MedicationField]
- Initials value is the session's, toggled between it and '' [confirm-initials.tsx:ConfirmInitials]
- IV end: `left_ml` between 0 and the hung volume; oxygen end time not before start minute (HH:mm compare) [log-end-schema.ts]
- End stamp `ended_at` uses `nowSeconds()`; oxygen default stop time is now [log-end-dialog.tsx:IvEndForm, OxygenEndForm]
## Side Effects
- `useEncounterLog` add/edit/remove/end (network) [log-pane.tsx:LogPane]
- GET letters draft, medications list (search debounced 250 ms, page_size 200), patients list (ACTIVE, page_size 50, debounced 300 ms), clinicians/people lookups [log-entry-dialog.tsx:LogEntryDialog, MedicationField, PatientRecipientField, ClinicianRecipientField, PersonField]
- Reads session initials [confirm-initials.tsx:ConfirmInitials]
- Calls onSuccess/onError toast callbacks [log-pane.tsx:LogPane]
## Verification
- Run: `npm test` (from frontend/)
