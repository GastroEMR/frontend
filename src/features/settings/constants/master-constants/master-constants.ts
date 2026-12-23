import { PAYER_TYPES } from '../../../../lib/payer-options';
import { CategoryEnum, type EnrollTypeEnum } from '../../../../sdk/schemas';
import type { MasterTab } from '../../types';

/**
 * Master module constants: the fixed vocabularies and configuration the Master
 * screens are built from.
 *
 * These are the vocabularies the screens are built from. The mock rows that
 * used to sit beside them are gone — every Master list is served by the API now.
 *
 * Note the direction of the dependency: the enum-style values are declared here
 * and `types.ts` derives its unions from them, so a new status or tab is added
 * in exactly one place. The `MasterTab` import above is type-only and erased at
 * build time, so this file and `types.ts` never form a runtime cycle.
 */

/**
 * Tab ids in display order. These double as the URL segment
 * (`/settings/master/<id>`), so they match the `to` slugs on the Master settings
 * card — a card row lands on its tab directly.
 */
export const MASTER_TAB_IDS = [
  'data-import',
  'icd-10-codes',
  'cpt-codes',
  'payer',
  'instrument',
  'clinician-directory',
  'pharmacy',
  'recall-type',
] as const;

/** Lifecycle states a master record can be in. */
export const RECORD_STATUSES = ['active', 'inactive'] as const;

/** Tabs with their display labels, in order. */
export const MASTER_TABS: MasterTab[] = [
  { id: 'data-import', label: 'Data Import' },
  { id: 'icd-10-codes', label: 'ICD-10 Codes' },
  { id: 'cpt-codes', label: 'Procedure' },
  { id: 'payer', label: 'Payer' },
  { id: 'instrument', label: 'Instrument' },
  { id: 'clinician-directory', label: 'Clinician Directory' },
  { id: 'pharmacy', label: 'Pharmacy' },
  { id: 'recall-type', label: 'Recall Type' },
];

/** Status dropdown on the five entity tabs; values are the API's `?status=`. */
export const ENTITY_STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: '1', label: 'Active' },
  { value: '0', label: 'Inactive' },
];

/** The tab shown when `/settings/master` is opened without one. */
export const DEFAULT_MASTER_TAB = 'icd-10-codes';

/**
 * CPT sections offered when creating a code.
 *
 * The values are the API's `CategoryEnum` — anything else is rejected by the
 * endpoint — paired with the labels the backend renders as `category_display`,
 * so the option a user picks reads the same as the column they see it in.
 */
export const CPT_CATEGORY_OPTIONS: { value: CategoryEnum; label: string }[] = [
  { value: CategoryEnum.ENDOSCOPY, label: 'Endoscopy' },
  { value: CategoryEnum.OFFICE_VISIT, label: 'Office Visit' },
  { value: CategoryEnum.DIAGNOSTIC, label: 'Diagnostic' },
  { value: CategoryEnum.PATHOLOGY, label: 'Pathology' },
  { value: CategoryEnum.ANESTHESIA, label: 'Anesthesia' },
  { value: CategoryEnum.INFUSION, label: 'Infusion' },
  { value: CategoryEnum.RADIOLOGY, label: 'Radiology' },
];

/**
 * Units a medication quantity is measured in, for the Procedure form's
 * medication block.
 *
 * Picked, never typed: free text gives `mL`, `ml` and `ML` as three spellings
 * of one column and nothing downstream can tell they are the same unit.
 */
export const UNIT_OF_MEASURE_OPTIONS = [
  { value: 'ML', label: 'ML — Millilitre' },
  { value: 'MG', label: 'MG — Milligram' },
  { value: 'GR', label: 'GR — Gram' },
  { value: 'UN', label: 'UN — Unit' },
  { value: 'F2', label: 'F2 — International Unit' },
  { value: 'EA', label: 'EA — Each' },
];

/**
 * Payer types offered when creating a payer.
 *
 * Taken from the values already in use on the Payer list. There is no endpoint
 * behind this tab yet, so this is the whole vocabulary — extend it here when a
 * category the practice bills is missing.
 */
export const PAYER_TYPE_OPTIONS = PAYER_TYPES.map((type) => ({ value: type, label: type }));

/** What a practice can enroll for with a payer. */
export const ENROLL_TYPES: { type: EnrollTypeEnum; label: string }[] = [
  { type: 'era', label: 'ERA' },
  { type: '1500', label: 'Claims' },
  { type: 'elig', label: 'Eligibility' },
];

/**
 * Credentials offered for a clinician's title.
 *
 * Not from the design — the select was closed in it — so this is the common set
 * for a referring-provider directory. Extend it here when a credential the
 * practice refers to is missing — and in `CLINICIAN_TITLES` in the backend's
 * settings/master/importers.py, which the CSV import checks against.
 */
export const CLINICIAN_TITLE_OPTIONS = [
  { value: 'MD', label: 'MD' },
  { value: 'DO', label: 'DO' },
  { value: 'NP', label: 'NP' },
  { value: 'PA', label: 'PA' },
  { value: 'PA-C', label: 'PA-C' },
  { value: 'APRN', label: 'APRN' },
  { value: 'CNP', label: 'CNP' },
  { value: 'RN', label: 'RN' },
  { value: 'DPM', label: 'DPM' },
  { value: 'DDS', label: 'DDS' },
];

/**
 * Pharmacy types. The first three are on the directory already; the rest are the
 * common remainder a practice sends prescriptions to.
 *
 * Optional on the form, so a pharmacy can be recorded before anyone has worked
 * out which bucket it belongs in.
 */
export const PHARMACY_TYPE_OPTIONS = [
  { value: 'Retail', label: 'Retail' },
  { value: 'Specialty', label: 'Specialty' },
  { value: 'Long Term Care', label: 'Long Term Care' },
  { value: 'Certified for EPCS Services', label: 'Certified for EPCS Services' },
];

/** Whether a pharmacy is open around the clock — the answer matters at 2am. */
export const OPEN_24_HOURS_OPTIONS = [
  { value: 'Yes', label: 'Yes' },
  { value: 'No', label: 'No' },
];

/**
 * Units a recall interval is counted in.
 *
 * Stored singular — the list pluralises on the count, so "1 year" and "3 years"
 * both come from one stored value. Weeks/Months/Years only, per the design.
 */
export const RECALL_UNIT_OPTIONS = [
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
];
