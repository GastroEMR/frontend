import { toSelectItems } from '../../../../lib/select-options';
import type { ChipTone } from '../../components/settings-tone-chip';
import type {
  CredentialingStatus,
  PracticeUserStatus,
  PracticeUserType,
} from '../../types';

/** Rows the user list opens on. Matches the design's paginator. */
export const USER_ROWS_PER_PAGE = 10;

/** Label and tone per account status. */
export const USER_STATUS_META: Record<PracticeUserStatus, { label: string; tone: ChipTone }> = {
  active: { label: 'Active', tone: 'positive' },
  // Amber, not green or red: an invitation nobody has accepted is neither
  // working nor broken, and colouring it either way is a lie the user acts on.
  pending: { label: 'Pending Invitation', tone: 'warning' },
  inactive: { label: 'Inactive', tone: 'negative' },
  // Locked clears itself once the lockout expires; suspended does not. Both are
  // red, because both mean "cannot sign in right now".
  locked: { label: 'Locked', tone: 'negative' },
  suspended: { label: 'Suspended', tone: 'negative' },
};

/** Label and tone per account type. */
export const USER_TYPE_META: Record<PracticeUserType, { label: string; tone: ChipTone }> = {
  provider: { label: 'Provider', tone: 'brand' },
  user: { label: 'User', tone: 'neutral' },
};

/**
 * Role labels, grouped by what the role *does*.
 *
 * The tone carries the grouping, so a list of a hundred and fifty rows can be
 * scanned for "who are the clinicians here" without reading every label:
 * clinical roles are brand-tinted, front-of-house is neutral, money is amber,
 * and the people who can change settings are informative.
 */
/**
 * Ordered by seniority within each discipline, not alphabetically.
 *
 * A role list is read to find the one you mean, and "Physician, Hepatologist,
 * Advanced Endoscopist" groups the way a practice thinks about its staff —
 * physicians, then trainees, then anaesthesia, then nursing, then technicians,
 * then allied health. Alphabetical would put Anesthesia Technician above
 * Physician, which is not how anyone looks for it.
 */
export const CLINICAL_ROLES = [
  'Physician',
  'Hepatologist',
  'Advanced Endoscopist',
  'Fellow',
  'Resident',
  'Nurse Practitioner',
  'Physician Assistant',
  'Anesthesiologist',
  'CRNA',
  'Anesthesia Technician',
  'RN',
  'LPN',
  'Procedure Nurse',
  'Recovery Nurse',
  'Triage Nurse',
  'Infusion Nurse',
  'Endoscopy Technician',
  'Medical Assistant',
  'Clinical Pharmacist',
  'Dietitian',
  'Behavioral Health Provider',
  'Genetic Counselor',
];

export const ADMIN_ROLES = ['Practice Administrator', 'Operations Manager', 'Clinic Supervisor'];

export const BILLING_ROLES = ['Billing Staff', 'Coder', 'Revenue Cycle Analyst'];

export const FRONT_OFFICE_ROLES = [
  'Front Desk',
  'Receptionist',
  'Scheduler',
  'Call Center',
  'Patient Access Specialist',
  'Medical Records Clerk',
];

export const USER_ROLES = [
  ...CLINICAL_ROLES,
  ...ADMIN_ROLES,
  ...BILLING_ROLES,
  ...FRONT_OFFICE_ROLES,
];

/** The tone a role's chip carries. Unknown roles fall back to neutral. */
export function roleTone(role: string): ChipTone {
  if (CLINICAL_ROLES.includes(role)) return 'brand';
  if (ADMIN_ROLES.includes(role)) return 'informative';
  if (BILLING_ROLES.includes(role)) return 'warning';
  return 'neutral';
}

/* ------------------------------ Provider form ---------------------------- */

/** Honorifics offered before a provider's name. */
export const NAME_PREFIX_OPTIONS = toSelectItems(['Dr.', 'Mr.', 'Mrs.', 'Ms.', 'Mx.']);

/**
 * Credentials shown after the name.
 *
 * Kept apart from the prefix because both can apply — "Dr. Sadeea Abbasi, MD"
 * is one person with two of these, not a choice between them.
 */
export const NAME_SUFFIX_OPTIONS = toSelectItems([
  'MD', 'DO', 'NP', 'PA-C', 'RN', 'LCSW', 'RD', 'PhD',
]);

/**
 * The credential a provider practises under, as the live product offers it.
 *
 * These are licences rather than job posts — the list overlaps
 * `NAME_SUFFIX_OPTIONS` on MD, DO, NP, RN and PhD, which is expected: the same
 * credential reads as a title in one column and as letters after the name in
 * the other.
 */
export const PROVIDER_TITLE_OPTIONS = toSelectItems([
  'APRN',
  'APRN, CNM',
  'APRN, CNP',
  'CFNP',
  'CPA',
  'CRNA',
  'DC',
  'DDS',
  'DMD',
  'DNP-FNP',
  'DO',
  'FNP-C',
  'MA',
  'MBA',
  'MD',
  'MS',
  'MSN',
  'ND',
  'NP',
  'OD',
  'PA',
  'PhD',
  'RN',
  'RPA',
]);

export const GENDER_OPTIONS = toSelectItems([
  'Female',
  'Male',
  'Non-binary',
  'Prefer not to say',
]);

/** The kinds of address a provider record holds. */
export const ADDRESS_LABEL_OPTIONS = toSelectItems(['Home', 'Work', 'Billing', 'Mailing']);

export const PHONE_LABEL_OPTIONS = toSelectItems([
  'Mobile', 'Office', 'Home', 'Pager', 'Fax',
]);

export const EMAIL_LABEL_OPTIONS = toSelectItems(['Work', 'Personal', 'Billing']);

/**
 * The identifier types a provider can be registered under.
 *
 * NPI and DEA are listed even though the form has dedicated fields for both:
 * some providers hold a second one for a different entity, and a list is the
 * only place that fits.
 */
export const IDENTIFICATION_TYPE_OPTIONS = toSelectItems([
  'NPI',
  'Lic#.',
  'DEA',
  'MCD',
  'MCR',
  'UPIN',
  'CTP',
  'Immunization Registry ID',
  'Syndromic Surveillance ID',
  'Staff ID',
  'NADEAN',
  'Other',
]);

export const PROVIDER_NOTES_MAX_LENGTH = 500;

/* --------------------------- Credentialing & scope ----------------------- */

/** Where a provider stands with credentialing, and how that reads as a chip. */
export const CREDENTIALING_STATUS_META: Record<
  CredentialingStatus,
  { label: string; tone: ChipTone }
> = {
  'not-started': { label: 'Not started', tone: 'neutral' },
  'in-progress': { label: 'In progress', tone: 'warning' },
  credentialed: { label: 'Credentialed', tone: 'positive' },
  // Both block billing, which is why both are red — but expired is recoverable
  // by renewing and denied is not.
  expired: { label: 'Expired', tone: 'negative' },
  denied: { label: 'Denied', tone: 'negative' },
};

/**
 * Languages a provider can consult in.
 *
 * Recorded because it decides who a patient can be booked with — an
 * interpreter-free appointment is a different appointment.
 */
export const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'German',
  'Norwegian',
  'Somali',
  'Arabic',
  'Mandarin',
  'Hindi',
  'Nepali',
  'Vietnamese',
  'Russian',
  'French',
  'American Sign Language',
].map((label) => ({ key: label, value: label }));
