# schedule/components/triage

## Overview
Nurse triage drawer with vitals and medication dialogs.

## Interface
- [triage-drawer.tsx:default] (exported as TriageDrawer); [triage-vitals-dialog.tsx], [triage-medication-dialog.tsx], [triage-styles.ts]

## Invariants
- Drafts use types from `../../constants/triage.ts`; persistence via `useTriage`.

## Side Effects
- Saves vitals/medications via hook mutations.

## Verification
- Run: `npm test`
