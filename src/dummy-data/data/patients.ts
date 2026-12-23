import { find, idOf, type Row } from '../fill';
import type { DummyArea } from '../server';
import { at, day, PATIENTS, PAYERS, pick, PROVIDERS } from './people';

const policy = (patient: Row, coverage_order: string, i: number): Row => {
  const payer = pick(PAYERS, i);
  return {
    uuid: idOf(`policy ${patient.uuid} ${coverage_order}`), payer_uuid: payer.uuid, payer_name: payer.name, payer_type: payer.payer_type, other_payer_id: '', other_payer_name: '',
    coverage_order, member_id: `DEMO${200100 + i * 13}`, group_number: `G-${410 + i}`, effective_start: day(-300), effective_end: null,
    relationship_to_insured: 'Self', relationship_other: '', subscriber_first_name: patient.first_name, subscriber_last_name: patient.last_name,
    subscriber_dob: patient.dob, subscriber_sex: patient.birth_sex, subscriber_same_address: true, subscriber_line1: '', subscriber_line2: '',
    subscriber_city: '', subscriber_state: '', subscriber_zip: '',
  };
};

export const insurancesOf = (patient: Row): Row[] => {
  const i = PATIENTS.indexOf(patient);
  if (!patient.has_insurance || i < 0) return [];
  return i % 5 === 2 ? [policy(patient, 'Primary', i), policy(patient, 'Secondary', i + 1)] : [policy(patient, 'Primary', i)];
};

const detail = (patient: Row): Row => {
  const i = PATIENTS.indexOf(patient);
  if (i < 0) return patient; // added in the app: exactly what was typed
  const doctor = pick(PROVIDERS, i);
  return {
    address: { line1: `${120 + i * 3} Maple Street`, line2: '', city: 'Springfield', state: 'IL', zip: '62701', country: 'United States' },
    patient_type: 'Outpatient', contact_preference: 'Mobile Phone', nationality: 'United States', marital_status: pick(['Married', 'Single', 'Widowed'], i), race: pick(['White', 'Black or African American', 'Asian'], i),
    ethnicity: 'Not Hispanic or Latino', preferred_language: 'English', privacy_policy_accepted: true, last_visit: patient.last_appointment,
    insurances: insurancesOf(patient),
    providers: [{ provider_uuid: doctor.uuid, name: doctor.name, email: doctor.email, phone: '(555) 555-0310', specialty: doctor.specialty, status: 'Active', role: 'Primary Care Provider' }],
    pharmacies: [{ pharmacy_uuid: idOf('pharmacy Corner Drug'), name: 'Corner Drug', pharmacy_type: 'Retail', phone: '(555) 555-0610', address: '240 Sample Street, Springfield, IL 62701', is_preferred: true }],
    support_persons: [{ first_name: pick(['Jordan', 'Avery', 'Drew'], i), last_name: patient.last_name, relationship: pick(['Spouse', 'Child', 'Sibling'], i), phone: `(555) 555-09${10 + i}`, email: '', is_emergency_contact: true, is_hipaa_approved: true }],
    balance_due: i % 3 === 0 ? `${45 + i * 10}.00` : '0.00', credit: '0.00', in_collections: i === 12,
    last_signed: { uuid: doctor.uuid, name: doctor.name, specialty: doctor.specialty, user: doctor.uuid, signed_at: at(-(i * 4 + 6), '10:40') },
    ...patient,
  };
};

const has = (row: Row, field: string, values: string[]) => String(row[field] ?? '').toLowerCase().includes(values.join(',').toLowerCase());

export const patients: DummyArea = {
  lists: {
    '/api/patients/': {
      rows: () => PATIENTS,
      match: (row, name, values) => {
        if (name === 'name' || name === 'mrn' || name === 'email') return has(row, name, values);
        if (name === 'payer') return values.some((v) => find(v)?.name === row.primary_payer_name || v === row.primary_payer_name);
        if (name === 'last_appointment_from') return String(row.last_appointment ?? '') >= values[0];
        if (name === 'last_appointment_to') return Boolean(row.last_appointment) && String(row.last_appointment).slice(0, 10) <= values[0];
        return undefined;
      },
      make: (body) => ({
        name: `${body.first_name} ${body.last_name}`, mrn: String(20000 + Math.floor(Math.random() * 9000)), status: body.status || 'Active', phone: body.mobile_phone, sex: body.birth_sex,
        has_insurance: body.has_insurance === 'Yes' || body.has_insurance === true, portal_status: body.email ? 'not_invited' : 'no_email', coverage_status: body.has_insurance === 'No' ? 'self_pay' : 'not_verified',
      }),
    },
  },
  handlers: {
    'GET /api/patients/:uuid/': ({ params }) => {
      const patient = find(params.uuid) ?? PATIENTS[0];
      return { ...detail(patient), has_insurance: patient.has_insurance ? 'Yes' : 'No' };
    },
  },
};
