/**
 * Option lists for the Add Patient form. Plain string lists rendered through
 * `toSelectItems`; they become master data when the patients API ships.
 */

export const PREFIX_OPTIONS = ['Mr.', 'Mrs.', 'Ms.', 'Mx.', 'Dr.', 'Rev.', 'Prof.'];
export const SUFFIX_OPTIONS = ['Jr.', 'Sr.', 'II', 'III', 'IV', 'MD', 'PhD'];
export const BIRTH_SEX_OPTIONS = ['Female', 'Male', 'Intersex', 'Unknown'];

export const COUNTRY_OPTIONS = ['United States'];

/*
 * The state list moved to `lib/us-states.ts` and is re-exported here.
 *
 * The patient portal's Edit Profile needs the same list, and the portal is a
 * separate product that may not import from `features/patients/` — so the list
 * itself lives in `lib/`. Re-exported rather than relocated at every call site:
 * five files in this feature already import it from here, and moving them buys
 * nothing.
 */
export {
  US_STATE_NAME_BY_CODE,
  US_STATE_OPTIONS,
  stateName,
} from '../../../lib/us-states';

export const CONTACT_PREFERENCE_OPTIONS = [
  'Mobile phone',
  'Home phone',
  'Work phone',
  'E-mail',
  'Patient portal',
  'Post',
  'Text message',
];
// Empty until lab integrations are configured; the dropdown renders with no choices.
export const PREFERRED_LAB_OPTIONS: string[] = [];

export const PATIENT_TYPE_OPTIONS = ['Outpatient', 'Inpatient', 'Ambulatory surgery', 'Reference lab only'];
export const NATIONALITY_OPTIONS = [
  'United States',
  'Canada',
  'Mexico',
  'Somalia',
  'Nepal',
  'Bhutan',
  'Iraq',
  'Vietnam',
  'Other',
];
export const MARITAL_STATUS_OPTIONS = [
  'Single',
  'Married',
  'Domestic partner',
  'Legally separated',
  'Divorced',
  'Widowed',
  'Unknown',
];
/** The form never registers a deceased patient; the directory still lists them. */
export const PATIENT_STATUS_OPTIONS = ['Active', 'Inactive'];

export const RACE_OPTIONS = [
  'American Indian or Alaska Native',
  'Asian',
  'Black or African American',
  'Native Hawaiian or Other Pacific Islander',
  'White',
  'Other race',
  'Declined to specify',
];
/** Race Details options depend on the chosen Race; races absent here have none. */
export const RACE_DETAILS: Record<string, string[]> = {
  Asian: ['Asian Indian', 'Chinese', 'Filipino', 'Japanese', 'Korean', 'Vietnamese', 'Other Asian'],
  'Native Hawaiian or Other Pacific Islander': ['Native Hawaiian', 'Guamanian or Chamorro', 'Samoan', 'Other Pacific Islander'],
  'Black or African American': ['African American', 'African', 'Haitian', 'Other'],
  White: ['European', 'Middle Eastern or North African', 'Other'],
};
export const ETHNICITY_OPTIONS = [
  'Hispanic or Latino',
  'Not Hispanic or Latino',
  'Declined to specify',
];
/** Same shape as RACE_DETAILS: only "Hispanic or Latino" has details. */
export const ETHNICITY_DETAILS: Record<string, string[]> = {
  'Hispanic or Latino': ['Mexican', 'Puerto Rican', 'Cuban', 'Central American', 'South American', 'Other'],
};
export const TRIBAL_AFFILIATION_OPTIONS = [
  'Standing Rock Sioux Tribe',
  'Spirit Lake Tribe',
  'Turtle Mountain Band of Chippewa Indians',
  'Three Affiliated Tribes (MHA Nation)',
  'Sisseton Wahpeton Oyate',
  'Other federally recognised tribe',
  'Not applicable',
];
export { LANGUAGE_OPTIONS, languageLabel, languageName } from '../../../lib/demographics';

export const SEXUAL_ORIENTATION_OPTIONS = [
  'Straight or heterosexual',
  'Lesbian, gay or homosexual',
  'Bisexual',
  'Something else, please describe',
  "Don't know",
  'Chooses not to disclose',
];
export { GENDER_IDENTITY_OPTIONS } from '../../../lib/demographics';
export const PRONOUN_OPTIONS = [
  'he/him/his/his/himself',
  'she/her/her/hers/herself',
  'they/them/their/theirs/themselves',
  'Something else, please specify',
  'Chooses not to disclose',
];
export const SEX_FOR_CLINICAL_USE_OPTIONS = [
  'Apply female-typical setting or reference range',
  'Apply male-typical setting or reference range',
  'Specified',
  'Unknown',
];

/** Yes means the data IS protected — no sharing, no HIE, no registries. */
export const PROTECT_DATA_OPTIONS = ['Yes', 'No'];
export const MEDICATION_HISTORY_IMPORT_OPTIONS = ['Patient consents', 'Patient declines'];
export const CAHPS_OPTIONS = ['No', 'Yes'];

export const COVERAGE_ORDER_OPTIONS = ['Primary', 'Secondary', 'Tertiary'];
export const RELATIONSHIP_TO_INSURED_OPTIONS = ['Self', 'Spouse', 'Child', 'Other'];
export const SUBSCRIBER_SEX_OPTIONS = ['Female', 'Male', 'Other'];

/** "Self" is deliberately absent: an adult is their own guarantor and is never asked. */
export const GUARANTOR_RELATIONSHIP_OPTIONS = ['Spouse', 'Parent', 'Legal guardian', 'Other'];
export const GUARANTOR_GENDER_OPTIONS = ['Female', 'Male', 'Other', 'Unknown'];

export { SUPPORT_RELATIONSHIP_OPTIONS } from '../../../lib/demographics';

export const PHARMACY_TYPE_OPTIONS = ['Retail', 'Mail order', 'Specialty', 'Long term care'];
