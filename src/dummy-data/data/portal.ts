import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea, type DummyRequest } from '../server';
import { ledgerOf } from './billing';
import { messagesOf, notices } from './chat';
import { APPOINTMENT_TYPES, NOTE_ANSWERS, statusOf, visitRef } from './schedule';
import catalog from '../catalog.json';
import { at, day, icdRef, locationRef, PAYERS, pick, plus, PORTAL_PATIENT, PROVIDERS, providerRef } from './people';
import { PRINT_CONFIG } from './practice';
import { TEMPLATES } from './settings';

const P = '/api/patient-portal';
const MESSAGES = `${P}/messages/`;
const now = () => new Date().toISOString();
const uuid = String(PORTAL_PATIENT.uuid);

const visits = () => [5, 21, -14, -48, -96, -180].map((offset, i): Row => {
  const type = pick(APPOINTMENT_TYPES, [3, 0, 2, 1, 3, 0][i]);
  const start_datetime = at(offset, '10:00');
  return {
    uuid: idOf(`portal visit ${i}`), start_datetime, end_datetime: plus(start_datetime, Number(type.default_duration_minutes)), duration_minutes: type.default_duration_minutes, timezone: 'America/Chicago', provider: providerRef(i), appointment_type: type, location: locationRef(i % 2), location_address: '100 Example Parkway, Springfield, IL 62701', location_phone: '(555) 555-0100',
    status: statusOf(offset > 0 ? 'confirmed' : i === 4 ? 'cancelled' : 'completed'), care_type: type.care_type, visit_mode: 'in_person', reason: pick(['Follow-up', 'Screening colonoscopy'], i), cancellation: { window: 48, window_unit: 'hour', fee: 75, fee_kind: 'amount', fee_due: false }, intake_completed: offset < 0, has_summary: offset < 0 && i !== 4,
  };
});
const VISITS = `${P}/appointments/`;
const visit = (request: DummyRequest) => rowsOf(VISITS).find((row) => row.uuid === (request.query.get('appointment') ?? request.body.appointment)) ?? rowsOf(VISITS)[2];

const conversationRows = () => [PROVIDERS[0], PROVIDERS[1]].map((doctor, i): Row => {
  const participant = (person: Row, person_type: string): Row => ({ uuid: person.uuid, person_type, job_role: person_type === 'PATIENT' ? null : { name: 'Physician' }, person: { uuid: person.uuid, name: person.full_name, avatar_url: '' } });
  const id = idOf(`portal chat ${i}`);
  return { id, uuid: id, conversation_type: 'DIRECT', participant: participant(doctor, 'PROVIDER'), participants: [participant(PORTAL_PATIENT, 'PATIENT'), participant(doctor, 'PROVIDER')], participant_count: 2, last_message_preview: 'Thank you, that helps!', last_message_at: at(-i * 3, '11:34'), unread_count: i ? 0 : 1, created_at: at(-20), updated_at: at(-i * 3) };
});
const threads = new Map<string, Row[]>();
const thread = (id: string): Row[] => {
  const chat = rowsOf(MESSAGES).find((row) => row.id === id);
  const doctor = PROVIDERS.find((p) => p.uuid === (chat?.participant as Row | undefined)?.uuid) ?? PROVIDERS[0];
  if (!threads.has(id)) {
    const rows = messagesOf(id, doctor, 0, (i) => i % 2 === 0);
    threads.set(id, rows.map((m) => (m.is_mine ? { ...m, sender_participant_id: PORTAL_PATIENT.uuid, sender_name: PORTAL_PATIENT.full_name } : m)));
  }
  return threads.get(id) as Row[];
};

const chartRows = (name: string) => rowsOf(`/api/patients/:uuid/${name}/`, { uuid });
const invoices = () => rowsOf('/api/billing/invoices/').slice(0, 4).map((row): Row => ({ ...row, patient: { uuid, name: PORTAL_PATIENT.name, mrn: PORTAL_PATIENT.mrn, dob: PORTAL_PATIENT.dob, sex: PORTAL_PATIENT.sex } }));
const payments = () => rowsOf('/api/billing/payments/').slice(0, 3).map((row): Row => ({ ...row, patient: PORTAL_PATIENT }));

const profile: Row = {
  uuid, mrn: PORTAL_PATIENT.mrn, name: PORTAL_PATIENT.name, email: PORTAL_PATIENT.email, contact_number: PORTAL_PATIENT.phone, gender: PORTAL_PATIENT.sex, dob: PORTAL_PATIENT.dob, languages: 'English', race: 'White', ethnicity: 'Not Hispanic or Latino',
  address: { line1: '120 Maple Street', line2: '', city: 'Springfield', state: 'IL', zip: '62701', country: 'United States' }, emergency_contact: { first_name: 'Jordan', last_name: PORTAL_PATIENT.last_name, relationship: 'Spouse', phone: '(555) 555-0910', email: '' }, guarantor: null,
};

const WORDS = { practiceName: 'GastroEMR', address: '100 Example Parkway, Springfield, IL 62701', phone: '(555) 555-0100', fax: '(555) 555-0101' };

