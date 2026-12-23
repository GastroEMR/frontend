import type { PatientChipTone } from '../components/patient-add-components/patient-tone-chip';
import type { PatientFilters, PatientStatus, PortalAccess } from '../types';

/** The chart's own status — Active / Inactive / Archived. Portal access is a separate chip. */
export const PATIENT_STATUS_TONE: Record<PatientStatus, PatientChipTone> = {
  Active: 'positive',
  Inactive: 'negative',
  Archived: 'neutral',
};

/** Portal Access chip tone; `Inactive` is the chart banner's when the chart is not Active. */
export const PORTAL_ACCESS_TONE: Record<PortalAccess | 'Inactive', PatientChipTone> = {
  Active: 'positive',
  Invited: 'warning',
  'Not Invited': 'neutral',
  'No Email': 'negative',
  Inactive: 'negative',
};

/** The insurance filter's two boxes — the API only knows insured vs not. */
export const INSURANCE_OPTIONS: PatientFilters['insurance'] = ['Insured', 'Self-pay'];

/** The Coverage filter's boxes -> the API's `coverage_status` values (KAN-1726). */
export const COVERAGE_STATUS_PARAM: Record<PatientFilters['coverage'][number], string> = {
  Active: 'active',
  'Not verified': 'not_verified',
  'Not contracted': 'not_contracted',
  'Self-pay': 'self_pay',
};
export const COVERAGE_OPTIONS = Object.keys(COVERAGE_STATUS_PARAM) as PatientFilters['coverage'];

/** The chip beside the Insurance cell's payer, by the row's `coverage_status`. */
export const COVERAGE_CHIP: Record<string, { label: string; tone: PatientChipTone }> = {
  active: { label: 'Active', tone: 'positive' },
  not_verified: { label: 'Not verified', tone: 'warning' },
  not_contracted: { label: 'Not contracted', tone: 'negative' },
  self_pay: { label: 'Self-pay', tone: 'neutral' },
};

/** The portal filter's boxes -> the API's `portal_status` values. */
export const PORTAL_STATUS_PARAM: Record<PatientFilters['portal'][number], string> = {
  Active: 'active',
  Invited: 'invited',
  'Not Invited': 'not_invited',
  'No Email': 'no_email',
};

/** The API's `portal_status` -> its label; anything unknown reads "Not Invited". */
export const portalAccessFromApi = (value: string | null | undefined): PortalAccess =>
  (Object.keys(PORTAL_STATUS_PARAM) as PortalAccess[]).find((k) => PORTAL_STATUS_PARAM[k] === value) ?? 'Not Invited';
export const PORTAL_STATUS_OPTIONS = Object.keys(PORTAL_STATUS_PARAM) as PatientFilters['portal'];
