# intra
## Overview
Step 2 (Intra-procedure Management, RN). `IntraStep` is a tabbed `DocFrame` over eight substeps: log tabs (via `LogPane`), a Nursing Times tab, a Medication inventory tab and a To-recovery (discharge) tab. It also drives PDF print/view/download of the open tab or the whole record through `IntraPrintSheet`, which also exports `LogSection` for other steps.
## Interface
- Default `IntraStep` (props encounter, tab, onTab, onError, onSuccess, onRecoverySigned) [intra-step.tsx:IntraStep]
- Default `MedInventoryTab` (onSuccess, onError, addSignal): searchable practice cart table with add/edit/delete [med-inventory-tab.tsx:MedInventoryTab]
- Default `ToRecoveryTab` (encounter, onError, onSuccess, onSigned): Aldrete-gated discharge approval and sign/reopen [to-recovery-tab.tsx:ToRecoveryTab]
- Default `NursingTimesTab` (encounter, readOnly, onError, onSuccess): edit Time Out/Cecum/End times, derived Withdrawal Time [nursing-times-tab.tsx:NursingTimesTab]
- Default `IntraPrintSheet` (encounter, scope, title, onDone) and named `LogSection` (encounterUuid, logKey, hideEmpty, filter) [intra-print-sheet.tsx:IntraPrintSheet, LogSection]
- `MEDICATION_CATEGORIES`, `medicationCategoryLabel`, `addMedicationSchema`, `AddMedicationValues`, `ADD_MEDICATION_DEFAULTS` [add-medication-schema.ts]
- `panelSx`, `scoreTone`, `thresholdBadgeSx` styling helpers [to-recovery-styles.ts]
## Invariants
- `readOnly` is `encounter.status === 'closed'` [intra-step.tsx:IntraStep]
- Print buttons print the open tab; "Print all" (gated by `PRINT_PROCEDURE_FORMS`) prints scope 'all' [intra-step.tsx:runPdf]
- Add button: for log tabs other than `times` only when not readOnly and gated by `LOG_PERMISSION[tab]`; for `med-inventory` ungated [intra-step.tsx:IntraStep]
- Medication inventory list is `status: 1`, `page_size: 100`, search debounced 300 ms [med-inventory-tab.tsx:MedInventoryTab]
- Dialog add-signal opens until acknowledged on close (`seenSignal` pattern) [med-inventory-tab.tsx:MedInventoryTab]
- Submit failure is rethrown so the medication dialog stays open [med-inventory-tab.tsx:MedicationDialog onSubmit]
- Approval checkbox disabled when readOnly, no save permission, a save pending, or (not ready and Aldrete total < `ALDRETE_THRESHOLD`); withdrawing approval is never blocked by score [to-recovery-tab.tsx:ToRecoveryTab]
- Only the latest Discharge-phase Aldrete (`LOGS.aldrete.latest`) counts [to-recovery-tab.tsx:ToRecoveryTab]
- Sign & Save disabled while any blocker (no score, score below threshold, box unticked) exists [to-recovery-tab.tsx:blockers]
- "Sign again" shown only when encounter not closed, gated by `DOC_SIGN_PERMISSION['to-recovery']` [to-recovery-tab.tsx:ToRecoveryTab]
- Withdrawal Time is computed from the two last markers, never typed; future times allowed; retired markers shown read-only [nursing-times-tab.tsx:NursingTimesTab]
- Editing times requires `useCan(LOG_PERMISSION.times)` and not readOnly; empty draft yields `msg.required(marker)` [nursing-times-tab.tsx:NursingTimesTab, save]
- New time rows are saved with phase 'Intra' [nursing-times-tab.tsx:save]
- Strength must match `/^\d{1,7}(\.\d{1,3})?$/`; name max 200, unit max 16, concentration max 32 [add-medication-schema.ts:addMedicationSchema]
- Print sheet queries are enabled per scope (`shows`); each section holds the sheet via `data-pending` until loaded [intra-print-sheet.tsx:IntraPrintSheet, Section]
- Print table chunk size shrinks through `PRINT_CHUNK_FALLBACKS` only while the table is wider than its box [intra-print-sheet.tsx:useFittingChunk]
- `LogSection` returns null only when `hideEmpty`, query succeeded and no rows [intra-print-sheet.tsx:LogSection]
## Side Effects
- PDF print/view/download via `usePdfActions` and `useSheetJob` [intra-step.tsx:runPdf]
- GET inventory medications; POST/PATCH/DELETE medication, then invalidate medications list and count-sheet list queries [med-inventory-tab.tsx:MedInventoryTab]
- GET/PUT encounter document `to-recovery` via `useEncounterDocument` (`save`, `sign`, `unsign`); GET aldrete log via `useEncounterLog`; reads session name [to-recovery-tab.tsx:ToRecoveryTab]
- `useEncounterLog('times')` add/edit; reads `sessionInitials` [nursing-times-tab.tsx:save]
- Print sheet GETs: procedure logs list, inventory medications, procedure document `to-recovery` [intra-print-sheet.tsx:LogSection, IntraPrintSheet]
- `ResizeObserver` on the print table container [intra-print-sheet.tsx:useFittingChunk]
## Verification
- Run: `npm test` (from frontend/)
