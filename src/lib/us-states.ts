/**
 * US states, once.
 *
 * IN `lib/` RATHER THAN A FEATURE because two products in this bundle need it:
 * the EHR's Add Patient form and the patient portal's Edit Profile. The portal
 * is a separate product that shares the build, `components/common/` and this
 * folder with the EHR — and nothing else — so a list it needs cannot live in
 * `features/patients/`.
 *
 * It matters that both use the SAME list. A patient typing their state by hand
 * writes "ND", "N.D." or "north dakota" into a column the desk's form fills
 * from a dropdown, and the two halves of one address then disagree.
 *
 * `features/settings` still carries its own copy, shaped for a different select
 * component. That predates this file and is left alone — the `ui-styling` rule
 * is to fix what is in the file you are already changing, not to mass-migrate.
 */

/** Full names — what the State dropdowns show and what the record stores. */
export const US_STATE_NAME_BY_CODE: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho',
  IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
  NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
  ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia',
  WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia',
};

export const US_STATE_OPTIONS = Object.values(US_STATE_NAME_BY_CODE).sort();

/** "ND" (older records) → "North Dakota"; a full name passes through. */
export const stateName = (stored: string | null | undefined) =>
  stored ? (US_STATE_NAME_BY_CODE[stored.toUpperCase()] ?? stored) : '';
