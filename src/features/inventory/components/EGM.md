# inventory/components

## Overview
Count-sheet table/rows/verification band, print sheet, medication table/dialog, and pure schemas and arithmetic.

## Interface
- `CountSheetTable`, `CountVerificationBand`, `CountSheetPrintSheet`, `MedicationDialog`, `MedicationTable` (default exports).
- `CountFigureCell`, `CountPersonCell`, `CountFigureWithPerson`, `CountMedicationCell`, `CountRowActionCell`, `DiscrepancyChip`, `INACTIVE_ROW_TIP`, `CountField` [count-row-form.tsx].
- `num`, `expectedEnd`, `discrepancy`, `countable`, `isSheetLocked` [count-arithmetic.ts].
- `countRowSchema`, `countSheetSchema`, `toFormRow` [count-schema.ts]; `nursePairSchema`, `EMPTY_NURSE_PAIR` [count-verification-schema.ts]; `medicationSchema`, `MedicationFormValues` [medication-schema.ts].
- `PRINT_COLUMNS`, `CSV_COLUMNS`, `SheetColumn` [count-sheet-columns.ts].

## Invariants
- expectedEnd = start + added - given - wasted, rounded to 2 decimals; discrepancy is null while end is blank [count-arithmetic.ts].
- A sheet is locked only if it has active lines and all are confirmed [count-arithmetic.ts:isSheetLocked].
- Start count required; Given By required when given > 0; Witness required when wasted > 0 [count-schema.ts:countRowSchema].
- Nurse initials 1-8 chars each [count-verification-schema.ts:nursePairSchema].
- Strength: up to 7 digits and 3 decimals, number only [medication-schema.ts:medicationSchema].
- Print/CSV columns read the saved row only [count-sheet-columns.ts].
- Permission gates: `inventory.edit_medication`, `inventory.adjust_quantity` [count-row-form.tsx]; `inventory.record_waste` [count-sheet-table.tsx]; `inventory.reconcile` [count-verification-band.tsx]; menu gating via `useItemGate` with `inventory.edit_medication` [medication-table.tsx].

## Side Effects
- None directly (callbacks to the pages).

## Verification
- Run: `npm test`
