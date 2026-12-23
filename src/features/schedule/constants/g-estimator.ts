import { PlaceOfServiceEnum } from '../../../sdk/schemas';

/** The "Show available insurance eligibility for" checkboxes, in the payer form's two columns. */
export const ELIGIBILITY_SERVICES = [
  { key: 'health_benefit_plan_coverage', label: 'Health Benefit Plan Coverage (30)' },
  { key: 'chiropractic', label: 'Chiropractic (33)' },
  { key: 'diagnostic_medical', label: 'Diagnostic Medical (73)' },
  { key: 'emergency_services', label: 'Emergency Services (86)' },
  { key: 'hospital', label: 'Hospital (47)' },
  { key: 'hospital_emergency_accident', label: 'Hospital - Emergency Accident (51)' },
  { key: 'hospital_emergency_medical', label: 'Hospital - Emergency Medical (52)' },
  { key: 'hospital_inpatient', label: 'Hospital - Inpatient (48)' },
  { key: 'hospital_outpatient', label: 'Hospital - Outpatient (50)' },
  { key: 'physician_visit_office_well', label: 'Physician Visit - Office: Well (BZ)' },
  { key: 'professional_physician_visit_office', label: 'Professional (Physician) Visit - Office (98)' },
  { key: 'urgent_care', label: 'Urgent Care (UC)' },
] as const;

export type EligibilityServiceKey = (typeof ELIGIBILITY_SERVICES)[number]['key'];

export const NETWORK_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'in', label: 'In Network' },
  { value: 'out', label: 'Out of Network' },
] as const;

/** Blank is "Any". */
export const PLACE_OF_SERVICE_OPTIONS = [
  { value: '', label: 'Any' },
  ...Object.values(PlaceOfServiceEnum).map((value) => ({ value, label: value })),
];

export const PROVIDER_ROLE_OPTIONS = [
  { value: 'main', label: 'Main' },
  { value: 'other1', label: 'Other 1' },
  { value: 'other2', label: 'Other 2' },
  { value: 'other3', label: 'Other 3' },
];

/**
 * Copay / coinsurance / deductible / out-of-pocket from eligibility (step 2's
 * "Fetch from eligibility" fills them through Claim.MD), and the patient due
 * worked out from them: the step 2 tables, the "Current Estimate Due" lines
 * and the sheet's lines. Turning this off hides them; the API is unchanged.
 */
export const SHOW_ELIGIBILITY_AMOUNTS = true;

/**
 * The payer's allowed amount per procedure (typed, or filled from the payer's
 * fee schedule by "Fetch from eligibility"), and what is worked out from it
 * (total allowed, insurance payment).
 */
export const SHOW_ALLOWED_AMOUNTS = true;

/** How the policy holder relates to the patient, as the estimate's PATIENT box reads it. */
export const RELATIONSHIP: Record<string, string> = {
  SELF: 'Insured is the Patient',
  SPOUSE: 'Insured is a Spouse',
  CHILD: 'Insured is a Dependent / Child',
  OTHER: 'Insured is Other',
};

/** A line's coverage option: the patient bears that share on the line (Apply) or not (Waive). */
export const COVERAGE_OPTIONS = [
  { value: 'apply', label: 'Apply' },
  { value: 'waive', label: 'Waive' },
];

/** % of Allowed: the payer's multiple-procedure reduction for a line (the first at 100 %, later ones less). */
export const PERCENT_OF_ALLOWED_OPTIONS = ['100', '75', '50', '25', '0'].map((value) => ({ value, label: `${value}%` }));

/**
 * Step 2's Match Type: whether the line's allowed came from the main provider's own contract with the payer.
 * Anything but `found` leaves the allowed blank — no other provider's or payer's rate, never the billed charge.
 */
export const RATE_STATUS_LABEL: Record<string, string> = {
  found: 'Provider NPI Match',
  not_found: 'Rate Not Found',
  expired: 'Fee Schedule Expired',
  out_of_network: 'Out of Network',
};

/** Why an estimate is not complete — shown above the figures so nobody reads them as a quote. */
export const ESTIMATE_ISSUE_TEXT: Record<string, string> = {
  rate_missing: 'One or more procedures have no allowed amount (no matching fee schedule). Their insurance share is unknown.',
  benefits_missing: 'No eligibility benefits on file — fetch them, or enter the deductible, coinsurance and copay.',
  coverage_not_active: 'The last eligibility check did not return active coverage.',
};
