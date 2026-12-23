# inventory/constants

## Overview
Unit picklist, strength formatter, and responsive style fragments.

## Interface
- `MEDICATION_UNIT_OPTIONS`, `formatStrength(strength, unit)`, `touchTargetSx`, `toolbarButtonsSx` [inventory-constants.ts].

## Invariants
- The unit list is a convenience only; nothing validates against it [inventory-constants.ts:MEDICATION_UNIT_OPTIONS].
- `formatStrength` returns just the unit when strength is null/undefined/empty [inventory-constants.ts:formatStrength].

## Side Effects
- None

## Verification
- Run: `npm test`
