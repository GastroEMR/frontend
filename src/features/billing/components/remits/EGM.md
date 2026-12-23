# billing/components/remits

Remits (ERA/EOB) worklist, remit details, manual remit entry, ERA posting, secondary COB. Verify: `npm test`.

## Interface

- Components: [remits.tsx:Remits] (tab), [remit-details.tsx:RemitDetails], [add-remit-dialog.tsx:AddRemitDialog], [post-era.tsx:PostEra], [post-era.tsx:PatientShare], [post-remit-dialog.tsx:PostRemitDialog], [delete-remit-confirm.tsx:DeleteRemitConfirm], [secondary-cob-dialog.tsx:SecondaryCobDialog], [secondary-eligibility.tsx:SecondaryEligibility].
- Data: [remits-data.ts:REMIT_SOURCE_LABEL, REMIT_STATUS_LABEL, REMIT_OUTCOME_LABEL, REMIT_OUTCOME_TONE, REMIT_SOURCE_TONE, REMIT_STATUS_TONE, PAYMENT_METHOD_LABEL, MATCH_METHOD_LABEL], [remits-data.ts:eraControlNumber], [remits-data.ts:toRemitRow], type [remits-data.ts:Remit].
- Summary: [remit-summary.ts:remitSummary], [remit-summary.ts:claimTotals], [remit-summary.ts:lineTotals], [remit-summary.ts:adjustmentsOf], [remit-summary.ts:isDenial], [remit-summary.ts:inTab], [remit-summary.ts:maskAccount], [remit-summary.ts:DENIED_STATUS, GROUP_LABEL, CARC], types [remit-summary.ts:Totals, ClaimTab].
- Entry schema: [remit-entry-schema.ts:remitEntrySchema], [remit-entry-schema.ts:toManualRemit], [remit-entry-schema.ts:fromEraDraft], [remit-entry-schema.ts:totalMismatch], [remit-entry-schema.ts:emptyRemitEntry], [remit-entry-schema.ts:emptyRemitClaim], [remit-entry-schema.ts:emptyUnmatchedLine], [remit-entry-schema.ts:linesFrom], [remit-entry-schema.ts:isScannedEob], constants [remit-entry-schema.ts:MAX_AMOUNT, ROUTING_DIGITS, ACCOUNT_MAX_DIGITS, CHECK_LABEL, ADJUSTMENT_GROUPS, CLAIM_STATUS_CODES, PAYMENT_METHODS], types [remit-entry-schema.ts:RemitEntryValues, RemitEntryClaim, EraPrefill].
- Post ERA schema: [post-era-schema.ts:postEraSchema], [post-era-schema.ts:emptyPostEra], [post-era-schema.ts:postEraTotals], [post-era-schema.ts:toRemitClaimPost], [post-era-schema.ts:hasPatientShare], [post-era-schema.ts:secondaryPolicyOn], [post-era-schema.ts:secondaryGap], [post-era-schema.ts:secondaryOutcome], [post-era-schema.ts:WRITE_OFF_REASON], [post-era-schema.ts:SECONDARY_CARCS], type [post-era-schema.ts:PostEraValues].
- COB schema: [secondary-cob-schema.ts:secondaryCobSchema], [secondary-cob-schema.ts:cobFromEra], [secondary-cob-schema.ts:toSecondaryLines], [secondary-cob-schema.ts:cobLineIssues], [secondary-cob-schema.ts:leftOver], [secondary-cob-schema.ts:sentOn], constants [secondary-cob-schema.ts:NOT_SENT_TO_SECONDARY, MAX_COB_ADJUSTMENTS, ADJUSTMENT_GROUPS, PRIMARY_PAID, PAID_DATE, ADJUSTMENT_GROUP, ADJUSTMENT_REASON, ADJUSTMENT_AMOUNT, CO45_NOT_SENT, NO_ADJUSTMENT], types [secondary-cob-schema.ts:SecondaryCobValues, SecondaryCobLine, CobLineFigures].
- Styles: [add-remit-styles.ts:NOTICE_TONES, noticeSx, splitSx, previewPaneSx, NoticeTone]; [secondary-cob-dialog-styles.ts:cobTableSx, cobHeadSx, cobRowSx, adjustmentRowSx, cellTextSx, leftOverSx, notSentSx].

## Invariants

- Manual remit totals must reconcile [remit-entry-schema.ts:totalMismatch]; amounts capped by [remit-entry-schema.ts:MAX_AMOUNT].
- Account numbers are masked for display [remit-summary.ts:maskAccount].
- Remit/claim payloads built only via [remit-entry-schema.ts:toManualRemit], [post-era-schema.ts:toRemitClaimPost], [secondary-cob-schema.ts:toSecondaryLines].
- `PAYMENT_METHOD_LABEL` here is distinct from [../payments/payment-schema.ts:PAYMENT_METHOD_LABEL].

## Side Effects

- Remit mutations invalidate remit and claim lists [../../hooks/use-remits.ts:useRemitActions].
- Uploaded EOB file previewed via `URL.createObjectURL` [add-remit-dialog.tsx:AddRemitDialog]; PDF/ERA open/download via [../../hooks/use-remits.ts:openRemitPdf, downloadRemitEra].
