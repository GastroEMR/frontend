# schedule/components/check-in

## Overview
Check-in and kiosk consent UI: question rail, document pane, signing flow, print sheet.

## Interface
- [kiosk-consent-flow.tsx:default], [kiosk-exit-button.tsx:default], [kiosk-thank-you.tsx:default] (re-exported by `../../index.ts`)
- [check-in-questions.tsx], [check-in-rail.tsx], [check-in-document-pane.tsx], [check-in-complete-dialog.tsx], [check-in-print-sheet.tsx], [consent-text.tsx] (default exports, internal)

## Invariants
- Kiosk components are consumed by the kiosk feature only through the schedule barrel.

## Side Effects
- Kiosk flow signs documents through callbacks supplied by callers (see `../../../kiosk/hooks`).

## Verification
- Run: `npm test`
