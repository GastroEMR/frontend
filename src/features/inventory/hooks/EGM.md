# inventory/hooks

## Overview
Data hooks for the medication catalogue and the daily count sheet.

## Interface
- `useMedications(search, extraParams?)`, `fromApiMedication`, `toApiMedication` [inventory-use-medications.ts].
- `useCountSheet(countDate)`, `fromApiCountLine`, `verificationFrom`, `toApiCountLine`, type `NursePair` [inventory-use-count-sheet.ts].
- `useMedicationExport(showError)` returns `{exportMedications, isExporting}` [inventory-use-export.ts].

## Invariants
- Medication active state derives solely from `status !== CodeStatusEnum.NUMBER_0` [inventory-use-medications.ts:fromApiMedication].
- `start_count` is never sent on medication writes (read-only) [inventory-use-medications.ts:toApiMedication].
- Blank strength maps to null, blank start/end count to null, not zero [inventory-use-medications.ts:toApiMedication; inventory-use-count-sheet.ts:toApiCountLine].
- `handleConfirmSheet` upserts every row before confirming [inventory-use-count-sheet.ts:handleConfirmSheet].
- Export is server-side so it covers all pages, filtered by the trimmed search [inventory-use-export.ts].

## Side Effects
- Network: inventory medications CRUD, count-sheet list/lines/confirm/verify-start/verify-end/unlock, medications export [both hooks].
- After each write invalidates both medication list and count-sheet list queries [inventory-use-medications.ts:refresh; inventory-use-count-sheet.ts:refresh].
- `handleSaveAll` issues one PUT per row [inventory-use-count-sheet.ts:handleSaveAll].

## Verification
- Run: `npm test`
