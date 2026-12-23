# schedule/components/g-estimator

## Overview
Good-faith estimate dialog, steps, sheet and preview.

## Interface
- [g-estimate-preview.tsx:default] (exported via barrel); [g-estimator-dialog.tsx], [g-estimator-sheet.tsx], [g-estimator-step-encounter.tsx], [g-estimator-step-rates.tsx]
- [g-estimator-schema.ts] form schema; [g-estimator-styles.ts] sx styles

## Invariants
- State comes from `../../hooks/use-g-estimator.ts`; components stay presentational.

## Side Effects
- Printing via preview; network only via hooks.

## Verification
- Run: `npm test`
