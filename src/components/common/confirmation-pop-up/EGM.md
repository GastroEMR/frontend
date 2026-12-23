# confirmation-pop-up

## Purpose
Confirm/cancel dialog built on `CustomDialog`, with optional destructive styling and an in-flight lock.

## Interface
- `default ConfirmationPopUp` props: `open`, `onClose`, `onConfirm`, `message` (string|node), `confirmDisabled?`, `loading?`, `errorMessage?`, `destructive?`, `confirmLabel?` ("Confirm"), `title?` ("Confirm"), `cancelLabel?` ("Cancel") [confirmation-pop-up.tsx:ConfirmationPopUp].

## Invariants
- While `loading`, both buttons are disabled and the dialog's `onClose` is ignored, preventing double submit [confirmation-pop-up.tsx:ConfirmationPopUp].
- Empty `message` falls back to "Do you really want to go ahead with this operation?" [confirmation-pop-up.tsx:ConfirmationPopUp].
- `destructive` swaps confirm colours to `palette.negative` [confirmation-pop-up.tsx:ConfirmationPopUp].
- Confirm is disabled when `confirmDisabled` or `loading` [confirmation-pop-up.tsx:ConfirmationPopUp].

## Side Effects
None (callbacks only).

## Test command
npm test
