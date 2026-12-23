# status-toggle

## Purpose
Active/inactive switch with text label; confirms before deactivating.

## Interface
- `StatusToggle` (default), `StatusToggleProps` - `isActive, recordLabel, isPending?, onToggle` [status-toggle.tsx:StatusToggle]

## Invariants
- Deactivating opens `ConfirmationPopUp` first; activating calls `onToggle` immediately [status-toggle.tsx:onChange]
- Switch disabled while `isPending` [status-toggle.tsx]
- aria-label "Mark {recordLabel} inactive|active" [status-toggle.tsx]
- Takes a boolean, no feature-enum imports [status-toggle.tsx:StatusToggleProps]

## Side Effects
None (local confirm state; `onToggle` is caller's)

## Test command
npm test
