// Common Snackbar
export { default as CommonSnackbar } from './common-snackbar/common-snackbar';

// User Avatar (image + initials + loading)
export { UserAvatar } from './user-avatar/user-avatar';
export type { UserAvatarProps } from './user-avatar/user-avatar';

// Common Table — the app-wide DataTable + shared tokens
export { default as DataTable, type DataTableColumn, ACTIONS_COLUMN_WIDTH, Clip } from './common-table';
export * from './common-table/widgets/common-table-widgets';

// Confirmation Pop Up
export { default as ConfirmationPopUp } from './confirmation-pop-up/confirmation-pop-up';

// Custom Auto Complete (server-driven typeahead)
export { default as CustomAutoComplete, type AutoCompleteOption } from './custom-auto-complete/custom-auto-complete';
export { default as CustomMultiAutoComplete } from './custom-auto-complete/custom-multi-auto-complete';

// Custom Buttons
export { default as CustomButton } from './custom-buttons/custom-buttons';

// Custom Checkbox
export { CustomCheckbox } from './custom-checkbox/custom-checkbox';
export * from './custom-checkbox/custom-checkbox-styles';

// Color Picker (basic swatch grid + custom HSV picker)
export { default as ColorPicker, type ColorPickerProps } from './color-picker/color-picker';
export { default as SwatchButton, type SwatchButtonProps } from './color-picker/swatch-button';

// Custom Dialog
export { default as CustomDialog } from './custom-dialog/custom-dialog';
export { default as DialogFooter } from './custom-dialog/dialog-footer';
export { compactDialogBodySx, compactDialogFooterSx, compactDialogSx } from './custom-dialog/widgets/compact-dialog-styles';

// Custom Drawer
export { default as CustomDrawer } from './custom-drawer/custom-drawer';
export { default as DrawerFormFooter } from './drawer-form-footer/drawer-form-footer';

// Custom File Upload
export { default as CustomFileUpload } from './custom-fileupload/custom-fileupload';

// Custom Input
export { default as CustomInput } from './custom-input/custom-input';

// Custom Label
export { default as CustomLabel } from './custom-label/custom-label';
export { default as ChangePasswordFields } from './change-password-fields/change-password-fields';

// Custom Multiselect
export { default as CustomMultiSelect } from './custom-multiselect/custom-multiselect';

// Custom Radio
export { CustomRadio } from './custom-radio/custom-radio';

// Custom Search
export { default as CustomSearchFilter } from './custom-search/custom-search-filter';

// Custom Select
export { default as CustomSelect } from './custom-select/custom-select';

// Custom Text Area
export { default as CustomTextArea } from './custom-text-area/custom-textarea';
export { default as MacroTextArea, MACRO_PLACEHOLDER } from './macro-text-area/macro-text-area';

// Date Picker
export { default as DatePickerField } from './date-picker-field/date-picker-field';

// Material Symbols (webfont icon, subsetted in index.html)
export {
  default as MaterialSymbol,
  type MaterialSymbolName,
  type MaterialSymbolProps,
} from './material-symbol/material-symbol';

// Pagination
export { default as Paginator } from './pagination/pagination';

// Time Picker
export { default as TimePickerField } from './time-picker-field/time-picker-field';
export { default as TruncatedText } from './truncated-text/truncated-text';
export type { TruncatedTextProps } from './truncated-text/truncated-text';

// Pill Tabs
export { PillTabs, type PillTabOption } from './pill-tabs';
export { default as ConsentSigner } from './consent-signer/consent-signer';
export { initialSigner, signedByLabel, signerReady, signerRelationship, type Signer, type SignerType } from './consent-signer/signer';

// Edge Scroller
export { EdgeScroller, type EdgeScrollerProps } from './edge-scroller';

// Skeletons (loading placeholders shaped like the content they replace)
export { CardSkeleton } from './skeletons/card-skeleton';
export { RouteFallback } from './skeletons/route-fallback';
export { RouteError } from './route-error/route-error';

// Stat tiles (dashboard KPIs, report summaries)
export { default as StatTiles, type StatTile } from './stat-tiles/stat-tiles';
export { default as TileCarousel } from './tile-carousel/tile-carousel';
export { statGridSx, tileSliderSx, type StatTone } from './stat-tiles/stat-tiles-styles';

// Section Placeholder (scaffolding body for sections without a real page yet)
export {
  default as SectionPlaceholder,
  type SectionPlaceholderProps,
} from './section-placeholder/section-placeholder';

// Lookup Denied Hint (a field's options the role may not read — the work still goes on)
export {
  default as LookupDeniedHint,
  type LookupDeniedHintProps,
} from './lookup-denied-hint/lookup-denied-hint';

// Status Toggle (active / inactive switch with the word beside it)
export {
  default as StatusToggle,
  type StatusToggleProps,
} from './status-toggle/status-toggle';

// Sortable Header (three-state column header for DataTable)
export { default as SortableHeader, type SortableHeaderProps, type SortDirection } from './sortable-header/sortable-header';

// List Page (shared layout tokens + empty state for toolbar → table → footer screens)
export { default as ListEmptyState, type ListEmptyStateProps } from './list-page/list-empty-state';
export { default as FilterGroup } from './list-page/filter-group';
export * from './list-page/list-page-styles';
// Image uploads — app-wide, not settings-only. All three put the file in the
// practice's bucket and hand the form a URL; see `hooks/use-image-upload`.
export { AvatarUpload, type AvatarUploadProps } from './avatar-upload';
export { SignatureUpload, type SignatureUploadProps } from './signature-upload';
// The pad on its own, for a form that stores the drawing itself (the interview's signature).
export { SignaturePad, type SignaturePadProps } from './signature-pad';
export { default as InsuranceCardSlot } from './insurance-card-slot/insurance-card-slot';

export { default as AuthedImage } from './authed-image/authed-image';
// Option grids the Patient Interview Form's radio / checkbox sections render through.
export { RadioGroupField, CheckboxGroupField, OptionGrid, type ChoiceOption } from './choice-group/choice-group';
export { default as ProfilePhotoButton } from './profile-photo-button/profile-photo-button';
// Filed documents — preview + upload dialogs shared by the EHR chart and the patient portal.
export * from './documents';
export { default as CardCarousel } from './card-carousel/card-carousel';
export type { CarouselItem } from './card-carousel/card-carousel';
// The in-app PDF reader; `viewPdf` (lib/download) opens it. Mount the host once.
export { default as PdfViewerHost } from './pdf-viewer/pdf-viewer-host';

// PIN — one masked box per digit (kiosk PIN)
export { default as PinInput, type PinInputProps } from './pin-input/pin-input';
export { default as SkippableField } from './skippable-field/skippable-field';
export { checkNote, NOTE_MAX } from './skippable-field/skip-note';
