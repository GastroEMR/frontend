# custom-dialog/widgets

## Purpose
Style objects for `CustomDialog` and compact-variant dialogs.

## Interface
- `customDialogStyles` - `{dialog, dialogTitle, closeIcon}` sx [custom-dialog-styles.ts:customDialogStyles]
- `compactDialogSx`, `compactDialogBodySx`, `compactDialogFooterSx` - compact dialog (12px/16px head, 6px body, scrolling at 60vh) [compact-dialog-styles.ts]

## Invariants
- Title is painted above content (`zIndex: 2`) so scrolled content does not show through [custom-dialog-styles.ts:customDialogStyles.dialogTitle]
- Colors from `theme/palette` [custom-dialog-styles.ts]

## Side Effects
None

## Test command
npm test
