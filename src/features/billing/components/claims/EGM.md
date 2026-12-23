# billing/components/claims

Claims worklist, claim editor, EOB/issue/transfer dialogs. Child: [./paper-claim/EGM.md]. Verify: `npm test`.

## Interface

- Components: [claims.tsx:Claims] (tab), [claim-editor.tsx:ClaimEditor], [claim-editor.tsx:ClaimCreator], [claim-lines.tsx:ClaimLines], [claim-diagnoses.tsx:ClaimDiagnoses], [claim-issues.tsx:ClaimIssuesBox], [claim-scrub-notes.tsx:ScrubNotes], [claim-scrub-notes.tsx:ScrubSummary], [claim-activity-drawer.tsx:ClaimActivityDrawer], [claim-eob-dialog.tsx:ClaimEobDialog], [primary-eob-editor.tsx:PrimaryEobEditor], [primary-eob-editor.tsx:PrimaryClaimFacts], [transfer-to-patient-dialog.tsx:TransferToPatientDialog].
- Editor schema: [claim-editor-schema.ts:claimEditorSchema], [claim-editor-schema.ts:claimCreateSchema], [claim-editor-schema.ts:secondaryClaimEditorSchema], [claim-editor-schema.ts:claimNoteSchema], [claim-editor-schema.ts:fromClaim], [claim-editor-schema.ts:toClaimPayload], [claim-editor-schema.ts:emptyLine], [claim-editor-schema.ts:fourBoxes], [claim-editor-schema.ts:perUnit], [claim-editor-schema.ts:lineTotal], [claim-editor-schema.ts:problemsAt], [claim-editor-schema.ts:scrubFieldLabel], [claim-editor-schema.ts:hasCondition], [claim-editor-schema.ts:ndcUnitOfMaster], limits [claim-editor-schema.ts:MAX_DIAGNOSES, MAX_POINTERS, MAX_MODIFIERS, MAX_LINES, POINTER_LETTERS], [claim-editor-schema.ts:CONDITION_DATE_LABEL], types [claim-editor-schema.ts:ClaimEditorValues, ClaimLineValues, LineCarry, ClaimNoteValues].
- Transfer schema: [transfer-to-patient-schema.ts:buildTransferSchema], [transfer-to-patient-schema.ts:transferDefaults], [transfer-to-patient-schema.ts:toTransferPayload], [transfer-to-patient-schema.ts:transferredOf], [transfer-to-patient-schema.ts:lineRemaining], [transfer-to-patient-schema.ts:claimRemaining], type [transfer-to-patient-schema.ts:TransferValues].
- Data: [claims-data.ts:CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE, CLAIM_STATUS_VALUE, CLAIM_CHIP_STATUSES, CLAIM_BULK, EDITABLE_STATUSES, CORRECTABLE_STATUSES, EOB_STATUSES, APPEALABLE_STATUSES, TRANSFERABLE_STATUSES], [claims-data.ts:chipParam], [claims-data.ts:chipOfParam], [claims-data.ts:ATTACHMENT_ACCEPT], [claims-data.ts:ATTACHMENT_MAX_BYTES], [claims-data.ts:PAYER_ORDER_LABEL], [claims-data.ts:PAYER_ORDER_TONE], [claims-data.ts:CLAIM_STAGES], [claims-data.ts:claimProgress], [claims-data.ts:eventsByStage], [claims-data.ts:eventsByAttempt], [claims-data.ts:CLAIM_EVENT_LABEL], [claims-data.ts:primaryEob], type [claims-data.ts:PrimaryEobRow].
- Issues: [claim-issues-data.ts:claimIssues], [claim-issues-data.ts:issueSections], [claim-issues-data.ts:sectionOf], [claim-issues-data.ts:ISSUE_SECTION_LABEL], types [claim-issues-data.ts:IssueSection, ClaimIssue, IssueKind, ClaimIssues].
- Styles: [claim-editor-styles.ts:SCRUB_TONE, sectionSx, sectionTitleSx, fieldGridSx, itemCardSx, badgeSx, mutedTextSx, collectedStripSx, moneyGridSx, moneyHeadSx, moneyCellSx, errorTextSx, pageGridSx, asideSx, cardSx, factRowSx, cardHeadSx, searchBoxSx, subSectionSx, subSectionTitleSx, pointerChipSx, collectedCardSx, modifierGridSx].

## Invariants

- Editing, correcting, EOB, appeal and transfer actions are gated by the status lists in `claims-data.ts` (e.g. [claims-data.ts:EDITABLE_STATUSES]).
- Line/diagnosis/pointer/modifier counts are capped by [claim-editor-schema.ts:MAX_LINES] etc.
- Claim payloads are built only via [claim-editor-schema.ts:toClaimPayload].
- Attachments limited by [claims-data.ts:ATTACHMENT_MAX_BYTES].

## Side Effects

- Mutations invalidate claim list/detail [../../hooks/use-claims.ts:useSubmitClaim, useClaimActions]; attachments open in a new tab [../../hooks/use-claims.ts:openClaimAttachment].
