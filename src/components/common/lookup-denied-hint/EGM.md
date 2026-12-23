# lookup-denied-hint

## Purpose
Note shown under a field whose lookup returned 403, saying the user can continue.

## Interface
- `LookupDeniedHint` (default) - props `{thing: string}` [lookup-denied-hint.tsx:LookupDeniedHint]
- `LookupDeniedHintProps` [lookup-denied-hint.tsx]
- `lookupDeniedHintSx`, `lookupDeniedText(thing)` [lookup-denied-hint-styles.ts]

## Invariants
- Text is exactly "You don't have access to {thing}. You can still continue." [lookup-denied-hint-styles.ts:lookupDeniedText]
- Rendered with `role="note"` [lookup-denied-hint.tsx:LookupDeniedHint]

## Side Effects
None

## Test command
npm test
