# post-procedure
## Overview
Step 7 (MD): `PostProcedureStep` shows tabs for complications, specimens (pathology) and letters via `LogPane`, handles print/view/download of logs, printing and viewing letters, and the Close encounter action. Internal components cover complication stats/filters and letter dialog/print.
## Interface
- Default `PostProcedureStep` (encounter, substep, onTab, onError, onSuccess, onClose, isClosing) [post-procedure-step.tsx:PostProcedureStep]
- Internal (not exported): `ComplicationStats`, `ComplicationFilters`, `LetterBody`, `LetterPrint`, `LetterDialog` [post-procedure-step.tsx]
## Invariants
- `readOnly` is `encounter.status === 'closed'` [post-procedure-step.tsx:PostProcedureStep]
- Close is disabled while `unsigned` lists any of: check-out doc, checklist doc, procedure report (`report_status !== 'signed'`) [post-procedure-step.tsx:PostProcedureStep]
- Close button gated by permission `encounters.post_procedure_documentation`; add button gated by `LOG_PERMISSION[tab]` and hidden when readOnly [post-procedure-step.tsx:PostProcedureStep]
- Complication filters (type, severity) apply to the table, the stats and the printed log; stats use `SEVERITY_RANK` (list order mildest first) [post-procedure-step.tsx:matches, ComplicationStats]
- Log print/view/download is offered only on specimens and complications tabs [post-procedure-step.tsx:sheetLog]
- Letter print shows the procedure provider's signature image or name [post-procedure-step.tsx:LetterPrint]
- Print button in letter dialog gated by `PRINT_PROCEDURE_FORMS` [post-procedure-step.tsx:LetterDialog]
## Side Effects
- PDF print/view/download via `usePdfActions`/`useSheetJob` [post-procedure-step.tsx:printLetter, runLog]
- Calls `onClose()` (closes encounter) then onSuccess `MSG.encounterClosed`, or onError with `describeApiError` [post-procedure-step.tsx:PostProcedureStep]
- Signature image URL from `getSettingsPracticeUsersSignatureRetrieveUrl` [post-procedure-step.tsx:LetterPrint]
## Verification
- Run: `npm test` (from frontend/)