export const portal: DummyArea = {
  lists: {
    [VISITS]: {
      rows: visits, date: 'start_datetime',
      match: (row, name, values) => (name === 'when' ? (values[0] === 'upcoming') === (String(row.start_datetime) > now()) : undefined),
    },
    [MESSAGES]: { rows: conversationRows },
    [`${P}/documents/`]: { rows: () => chartRows('documents') },
    [`${P}/notifications/`]: { rows: () => notices(6).map((row) => ({ ...row, kind: 'appointment_reminder', title: 'Appointment reminder', body: 'You have a visit coming up. Please review your instructions.' })), match: (row, name) => (name === 'unread' ? !row.read_at : undefined) },
    [`${P}/health-records/allergies/`]: { rows: () => chartRows('allergies') },
    [`${P}/health-records/letters/`]: { rows: () => chartRows('letters') },
    [`${P}/health-records/medications/`]: { rows: () => chartRows('medications') },
    [`${P}/health-records/medications/active/`]: { rows: () => chartRows('medications/active') },
    [`${P}/billing/statements/`]: { rows: invoices },
    [`${P}/billing/payments/`]: { rows: payments },
    [`${P}/profile/cards/`]: { rows: () => [{ uuid: idOf('portal card'), brand: 'Visa', last_four: '4242', expiry: '08/29', expiry_month: 8, expiry_year: 2029, cardholder_name: PORTAL_PATIENT.name, status: 'Active', is_default: true, chargeable: true }] },
    [`${P}/profile/insurances/`]: {
      rows: () => [{ uuid: idOf('portal policy'), insurance_name: PAYERS[0].name, payer_uuid: PAYERS[0].uuid, coverage: 'Primary', coverage_order: 'PRIMARY', insurance_type: 'Commercial', member_id: 'DEMO200100', insurance_plan: 'PPO', group_number: 'G-410', effective_start: day(-300), relationship: 'Self', relationship_to_insured: 'SELF', subscriber_name: PORTAL_PATIENT.name, office_copay: '30.00', specialist_copay: '50.00' }],
    },
    [`${P}/profile/charts/`]: { rows: () => [{ patient_uuid: uuid, full_name: PORTAL_PATIENT.name, relationship: 'Self', is_self: true }] },
    [`${P}/profile/payers/`]: { rows: () => PAYERS },
  },
  handlers: {
    [`GET ${P}/profile/`]: () => profile,
    [`PATCH ${P}/profile/`]: ({ body }) => Object.assign(profile, body),
    [`GET ${P}/appointments/filter-options/`]: () => ({ providers: PROVIDERS, appointment_types: APPOINTMENT_TYPES }),
    [`GET ${P}/appointments/past-statuses/`]: () => ['completed', 'cancelled', 'no_show'].map(statusOf),
    [`GET ${P}/appointments/letterhead/`]: () => ({ config: PRINT_CONFIG, practice_lines: WORDS }),
    [`POST ${P}/appointments/cancel/`]: (request) => Object.assign(visit(request), { status: statusOf('cancelled') }),
    [`POST ${P}/appointments/reschedule-request/`]: (request) => Object.assign(visit(request), { status: statusOf('reschedule_req'), reschedule_request: { requested_at: now(), timezone: 'America/Chicago', ...request.body } }),
    [`GET ${P}/appointments/summary/`]: (request) => {
      const row = visit(request);
      return {
        appointment: { ...row, ...visitRef(row), status: row.status },
        note: { template: TEMPLATES[1], catalog: catalog.templateFields, form_name: TEMPLATES[1].name, answers: NOTE_ANSWERS, signed_at: plus(row.start_datetime, 50), signed_name: (row.provider as Row).name, signer_role: 'Physician' },
        procedures: row.care_type !== 'procedure' ? [] : [{ kind: 'colonoscopy', title: 'Colonoscopy', procedures: [{ code: '45385', name: 'Colonoscopy with snare removal of polyp', modifiers: [], units: 1 }], indication: 'Screening', diagnoses: [icdRef(1)], rows: [], findings: ['One 4 mm polyp in the ascending colon, removed.'], biopsies: [], impression: 'Otherwise normal colon.', recommendations: ['Follow up biopsy results'], photos: [], signed_name: (row.provider as Row).name, signed_at: plus(row.start_datetime, 70) }],
      };
    },
    [`GET ${P}/messages/care-team/`]: () => PROVIDERS.slice(0, 3).map((p) => ({ id: p.uuid, name: p.name, job_role: 'Physician', avatar_url: '' })),
    [`GET ${P}/messages/:uuid/`]: ({ params }) => ({ ...rowsOf(MESSAGES).find((row) => row.id === params.uuid), messages: thread(params.uuid), has_more: false }),
    [`GET ${P}/messages/:uuid/messages/`]: ({ params }) => ({ results: thread(params.uuid), has_more: false, next_before: null }),
    [`POST ${P}/messages/:uuid/messages/`]: ({ params, body }) => {
      const message = { id: idOf(`portal sent ${now()}`), conversation_id: params.uuid, body: body.body ?? '', sender_participant_id: uuid, sender_name: PORTAL_PATIENT.full_name, author: 'You', is_mine: true, status: 'SENT', created_at: now(), updated_at: now() };
      thread(params.uuid).push(message);
      return message;
    },
    [`GET ${P}/billing/account-statement/`]: () => {
      const { entries, summary } = ledgerOf(String((rowsOf('/api/billing/invoices/')[0].patient as Row).uuid));
      return { patient_name: PORTAL_PATIENT.name, patient_address: ['120 Maple Street', 'Springfield, IL 62701'], period_from: null, period_to: day(0), opening_balance: '0.00', closing_balance: summary.balance, closing_wallet: '0.00', amount_due: summary.balance, period_charges: summary.total_charges, period_credits: summary.total_payments, entries, summary };
    },
    [`GET ${P}/forms/interview/`]: () => ({ uuid: idOf('portal interview'), status: 'SENT', status_display: 'Sent', answers: {}, created_at: at(-2), updated_at: at(-2) }),
  },
};
