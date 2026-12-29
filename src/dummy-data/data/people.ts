/** The made-up people and places every other file points at. Nobody here is real. */
import dayjs from '../../lib/dayjs';
import { find, idOf, remember, type Row } from '../fill';

/** A day `n` days from today, so the demo never goes stale. */
export const day = (n: number) => dayjs().add(n, 'day').format('YYYY-MM-DD');
/** An instant `n` days from today at a clinic wall-clock time. */
export const at = (n: number, time = '09:00') => dayjs(`${day(n)}T${time}`).toISOString();
export const plus = (iso: unknown, minutes: number) => dayjs(String(iso)).add(minutes, 'minute').toISOString();
/** Items by turns: `pick(['a', 'b'], 3)` is 'b'. */
export const pick = <T>(items: readonly T[], i: number): T => items[i % items.length];
export const times = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

export const LOCATIONS = remember([
  { name: 'GastroEMR Main Clinic', business_unit: 'Clinic', color: '#3461AD', place_of_service: 'Office (11)' },
  { name: 'GastroEMR Endoscopy Center', business_unit: 'ASC', color: '#7A5AF8', place_of_service: 'Ambulatory Surgical Center (24)' },
  { name: 'GastroEMR West Clinic', business_unit: 'Clinic', color: '#0E9384', place_of_service: 'Office (11)' },
].map((l, i): Row => ({
  uuid: idOf(l.name), ...l, facility_name: l.name, status: 'active', description: 'Digestive health care', tax_rate: '0.00',
  contact_first_name: 'Robin', contact_last_name: 'Ellis', created_at: at(-400), updated_at: at(-20 - i),
  address: { address_type: 'Physical', address_line1: `${100 + i * 50} Example Parkway`, city: 'Springfield', state: 'IL', zip: '62701', country: 'US' },
})));

const provider = (first: string, last: string, suffix: string, specialty: string, provider_type = 'Provider'): Row => ({
  uuid: idOf(`${first} ${last}`), user: idOf(`${first} ${last}`), name: `${first} ${last}, ${suffix}`,
  first_name: first, last_name: last, full_name: `${first} ${last}`, suffix, title: suffix, specialty, provider_type,
  email: `${first}.${last}@example.com`.toLowerCase(), status: 'active', npi: '0000000000', credentialing_status: 'credentialed',
  languages: ['English'], locations: LOCATIONS.map((l) => l.uuid), appointment_type_ids: [], payer_enrolments: [],
  board_certifications: [{ board: 'American Board of Internal Medicine', specialty }], gender: '',
});

export const PROVIDERS = remember([
  provider('Olivia', 'Bennett', 'MD', 'Gastroenterology'),
  provider('Marcus', 'Reed', 'MD', 'Gastroenterology'),
  provider('Priya', 'Nair', 'MD', 'Hepatology'),
  provider('Samuel', 'Ortiz', 'NP', 'Gastroenterology', 'Physician Assistant'),
]);

const staff = (first: string, last: string, role: string): Row => ({
  uuid: idOf(`${first} ${last}`), first_name: first, last_name: last, full_name: `${first} ${last}`, name: `${first} ${last}`,
  role, email: `${first}.${last}@example.com`.toLowerCase(), avatar_url: '',
});
export const STAFF = remember([
  staff('Alex', 'Morgan', 'Practice Admin'), staff('Jamie', 'Brooks', 'Nurse (RN/LPN)'), staff('Taylor', 'Quinn', 'Front Desk / Scheduler'),
  staff('Casey', 'Lane', 'Billing Admin'), staff('Riley', 'Stone', 'Technician'), staff('Morgan', 'Hayes', 'Medical Assistant'),
]);
/** The signed-in demo account. */
export const ME = STAFF[0];

export const PAYERS = remember([
  ['Blue Horizon Health', 'Commercial'], ['Summit Mutual', 'Commercial'], ['Medicare', 'Medicare'],
  ['Prairie State Medicaid', 'Medicaid'], ['Northstar Insurance', 'Commercial'],
].map(([name, payer_type], i): Row => ({
  uuid: idOf(name), name, payer_type, payer_id: `DEMO${i + 1}`, claim_form: 'CMS-1500', status: 1, status_display: 'Active', is_active: true,
  is_favorite: i < 2, created_at: at(-300), updated_at: at(-30 - i), address: { address_line1: `PO Box ${1000 + i}`, city: 'Springfield', state: 'IL', zip: '62701' },
})));

