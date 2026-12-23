import { toSelectItems } from '../../../../lib/select-options';
import type { PracticeTab } from '../../types';

/**
 * Tab ids, and the source of truth for `PracticeTabId`.
 *
 * These are URL segments (`/settings/practice/<id>`), so they match the paths
 * the settings landing card's rows already link to — renaming one here breaks
 * those links, which is exactly the coupling you want to be visible.
 */
export const PRACTICE_TAB_IDS = [
  'profile',
  'locations',
  'users',
  'roles',
  'print-configuration',
] as const;

export const PRACTICE_TABS: PracticeTab[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'locations', label: 'Locations' },
  { id: 'users', label: 'Users' },
  { id: 'roles', label: 'Roles & Permissions' },
  { id: 'print-configuration', label: 'Print Configuration' },
];

/** Where a bare `/settings/practice` lands. */
export const PRACTICE_TAB_ID_DEFAULT = 'profile' as const;

export const SPECIALTY_OPTIONS = toSelectItems([
  'Gastroenterology',
  'Ambulatory Surgical Center',
  'Hepatology',
  'Internal Medicine',
  'Family Medicine',
  'Anesthesiology',
  'Pathology',
]);

/**
 * CMS place-of-service codes, as `Label (code)`.
 *
 * The code is the part that goes on the claim, so it is kept in the label rather
 * than hidden — a biller checking a profile is looking for "11", not "Office".
 */
export const PLACE_OF_SERVICE_OPTIONS = toSelectItems([
  'Office (11)',
  'Ambulatory Surgical Center (24)',
  'Outpatient Hospital (22)',
  'Inpatient Hospital (21)',
  'Telehealth — Patient Home (10)',
  'Independent Laboratory (81)',
]);

/**
 * Secondary identifier qualifiers, as `code — meaning`.
 *
 * The two-character code is what a payer reads; the words after it are for the
 * person choosing.
 */
export const ID_QUALIFIER_OPTIONS = toSelectItems([
  '0B — State Licence Number',
  '1G — Provider UPIN',
  'G2 — Provider Commercial Number',
  'LU — Location Number',
  'ZZ — Taxonomy Code',
]);

/** The zones a US practice realistically runs in. */
export const TIME_ZONE_OPTIONS = toSelectItems([
  'America/New_York (EST)',
  'America/Chicago (CST)',
  'America/Denver (MST)',
  'America/Phoenix (MST, no DST)',
  'America/Los_Angeles (PST)',
  'America/Anchorage (AKST)',
  'Pacific/Honolulu (HST)',
]);

/** All fifty states plus DC, for the address selects. */
export const US_STATE_OPTIONS = toSelectItems([
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
  'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts',
  'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
  'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
  'Wisconsin', 'Wyoming',
]);

export const PRACTICE_NAME_MAX_LENGTH = 120;
export const PRACTICE_INFO_MAX_LENGTH = 600;

/** Claim.MD's `bill_taxid_type`: the Tax ID is an EIN or an SSN. */
export const TAX_ID_TYPE_OPTIONS = [
  { value: 'E', label: 'EIN' },
  { value: 'S', label: 'SSN' },
];
