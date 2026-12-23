import { palette } from '../../../../theme/palette';
import { toSelectItems } from '../../../../lib/select-options';
import type { LocationIdentifiers } from '../../types';

/** Rows the location list opens on. Matches the design's paginator. */
export const LOCATION_ROWS_PER_PAGE = 10;

/** Which entity a location belongs to. Mirrors the practice profiles. */
export const BUSINESS_UNIT_OPTIONS = toSelectItems(['Clinic', 'ASC']);

export const LOCATION_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

/**
 * What a contact number at a location is for.
 *
 * Typed rather than free text: "which number do I ring to reschedule" is the
 * question this list exists to answer, and it cannot if every row is labelled
 * "Phone".
 */
export const CONTACT_NUMBER_TYPE_OPTIONS = toSelectItems([
  'Main',
  'Fax',
  'Scheduling',
  'Billing',
  'After Hours',
  'Direct',
]);

/** Professional or facility, per business unit. */
export const LOCATION_BILLING_TYPE_OPTIONS = toSelectItems(['Professional', 'Facility']);

/** Where a DFT charge message originates. */
export const DFT_SOURCE_OPTIONS = toSelectItems([
  'Scheduling',
  'Order Entry',
  'Charge Capture',
  'Pathology',
  'Pharmacy',
]);

/** The outside systems a location can be mapped into. */
export const INTERFACE_OPTIONS = toSelectItems([
  'Lab — Quest',
  'Lab — LabCorp',
  'Pathology — Regional',
  'ePrescribing — Surescripts',
  'Immunization Registry — NDIIS',
  'HIE — Dakota Health Information Network',
]);

export const LOCATION_NAME_MAX_LENGTH = 120;
export const LOCATION_DESCRIPTION_MAX_LENGTH = 400;

/** An NPI is exactly ten digits, wherever it appears. */
export const LOCATION_NPI_LENGTH = 10;

/** Tax is a percentage, so it cannot exceed a whole one. */
export const MAX_TAX_RATE = 100;

/**
 * The colours offered for a location.
 *
 * Row 2 of the shared picker grid plus a few darker steps — saturated enough to
 * tell apart at the small swatch the list shows, which the palest row is not.
 * Locations are colour-coded on the schedule, so this is the same job as an
 * appointment type's colour and draws on the same set.
 */
export const LOCATION_COLOR_OPTIONS: string[] = [
  ...palette.swatchGrid[1],
  ...palette.swatchGrid[3],
];

/**
 * A location's identifier block with every key present and blank.
 *
 * Spread over whatever the API returns, so a record saved before a key existed
 * still hands the form all eleven fields — `undefined` in a controlled input is
 * what makes React swap it to uncontrolled halfway through editing.
 */
export const EMPTY_LOCATION_IDENTIFIERS: LocationIdentifiers = {
  locationNpi: '',
  cliaNumber: '',
  stateId: '',
  immunizationRegistryId: '',
  immunizationLocationId: '',
  syndromicSurveillanceId: '',
  externalErxLocationId: '',
  location340bId: '',
  cahpsId: '',
  ccn: '',
  ccnName: '',
};