const NAMES: [first: string, last: string, sex: string, dob: string][] = [
  ['Eleanor', 'Whitfield', 'Female', '1958-03-14'], ['Daniel', 'Okafor', 'Male', '1971-08-02'], ['Grace', 'Lindqvist', 'Female', '1965-11-23'],
  ['Henry', 'Castellano', 'Male', '1949-06-09'], ['Maya', 'Deshmukh', 'Female', '1988-01-30'], ['Walter', 'Novak', 'Male', '1953-12-17'],
  ['Sofia', 'Marchetti', 'Female', '1979-05-05'], ['Isaac', 'Thornton', 'Male', '1967-09-28'], ['Lucille', 'Abernathy', 'Female', '1944-02-11'],
  ['Omar', 'Haddad', 'Male', '1982-07-19'], ['Beatrice', 'Kowalski', 'Female', '1960-10-07'], ['Victor', 'Santana', 'Male', '1975-04-22'],
  ['Hannah', 'Fitzgerald', 'Female', '1992-08-15'], ['George', 'Pemberton', 'Male', '1956-01-03'], ['Aisha', 'Rahman', 'Female', '1969-06-26'],
  ['Leonard', 'Fischer', 'Male', '1951-11-12'], ['Clara', 'Johansson', 'Female', '1984-03-09'], ['Theodore', 'Banks', 'Male', '1963-09-01'],
  ['Nadia', 'Petrov', 'Female', '1977-12-20'], ['Samuel', 'Whitaker', 'Male', '1959-05-31'], ['Rosa', 'Delgado', 'Female', '1973-02-18'],
  ['Philip', 'Mercer', 'Male', '1966-07-08'], ['Yuki', 'Tanaka', 'Female', '1990-10-25'], ['Edward', 'Callahan', 'Male', '1947-04-13'],
];

export const PATIENTS = remember(NAMES.map(([first_name, last_name, birth_sex, dob], i): Row => {
  const selfPay = i % 8 === 6;
  const payer = pick(PAYERS, i);
  const name = `${first_name} ${last_name}`;
  // Lucille Abernathy: the recall outreach agent has to ask staff to call (`features/tasks/data/recall-outreach-data.ts`).
  const noEmail = i === 8;
  return {
    uuid: idOf(`patient ${name}`), user_uuid: idOf(`patient user ${name}`), name, patient_name: name, full_name: name,
    mrn: `${10241 + i * 7}`, first_name, last_name, birth_sex, sex: birth_sex, dob, date_of_birth: dob,
    email: noEmail ? '' : `${first_name}.${last_name}@example.com`.toLowerCase(), mobile_phone: `(555) 555-01${String(i + 10)}`, phone: `(555) 555-01${String(i + 10)}`,
    status: i === 21 ? 'Inactive' : 'Active', has_insurance: !selfPay,
    primary_payer_name: selfPay ? '' : payer.name, coverage_status: selfPay ? 'self_pay' : pick(['active', 'active', 'not_verified'], i),
    last_appointment: i % 6 === 5 ? null : at(-(i * 4 + 6), '10:00'), portal_status: noEmail ? 'no_email' : pick(['active', 'invited', 'active', 'not_invited'], i),
    portal_active: !noEmail && (i % 4 === 0 || i % 4 === 2), portal_invite_pending: i % 4 === 1, avatar_url: '', created_at: at(-(i * 9 + 30)),
  };
}));
/**
 * Nina Sorensen, whose referral waits on the fax screen. Kept out of `PATIENTS`: her chart exists only once that fax is
 * filed. The agents' samples show her on their screens as the days after it (`later` on each sample).
 */
export const NINA = remember([{
  uuid: idOf('patient Nina Sorensen'), name: 'Nina Sorensen', patient_name: 'Nina Sorensen', full_name: 'Nina Sorensen', mrn: '10409', first_name: 'Nina', last_name: 'Sorensen',
  birth_sex: 'Female', sex: 'Female', dob: '1976-02-08', date_of_birth: '1976-02-08', email: 'nina.sorensen@example.com', mobile_phone: '(555) 555-0843', phone: '(555) 555-0843',
  status: 'Active', has_insurance: true, primary_payer_name: 'Blue Shield', coverage_status: 'active', last_appointment: null, portal_status: 'invited', portal_active: false,
  portal_invite_pending: true, avatar_url: '', created_at: at(0, '09:20'),
} as Row])[0];
/** The sample patient with this chart number, Nina included. */
export const patientOf = (mrn: unknown): Row => [...PATIENTS, NINA].find((row) => row.mrn === mrn) ?? PATIENTS[0];

