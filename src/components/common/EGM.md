# components/common

Shared, feature-agnostic UI building blocks. Consumers import through the barrel.

## Interface

- [index.ts] barrel re-exporting the shared components (e.g. `CommonSnackbar`, `UserAvatar`, `DataTable`, `ConfirmationPopUp`, `CustomAutoComplete`, `CustomButton`, `CustomDialog`, `CustomDrawer`, `CustomInput`, `CustomSelect`, `ColorPicker`, ...) and their prop types. Some components (e.g. `RouteFallback`, `documents`) are imported by path, not the barrel.

## Invariants

- Colors come from `src/theme/palette`, per project convention; component styles read the MUI theme [theme/index.ts].
- Per-component invariants live in each child contract below.

## Side Effects

None at this level; the barrel only re-exports [index.ts]. Child side effects are in their own contracts.

## Tests

`npm test`.

## Children
- [action-menu](./action-menu/EGM.md)
- [authed-image](./authed-image/EGM.md)
- [avatar-upload](./avatar-upload/EGM.md)
- [card-carousel](./card-carousel/EGM.md)
- [change-password-fields](./change-password-fields/EGM.md)
- [choice-group](./choice-group/EGM.md)
- [color-picker](./color-picker/EGM.md)
- [common-snackbar](./common-snackbar/EGM.md)
- [common-table](./common-table/EGM.md)
- [confirmation-pop-up](./confirmation-pop-up/EGM.md)
- [consent-signer](./consent-signer/EGM.md)
- [custom-auto-complete](./custom-auto-complete/EGM.md)
- [custom-buttons](./custom-buttons/EGM.md)
- [custom-checkbox](./custom-checkbox/EGM.md)
- [custom-dialog](./custom-dialog/EGM.md)
- [custom-drawer](./custom-drawer/EGM.md)
- [custom-fileupload](./custom-fileupload/EGM.md)
- [custom-input](./custom-input/EGM.md)
- [custom-label](./custom-label/EGM.md)
- [custom-multiselect](./custom-multiselect/EGM.md)
- [custom-radio](./custom-radio/EGM.md)
- [custom-search](./custom-search/EGM.md)
- [custom-select](./custom-select/EGM.md)
- [custom-text-area](./custom-text-area/EGM.md)
- [date-picker-field](./date-picker-field/EGM.md)
- [date-time-field](./date-time-field/EGM.md)
- [documents](./documents/EGM.md)
- [drawer-form-footer](./drawer-form-footer/EGM.md)
- [edge-scroller](./edge-scroller/EGM.md)
- [insurance-card-slot](./insurance-card-slot/EGM.md)
- [list-page](./list-page/EGM.md)
- [lookup-denied-hint](./lookup-denied-hint/EGM.md)
- [macro-text-area](./macro-text-area/EGM.md)
- [material-symbol](./material-symbol/EGM.md)
- [pagination](./pagination/EGM.md)
- [pdf-viewer](./pdf-viewer/EGM.md)
- [pill-tabs](./pill-tabs/EGM.md)
- [pin-input](./pin-input/EGM.md)
- [profile-photo-button](./profile-photo-button/EGM.md)
- [rhf-wrappers](./rhf-wrappers/EGM.md)
- [route-error](./route-error/EGM.md)
- [section-placeholder](./section-placeholder/EGM.md)
- [signature-pad](./signature-pad/EGM.md)
- [signature-upload](./signature-upload/EGM.md)
- [skeletons](./skeletons/EGM.md)
- [skippable-field](./skippable-field/EGM.md)
- [sortable-header](./sortable-header/EGM.md)
- [stat-tiles](./stat-tiles/EGM.md)
- [status-toggle](./status-toggle/EGM.md)
- [tile-carousel](./tile-carousel/EGM.md)
- [time-picker-field](./time-picker-field/EGM.md)
- [truncated-text](./truncated-text/EGM.md)
- [user-avatar](./user-avatar/EGM.md)
