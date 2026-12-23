# insurance-card-slot

## Purpose
One photo slot for the front or back of an insurance card; read-only or an image picker depending on `onChange`.

## Interface
- `InsuranceCardSlot({ side: 'front'|'back', url?, onChange?, path? })` default [insurance-card-slot.tsx:InsuranceCardSlot]

## Invariants
- Same component for read and write: `onChange` present means picker, absent means read-only [insurance-card-slot.tsx:InsuranceCardSlot]
- Card shape is fixed: aspect ratio 1.586, max width 280px [insurance-card-slot.tsx:CARD_MAX_WIDTH]
- Empty state is a plain dashed box, never a card drawing [insurance-card-slot.tsx:InsuranceCardSlot]
- `useImagePicker` is always called (no-op callback when read-only) [insurance-card-slot.tsx:InsuranceCardSlot]
- Remove calls `onChange('')`; nothing is deleted until the form is saved [insurance-card-slot.tsx:InsuranceCardSlot]
- Stored images are shown through `AuthedImage` with `path`; blob previews as-is [insurance-card-slot.tsx:InsuranceCardSlot]

## Side Effects
- Opens a file picker via `useImagePicker` when editable [insurance-card-slot.tsx:InsuranceCardSlot]
- Fetches the stored image with auth through `AuthedImage` [insurance-card-slot.tsx:InsuranceCardSlot]

## Test command
npm test
