# billing/components/appeals

Appeals worklist and appeal dialog. Verify: `npm test`.

## Interface

- [appeals.tsx:Appeals] tab component; [appeal-dialog.tsx:AppealDialog] create/edit dialog.
- [appeals-data.ts:APPEAL_STATUS_LABEL], [appeals-data.ts:APPEAL_STATUS_TONE], [appeals-data.ts:PAYER_REJECTED_STATUSES], [appeals-data.ts:APPEAL_CHIPS], type [appeals-data.ts:AppealChip].
- Uses [../../hooks/use-appeals.ts:useAppealsTable, useClaimAppeal, appealPdf].

## Invariants

- An appeal is open unless withdrawn [../../hooks/use-appeals.ts:isOpenAppeal].

## Side Effects

- Print/download of appeal PDF via [../../hooks/use-appeals.ts:appealPdf].