/** Whoever signs in with "patient" in the email. */
export const PORTAL_PATIENT = PATIENTS[0];

export const refOf = ({ uuid, name, mrn, dob, phone, sex, first_name, last_name }: Row): Row => ({ uuid, name, mrn, dob, phone, sex, first_name, last_name });
export const patientRef = (i: number): Row => refOf(pick(PATIENTS, i));
export const providerRef = (i: number): Row => {
  const { uuid, name, full_name, specialty, user } = pick(PROVIDERS, i);
  return { uuid, name, full_name, specialty, user };
};
export const locationRef = (i: number): Row => {
  const { uuid, name, business_unit } = pick(LOCATIONS, i);
  return { uuid, name, business_unit };
};
/** Who a record names as its author. */
export const author = (i: number) => String(pick([...STAFF, ...PROVIDERS], i).full_name);
export const nameOf = (uuid: unknown) => String(find(uuid)?.name ?? '');

/** Common GI diagnoses and procedures, as the code masters list them. */
export const ICD: [code: string, description: string][] = [
  ['K21.9', 'Gastro-esophageal reflux disease without esophagitis'], ['Z12.11', 'Encounter for screening for malignant neoplasm of colon'],
  ['K58.0', 'Irritable bowel syndrome with diarrhea'], ['K50.90', 'Crohn’s disease, unspecified, without complications'],
  ['K51.90', 'Ulcerative colitis, unspecified, without complications'], ['Z86.010', 'Personal history of colonic polyps'],
  ['K62.5', 'Hemorrhage of anus and rectum'], ['R10.13', 'Epigastric pain'], ['K76.0', 'Fatty (change of) liver, not elsewhere classified'],
  ['K57.30', 'Diverticulosis of large intestine without perforation or abscess without bleeding'],
];
export const CPT: [code: string, description: string, category: string, fee: string][] = [
  ['45378', 'Colonoscopy, diagnostic', 'ENDOSCOPY', '850.00'], ['45380', 'Colonoscopy with biopsy', 'ENDOSCOPY', '980.00'],
  ['45385', 'Colonoscopy with snare removal of polyp', 'ENDOSCOPY', '1120.00'], ['43235', 'EGD, diagnostic', 'ENDOSCOPY', '620.00'],
  ['43239', 'EGD with biopsy', 'ENDOSCOPY', '740.00'], ['45330', 'Flexible sigmoidoscopy, diagnostic', 'ENDOSCOPY', '410.00'],
  ['99213', 'Office visit, established patient, low complexity', 'OFFICE_VISIT', '135.00'], ['99214', 'Office visit, established patient, moderate complexity', 'OFFICE_VISIT', '190.00'],
  ['91200', 'Liver elastography', 'DIAGNOSTIC', '260.00'], ['96413', 'Infusion, up to 1 hour', 'INFUSION', '420.00'],
];
const code = (code_type: string, [value, description]: readonly string[], i: number, extra: Row = {}): Row => ({
  uuid: idOf(`${code_type} ${value}`), code_type, code: value, description, status: 1, status_display: 'Active', is_active: true,
  is_favorite: i < 4, created_at: at(-300), updated_at: at(-10 - i), ...extra,
});
export const CODES = remember([
  ...CPT.map((row, i) => code('CPT', row, i, {
    category: row[2], category_display: row[2] === 'OFFICE_VISIT' ? 'Office visit' : row[2][0] + row[2].slice(1).toLowerCase(),
    professional_fee: row[3], facility_fee: row[2] === 'ENDOSCOPY' ? '1450.00' : null, fee_effective_date: day(-200), work_rvu: '3.26',
  })),
  ...ICD.map((row, i) => code('ICD', row, i)),
]);
export const icdRef = (i: number): Row => {
  const [value, description] = pick(ICD, i);
  return { uuid: idOf(`ICD ${value}`), code: value, description };
};
