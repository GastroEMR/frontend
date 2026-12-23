# common-snackbar

## Purpose
Toast notification (white card, colored left spine, drain-bar timer), bottom-left by default.

## Interface
- `CommonSnackbar({ message, status, isOpen, onClose, inline? })` default [common-snackbar.tsx:CommonSnackbar]
- Types `SnackbarStatus` ('success'|'error'|'warning'|'info'), `SnackbarProps` [common-snackbar.tsx]

## Invariants
- Renders null when `isOpen` is false [common-snackbar.tsx:CommonSnackbar]
- Status styling comes from one lookup table `VARIANTS` [common-snackbar.tsx:VARIANTS]
- `role="alert"` for error, `role="status"` otherwise [common-snackbar.tsx:CommonSnackbar]
- Auto-close is the CSS drain animation ending (`onAnimationEnd` calls `onClose`); hover pauses it, so no JS timer [common-snackbar.tsx:CommonSnackbar]
- `inline` renders in place (position relative); otherwise fixed at bottom/left 24, above modals [common-snackbar.tsx:CommonSnackbar]
- Marked `data-no-print` [common-snackbar.tsx:CommonSnackbar]

## Side Effects
- Non-inline mode portals into `document.body` [common-snackbar.tsx:CommonSnackbar]

## Test command
npm test
