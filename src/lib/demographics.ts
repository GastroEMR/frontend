/**
 * Language and gender-identity option lists, shared by the EHR's registration
 * form and the patient portal's Edit Profile — both products write the same
 * `Patient` columns, so the same closed lists keep them from disagreeing.
 */
export const LANGUAGE_OPTIONS = [
  'English (en)',
  'Spanish (es)',
  'Somali (so)',
  'Nepali (ne)',
  'Arabic (ar)',
  'Vietnamese (vi)',
  'German (de)',
  'Norwegian (no)',
  'American Sign Language (ase)',
];

/** 'en' → 'English (en)'; a language stored as typed ('Other') stays as typed. */
export const languageLabel = (code: string) =>
  LANGUAGE_OPTIONS.find((option) => option.endsWith(`(${code})`)) ?? code;

/** 'en' → 'English' — the chart reads the name, not the code. */
export const languageName = (code: string) => languageLabel(code).replace(/\s*\([^)]*\)$/, '');

export const GENDER_IDENTITY_OPTIONS = [
  'Male',
  'Female',
  'Transgender male / Trans man / Female-to-male',
  'Transgender female / Trans woman / Male-to-female',
  'Genderqueer, neither exclusively male nor female',
  'Additional gender category (or other), please specify',
  'Chooses not to disclose',
];

/** How an emergency contact / support person relates to the patient. */
export const SUPPORT_RELATIONSHIP_OPTIONS = [
  'Spouse',
  'Partner',
  'Parent',
  'Child',
  'Sibling',
  'Grandparent',
  'Legal guardian',
  'Friend',
  'Neighbour',
  'Carer',
  'Other',
];
