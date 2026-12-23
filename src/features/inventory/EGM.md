# inventory

## Overview
Medication inventory: daily controlled-drug count sheet with two-nurse verification and lock, stock list, per-drug history and log.

## Interface
- `inventoryRoutes`: `/inventory`, `/inventory/medications`, `/inventory/medications/:uuid`, `/inventory/medications/:uuid/log` [routes.tsx].
- Re-exports `discrepancy`, `expectedEnd`, `isSheetLocked`, `num`, `CountSheetRow`, `Medication`, `MEDICATION_UNIT_OPTIONS`, `formatStrength`, `MedicationDialog`, `fromApiMedication`, `toApiMedication`, `useMedications` [index.ts].
- Types `Medication`, `MedicationSortKey`, `CountSheetRow`, `CountVerification` [types.ts].

## Invariants
- `CountSheetRow.id` is null until the line is filed [types.ts:CountSheetRow].
- `/inventory` must exist (nav test asserts it) [routes.tsx].
- Pages lazy loaded.

## Side Effects
- None at this level; see hooks and pages.

## Subdirectories
- [components](./components/EGM.md), [constants](./constants/EGM.md), [hooks](./hooks/EGM.md), [pages](./pages/EGM.md)

## Verification
- Run: `npm test`
