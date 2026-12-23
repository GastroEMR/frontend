export { settingsRoutes } from './routes';
export { default as SettingsCard } from './components/settings-card';
export type { SettingsCardProps } from './components/settings-card';
export { settingsCards } from './data/settings-cards';
export type { SettingsCard as SettingsCardData, SettingsCardItem } from './types';

/* ------------------------------------------------------------------------- *
 * Shared with the Profile feature
 *
 * Settings → Practice → Users is where an account is *administered*; Profile is
 * where its owner reads and edits their own. Same records, same drawers, so
 * these are published rather than copied — a field added to the provider drawer
 * has to appear in both places, and two copies is how it stops doing that.
 * ------------------------------------------------------------------------- */

export { default as AddProviderDrawer } from './components/practice-components/add-provider-drawer';
/* The patient chart's print letterhead reads the practice's name, address, phone, fax and NPI. */
export { usePracticeProfiles } from './hooks/practice-hooks/practice-use-profiles';
/* The interview form's real print reads the practice's default letterhead template. */
export { useDefaultPrintConfiguration, fromApiPrintConfiguration } from './hooks/practice-hooks/practice-use-print-configs';
/* The practice letterhead every printed document opens with. */
export { LetterheadBand, PracticePrintHeader } from './components/practice-components/practice-print-header';
export { usePrintPaper } from './hooks/practice-hooks/practice-use-print-paper';
/* Recall letters print under a chosen letterhead, the way the print preview draws it. */
export { default as PrintSheetPreview } from './components/practice-components/print-sheet-preview';
export { usePracticeFieldValues } from './hooks/practice-hooks/practice-use-print-field-values';
export type { PrintConfiguration, FooterFieldKey, PracticeFieldKey } from './types';
export {
  ALIGNMENT_COLUMN,
  FOOTER_FIELD_OPTIONS,
  FOOTER_FIELD_SAMPLES,
  footerOf,
  PRACTICE_FIELD_OPTIONS,
  marginInchesOf,
  TEXT_SIZE_PX,
  letterheadRowSx,
} from './constants/practice-constants/print-constants';
export { default as AddUserDrawer } from './components/practice-components/add-user-drawer';
export { default as PracticeProfileSkeleton } from './components/practice-components/practice-profile-skeleton';
export { PracticeChip } from './components/practice-components/practice-view-parts';
export { default as SettingsToneChip } from './components/settings-tone-chip';
export type { ChipTone } from './components/settings-tone-chip';
export {
  toApiProvider,
  toApiStaff,
  useMyDirectoryRecord,
  useUpdateProvider,
  useUpdateStaff,
} from './hooks/practice-hooks/practice-use-providers';
export { useActiveLocationOptions } from './hooks/practice-hooks/practice-use-location-options';
export {
  roleTone,
  USER_STATUS_META,
  USER_TYPE_META,
} from './constants/practice-constants/user-constants';
export { addressLines } from './types';
export type { PracticeUser, ProviderLicense } from './types';

/* ------------------------------------------------------------------------- *
 * Shared with the Inventory feature
 *
 * The list/table engine behind every settings list serves the medication
 * catalogue too. Published rather than copied or moved: a second copy of the
 * page-anchor and debounce rules is how two lists start paginating differently.
 * ------------------------------------------------------------------------- */

export { useMasterServerTable, toggleSort, DEFAULT_ROWS_PER_PAGE } from './hooks/master-hooks/master-use-table';
