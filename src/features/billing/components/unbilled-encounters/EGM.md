# billing/components/unbilled-encounters

Worklist of completed visits with no invoice/claim. Verify: `npm test`.

## Interface

- [unbilled-encounters.tsx:UnbilledEncounters] tab component (uses [../../hooks/use-unbilled.ts:useUnbilled]).
- [unbilled-encounters-data.ts:posLabel], [unbilled-encounters-data.ts:codingTooltip], [unbilled-encounters-data.ts:encounterPath], [unbilled-encounters-data.ts:deskStatus].

## Invariants

- None

## Side Effects

- None directly; navigates to encounter paths from [unbilled-encounters-data.ts:encounterPath].
