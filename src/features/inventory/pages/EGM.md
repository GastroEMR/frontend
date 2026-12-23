# inventory/pages

## Overview
Route screens: count sheet (per date), stock list, drug history, drug log.

## Interface
Default exports: `InventoryCountSheetPage`, `InventoryListPage`, `InventoryHistoryPage`, `InventoryMedicationLogPage`.

## Invariants
- Count sheet form is keyed by date; only unlocked rows are validated for save/confirm [inventory-count-sheet-page.tsx: validateUnlocked].
- Actions are gated with `PermissionGate`: `inventory.export_sheet`, `inventory.adjust_quantity`, `inventory.reconcile`, `inventory.add_medication` [inventory-count-sheet-page.tsx, inventory-list-page.tsx].
- History/log pages read `:uuid` from route; log takes `?date=` [inventory-medication-log-page.tsx].

## Side Effects
- Network via `useCountSheet`, `useMedications`, `useMedicationExport`, `useInventoryMedicationsRetrieve`, `useInventoryMedicationsTracksList`.
- CSV download `count-sheet-<date>.csv` via `downloadCsv` [inventory-count-sheet-page.tsx:exportCsv]; prints the sheet.
- Navigation to `/inventory/...` [pages].

## Verification
- Run: `npm test`
