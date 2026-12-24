import dayjs from '../../lib/dayjs';
import { COVERAGE_OFFSET, SAMPLE_COVERAGE, type CoverageVisit, type CoverState } from '../../features/schedule/data/coverage-run-data';
import { bookedSlotOf, HOSPITAL_PLACE, PROCEDURES, SAMPLE_ORDERS } from '../../features/schedule/data/procedure-orders-data';
import { find, idOf, remember, type Row } from '../fill';
import { rowsOf, type DummyArea, type DummyRequest } from '../server';
import catalog from '../catalog.json';
import { at, author, day, icdRef, LOCATIONS, locationRef, ME, PATIENTS, patientRef, pick, plus, providerRef, PROVIDERS, times } from './people';
import { templateSections, TEMPLATES } from './settings';

/** Appointment types: name, colour, minutes, kind of care. */
const TYPES: [string, string, number, string][] = [
  ['Colonoscopy', '#3461AD', 60, 'procedure'], ['EGD', '#7A5AF8', 45, 'procedure'], ['New patient visit', '#0E9384', 45, 'clinical'],
  ['Follow-up visit', '#DD8A1F', 30, 'clinical'], ['Infusion', '#C11574', 90, 'infusion'], ['Hepatology consult', '#175CD3', 45, 'clinical'], ['Flexible sigmoidoscopy', '#4E5BA6', 30, 'procedure'],
];
export const APPOINTMENT_TYPES = remember(TYPES.map(([name, color_code, minutes, care_type], i): Row => ({
  uuid: idOf(`type ${name}`), name, color_code, color: color_code, default_duration_minutes: minutes, care_type, description: `${name} at GastroEMR`,
  instructions: care_type === 'procedure' ? 'Follow the bowel preparation instructions. Arrange a driver.' : '', is_active: true, created_at: at(-300), updated_at: at(-i - 2),
})));

const STATUSES: [name: string, system_code: string, background: string, text: string][] = [
  ['Scheduled', 'scheduled', '#E8EEF8', '#1E3A6E'], ['Confirmed', 'confirmed', '#D6E0F1', '#182F5A'], ['Checked In', 'checked_in', '#FEF0C7', '#93370D'],
  ['In Triage', 'in_triage', '#FDEAD7', '#932F19'], ['Ready for Encounter', 'ready_encounter', '#EBE9FE', '#4A1FB8'], ['In Progress', 'in_progress', '#D1E9FF', '#1849A9'],
  ['Checked Out', 'completed', '#D1FADF', '#05603A'], ['Cancelled', 'cancelled', '#FEE4E2', '#912018'], ['No Show', 'no_show', '#F2F4F7', '#344054'],
  ['Rescheduled', 'rescheduled', '#E0F2FE', '#065986'], ['Reschedule Requested', 'reschedule_req', '#FCE7F6', '#9E165F'],
];
const STATUS_ROWS = remember(STATUSES.map(([name, system_code, background_color, text_color], i): Row => ({
  uuid: idOf(`status ${system_code}`), name, system_code, background_color, text_color, created_at: at(-300), updated_at: at(-i - 2),
})));
export const statusOf = (code: string): Row => STATUS_ROWS.find((s) => s.system_code === code) ?? STATUS_ROWS[0];

const PAST = ['completed', 'completed', 'completed', 'cancelled', 'completed', 'no_show', 'completed'];
const TODAY = ['completed', 'completed', 'in_progress', 'ready_encounter', 'in_triage', 'checked_in', 'confirmed', 'scheduled', 'scheduled'];
const REASONS = ['Screening colonoscopy', 'Reflux symptoms', 'Abdominal pain', 'Follow up after polypectomy', 'IBD infusion', 'Elevated liver enzymes', 'Rectal bleeding'];
const STARTS = ['08:00', '08:30', '09:15', '10:00', '10:45', '11:30', '13:00', '13:45', '14:30'];

/** The coverage run's day holds its own visits (`features/schedule/data/coverage-run-data.ts`), so the two tabs agree. */
const SHIELD: Record<CoverState, string | null> = { active: 'active', ended: 'inactive', failed: 'error', none: 'no_coverage', waiting: null };
const factOf = ({ facts }: CoverageVisit, label: string) => facts.find(([name]) => name === label)?.[1] ?? '';
/** What the visit's own screens show of the payer's answer: the same figures as the coverage run. */
const sampleCopay = ({ payer, cover, benefits }: CoverageVisit) => (cover === 'none' ? null : {
  payer, plan: '', amount: benefits ? (benefits.yearlyMax === 0 ? 0 : benefits.copay).toFixed(2) : null, source: benefits ? 'eligibility' : '', checked_at: at(-1, '06:00'),
});
const sampleNetwork = (visit: CoverageVisit) => ({ value: visit.cover !== 'active' ? '' : factOf(visit, 'Network') === 'Out of network' ? 'out' : 'in', service: '', service_label: '' });

/** Patients still waiting for a procedure time have no visit ahead, so what the scheduling agent offers never clashes. */
const FREE_AHEAD = PATIENTS.flatMap((p, i) => (SAMPLE_ORDERS.some(({ mrn }) => mrn === p.mrn) ? [] : [i]));

/** Nine visits each weekday, six weeks either side of today. */
const makeAppointments = (): Row[] => times(85, (d) => d - 42)
  .filter((offset) => offset === 0 || ![0, 6].includes(dayjs().add(offset, 'day').day()))
  .flatMap((offset) => (offset === COVERAGE_OFFSET ? SAMPLE_COVERAGE.map(({ time }) => time) : STARTS).map((start, slot): Row => {
    const sample = offset === COVERAGE_OFFSET ? SAMPLE_COVERAGE[slot] : undefined;
    const i = Math.abs(offset) * 9 + slot;
    const type = APPOINTMENT_TYPES.find((t) => t.name === sample?.type) ?? pick(APPOINTMENT_TYPES, i + (offset < 0 ? 3 : 0));
    const code = offset < 0 ? pick(PAST, i) : offset === 0 ? TODAY[slot] : pick(['scheduled', 'confirmed', 'scheduled'], i);
    const start_datetime = at(offset, start);
    const isDone = code === 'completed';
    return {
      uuid: idOf(`appointment ${offset} ${slot}`), start_datetime, end_datetime: plus(start_datetime, Number(type.default_duration_minutes)), duration_minutes: type.default_duration_minutes,
      timezone: 'America/Chicago', patient: patientRef(sample ? PATIENTS.findIndex((p) => p.mrn === sample.mrn) : offset > 0 ? pick(FREE_AHEAD, i * 5 + 2) : i * 5 + 2), provider: providerRef(sample ? PROVIDERS.findIndex((p) => p.name === sample.provider) : slot), appointment_type: type,
      procedure_types: type.care_type === 'procedure' ? [type] : [], location: locationRef(type.care_type === 'procedure' ? 1 : slot % 2 ? 2 : 0), status: statusOf(code),
      visit_mode: type.care_type === 'clinical' && slot === 7 ? 'telehealth' : 'in_person', care_type: type.care_type, room_number: String((slot % 4) + 1), indications: [icdRef(i)], reason: sample?.type ?? pick(REASONS, i),
      cancellation_reason: code === 'cancelled' ? 'Patient request' : '', cancelled_at: code === 'cancelled' ? at(offset - 1, '15:00') : null, cancelled_by: code === 'cancelled' ? ME.full_name : '',
      visit_note_status: type.care_type !== 'procedure' ? (isDone ? 'signed' : code === 'in_progress' ? 'draft' : null) : null,
      encounter_status: type.care_type === 'procedure' ? (isDone ? 'closed' : code === 'in_progress' ? 'open' : null) : null,
      eligibility_status: sample ? SHIELD[sample.cover] : pick(['active', 'active', null, 'inactive'], i), eligibility_checked_at: sample ? at(-1, '06:00') : at(offset - 1, '07:30'), scheduled_by: author(2), created_at: at(offset - 20), updated_at: at(offset - 2),
      copay: sample ? sampleCopay(sample) : { payer: 'Blue Horizon Health', plan: 'PPO', amount: '30.00', source: 'policy' }, place_of_service: type.care_type === 'procedure' ? '24' : '11', network: sample ? sampleNetwork(sample) : { value: 'in', service: '', service_label: '' },
    };
  }));

export const APPOINTMENTS = '/api/scheduling/appointments/';
export const appointmentRows = () => rowsOf(APPOINTMENTS);
export const appointment = (uuid: string) => appointmentRows().find((row) => row.uuid === uuid) ?? appointmentRows()[0];
export const codeOf = (row: Row) => String((row.status as Row).system_code);
const refUuid = (value: unknown) => (typeof value === 'string' ? value : (value as Row | null)?.uuid);

const isOver = (row: Row) => ['completed', 'cancelled', 'no_show'].includes(codeOf(row)) || String(row.end_datetime) < new Date().toISOString();
const matchAppointment = (row: Row, name: string, values: string[]) => {
  if (name === 'when') return isOver(row) === (values[0] === 'past');
  if (name === 'status') return values.includes(codeOf(row)) || values.includes(String(refUuid(row.status)));
  return undefined;
};

/** A sample order that was booked before the demo started is on the schedule, like a time picked during it. */
const withBookedOrders = (): Row[] => {
  const rows = makeAppointments();
  const like = rows.find((row) => row.care_type === 'procedure' && String(row.start_datetime) > at(1, '00:00')) ?? rows[0];
  return [...rows, ...SAMPLE_ORDERS.flatMap((order): Row[] => {
    const slot = bookedSlotOf(order);
    const { minutes } = PROCEDURES[order.type];
    return slot ? [{
      ...like, uuid: idOf(`order ${order.id}`), start_datetime: slot.start, end_datetime: plus(slot.start, minutes), duration_minutes: minutes, status: statusOf('scheduled'), reason: order.reason,
      ...pickedVisit({ mrn: order.mrn, provider_name: order.provider, type_name: order.type, place_name: slot.place }),
    }] : [];
  })];
};
const APPOINTMENT_LIST = { rows: withBookedOrders, date: 'start_datetime', match: matchAppointment };

/** The visit as worklists show it. */
export const visitRef = (row: Row): Row => {
  const { uuid, start_datetime, timezone, care_type, appointment_type, location, patient, provider } = row;
  return { uuid, start_datetime, timezone, care_type, appointment_type, location, patient, provider };
};

const triageRows = () => appointmentRows().filter((row) => ['in_triage', 'ready_encounter', 'in_progress', 'completed'].includes(codeOf(row)) && String(row.start_datetime) > at(-14)).map((row, i): Row => ({
  uuid: idOf(`triage ${row.uuid}`), appointment: row.uuid, visit: visitRef(row), vitals: null, note: 'Patient feels well. NPO since midnight.', complete: codeOf(row) !== 'in_triage',
  medications: [{ medication: null, name: 'Omeprazole', dose: '20 mg', frequency: 'Once daily' }], status: codeOf(row) === 'in_triage' ? 'draft' : 'completed',
  completed_at: codeOf(row) === 'in_triage' ? null : plus(row.start_datetime, -10), completed_by: author(1), start_datetime: row.start_datetime, created_at: row.start_datetime, updated_at: plus(row.start_datetime, i),
}));

export const NOTE_ANSWERS = Object.fromEntries(templateSections.map((s, i) => [s.field, {
  text: pick(['Referred by primary care.', 'Intermittent heartburn for six months, worse after meals. No weight loss, no dysphagia.', 'Patient reports improvement on current therapy.', 'Negative except as noted in the history.', 'Abdomen soft, non-tender. No organomegaly.', 'Continue current medication. Follow up in three months.'], i),
}]));

const noteRows = () => appointmentRows().filter((row) => row.visit_note_status && String(row.start_datetime) > at(-21)).map((row, i): Row => {
  const isSigned = row.visit_note_status === 'signed' && i % 5 !== 0;
  return {
    uuid: idOf(`note ${row.uuid}`), appointment: row.uuid, visit: visitRef(row), triage: idOf(`triage ${row.uuid}`), template: TEMPLATES[1].uuid, form_name: TEMPLATES[1].name,
    answers: NOTE_ANSWERS, status: isSigned ? 'signed' : 'draft', signed_at: isSigned ? plus(row.start_datetime, 50) : null, signed_by: isSigned ? (row.provider as Row).uuid : null,
    signed_name: isSigned ? (row.provider as Row).name : '', signer_role: 'Physician', start_datetime: row.start_datetime, created_at: row.start_datetime, updated_at: plus(row.start_datetime, 50),
  };
});
const NOTES = '/api/scheduling/visit-notes/';
const matchVisit = (row: Row, name: string, values: string[]) => (name === 'provider' || name === 'patient' ? values.includes(String(((row.visit as Row)[name] as Row).uuid)) : undefined);

const worklist = () => [
  ...rowsOf(NOTES).map((note): Row => ({ ...note, key: `note-${note.uuid}`, kind: 'note', note_type: note.form_name })),
  ...appointmentRows().filter((row) => row.encounter_status && String(row.start_datetime) > at(-21)).map((row): Row => ({
    key: `procedure-${row.uuid}`, kind: 'procedure', uuid: idOf(`encounter ${row.uuid}`), appointment: row.uuid, visit: visitRef(row), note_type: `${(row.appointment_type as Row).name} report`,
    status: row.encounter_status === 'closed' ? 'signed' : 'draft', signed_at: row.encounter_status === 'closed' ? plus(row.start_datetime, 70) : null, signed_name: row.encounter_status === 'closed' ? (row.provider as Row).name : '',
    start_datetime: row.start_datetime, updated_at: plus(row.start_datetime, 70),
  })),
].sort((a, b) => String(b.start_datetime).localeCompare(String(a.start_datetime)));

const signedCount = (rows: Row[]) => ({ unsigned: rows.filter((r) => r.status === 'draft').length, signed: rows.filter((r) => r.status === 'signed').length });

const documentsFor = () => catalog.consentDocuments;
const checkIns = new Map<string, Row>();
const checkIn = (uuid: string): Row => {
  if (!checkIns.has(uuid)) checkIns.set(uuid, { appointment: uuid, documents: documentsFor(), esign_notice: 'By typing my name I agree that it has the same effect as my handwritten signature.', consents: [], kiosk_requested_documents: [], complete: false });
  return checkIns.get(uuid) as Row;
};

const setStatus = (row: Row, code: string, extra: Row = {}) => Object.assign(row, { status: statusOf(code), updated_at: new Date().toISOString(), ...extra });

const slots = ({ params, query }: DummyRequest) => {
  const date = query.get('date') ?? day(0);
  const minutes = Number(query.get('duration_minutes') ?? query.get('duration')) || 30;
  const taken = new Set(appointmentRows().filter((row) => refUuid(row.provider) === params.uuid).map((row) => dayjs(String(row.start_datetime)).format('YYYY-MM-DD HH:mm')));
  return {
    timezone: 'America/Chicago', date, duration_minutes: minutes,
    slots: times(18, (i) => {
      const start = dayjs(`${date}T08:00`).add(i * 30, 'minute');
      const isTaken = taken.has(start.format('YYYY-MM-DD HH:mm'));
      const end = start.add(minutes, 'minute');
      return { start_time: start.format('HH:mm:ss'), end_time: end.format('HH:mm:ss'), start_datetime: start.toISOString(), end_datetime: end.toISOString(), is_available: !isTaken, unavailable_reason: isTaken ? 'Booked' : null, location: LOCATIONS[0].uuid, location_name: LOCATIONS[0].name };
    }),
  };
};

const cancellations = () => appointmentRows().filter((row) => ['cancelled', 'no_show'].includes(codeOf(row)));

/** The payer's answers of the coverage run, so Appointment Details reads the same as the agent. */
const sampleChecks = (): Row[] => SAMPLE_COVERAGE.flatMap((sample, slot) => {
  const visit = appointmentRows().find((row) => row.uuid === idOf(`appointment ${COVERAGE_OFFSET} ${slot}`));
  if (!visit || !SHIELD[sample.cover]) return [];
  const { benefits } = sample;
  const totalOf = (label: string) => /of \$([\d,]+)/.exec(factOf(sample, label))?.[1].replace(',', '') ?? null;
  return [{
    uuid: idOf(`eligibility ${visit.uuid}`), status: SHIELD[sample.cover], source: 'payer', patient: visit.patient, appointment: visit.uuid, service_date: String(visit.start_datetime).slice(0, 10),
    payer: sample.payer, plan: '', plan_name: factOf(sample, 'Plan') || factOf(sample, 'Plan on file'), member_id: factOf(sample, 'Member ID'), coverage_order: 'PRIMARY', plan_begin: day(-300), checked_at: visit.eligibility_checked_at,
    error_message: sample.cover === 'failed' ? 'The payer could not find this patient.' : '',
    summary: {
      copay: benefits?.copay ?? null, coinsurance_percent: benefits?.coinsurance ?? null, deductible_total: totalOf('Deductible left'), deductible_remaining: benefits?.deductible ?? null,
      oop_total: totalOf('Yearly maximum left'), oop_remaining: benefits?.yearlyMax ?? null,
    },
  }];
});

/** The hospital Dr. Bennett also works at: not one of the clinic's own locations, so it is in no location list. */
const HOSPITAL = remember([{ uuid: idOf(HOSPITAL_PLACE), name: HOSPITAL_PLACE, business_unit: 'ASC' } as Row])[0];

/** A time a patient picked on the procedure scheduling agent's page, which knows names and not uuids (`features/schedule/pages/pick-a-time-page.tsx`). */
const pickedVisit = (body: Row): Row => {
  const type = APPOINTMENT_TYPES.find((t) => t.name === body.type_name) ?? APPOINTMENT_TYPES[0];
  return {
    patient: patientRef(PATIENTS.findIndex((p) => p.mrn === body.mrn)), provider: providerRef(PROVIDERS.findIndex((p) => p.name === body.provider_name)), appointment_type: type, procedure_types: [type],
    location: body.place_name === HOSPITAL_PLACE ? HOSPITAL : locationRef(1), timezone: 'America/Chicago', visit_mode: 'in_person', care_type: 'procedure', place_of_service: body.place_name === HOSPITAL_PLACE ? '22' : '24',
  };
};

export const schedule: DummyArea = {
  lists: {
    [APPOINTMENTS]: { ...APPOINTMENT_LIST, make: (body) => ({ status: statusOf('scheduled'), duration_minutes: dayjs(String(body.end_datetime)).diff(dayjs(String(body.start_datetime)), 'minute'), scheduled_by: ME.full_name, ...(body.mrn ? pickedVisit(body) : {}) }) },
    '/api/settings/availability/appointment-types/': { rows: () => APPOINTMENT_TYPES },
    '/api/settings/availability/appointment-statuses/': { rows: () => STATUS_ROWS },
    '/api/scheduling/triage/': { rows: triageRows, date: 'start_datetime', match: matchVisit },
    [NOTES]: { rows: noteRows, date: 'start_datetime', match: matchVisit },
    '/api/scheduling/encounters/': { rows: worklist, date: 'start_datetime', match: matchVisit },
    '/api/scheduling/waitlist/': {
      rows: () => times(8, (i) => ({
        uuid: idOf(`waitlist ${i}`), patient: patientRef(i + 3), appointment_type: pick(APPOINTMENT_TYPES, i), provider: i % 3 ? providerRef(i) : null, location: locationRef(i),
        priority: pick(['urgent', 'soon', 'routine'], i), available_from: at(1, '00:00'), available_to: at(21 + i, '23:59'), preferred_start_time: '14:00:00', preferred_end_time: '18:00:00', note: pick(['Any morning works.', ''], i), status: 'waiting', created_at: at(-i * 3 - 1), updated_at: at(-i),
      })),
      make: (body) => ({ status: 'waiting', patient: find(body.patient), appointment_type: find(body.appointment_type), provider: find(body.provider) ?? null, location: find(body.location) ?? null }),
    },
    '/api/scheduling/eligibility-check/': {
      rows: () => [...sampleChecks(), ...appointmentRows().filter((row) => row.eligibility_status).slice(0, 30).map((row) => ({
        uuid: idOf(`eligibility ${row.uuid}`), status: row.eligibility_status, source: 'payer', patient: row.patient, appointment: row.uuid, service_date: String(row.start_datetime).slice(0, 10), payer: 'Blue Horizon Health', plan: 'PPO', plan_name: 'Demo PPO', member_id: 'DEMO200100',
        coverage_order: 'Primary', plan_begin: day(-300), checked_at: row.eligibility_checked_at, summary: { copay: '30.00', coinsurance_percent: '20', deductible_total: '1500.00', deductible_remaining: '640.00', oop_total: '5000.00', oop_remaining: '3900.00' },
      }))],
    },
  },
  handlers: {
    'GET /api/scheduling/appointments/calendar/': ({ query }) => {
      const wanted = (name: string) => query.getAll(name).flatMap((v) => v.split(',')).filter(Boolean);
      const [from, to] = [query.get('date_from') ?? '', query.get('date_to') ?? '9999'];
      const search = query.get('search')?.toLowerCase() ?? '';
      return {
        truncated: false,
        results: appointmentRows().filter((row) => {
          const date = dayjs(String(row.start_datetime)).format('YYYY-MM-DD');
          return date >= from && date <= to && String((row.patient as Row).name).toLowerCase().includes(search)
            && ['provider', 'location', 'status', 'appointment_type'].every((name) => !wanted(name).length || wanted(name).includes(String(refUuid(row[name]))))
            && ['care_type', 'visit_mode'].every((name) => !wanted(name).length || wanted(name).includes(String(row[name])));
        }).map((row) => ({ ...row, patient_name: (row.patient as Row).name, provider: refUuid(row.provider), location: refUuid(row.location) ?? '' })),
      };
    },
    'PATCH /api/scheduling/appointments/:uuid/status/': ({ params, body }) => {
      const status = find(body.status) ?? statusOf(String(body.status ?? body.system_code));
      const isCancelled = status.system_code === 'cancelled';
      return setStatus(appointment(params.uuid), String(status.system_code), isCancelled ? { cancellation_reason: body.cancellation_reason ?? body.reason ?? '', cancelled_at: new Date().toISOString(), cancelled_by: ME.full_name } : {});
    },
    'POST /api/scheduling/appointments/:uuid/reschedule/': ({ params, body }) => Object.assign(appointment(params.uuid), body, { status: statusOf('scheduled'), rescheduled_at: new Date().toISOString() }, body.provider ? { provider: find(body.provider) } : {}, body.location ? { location: find(body.location) } : {}),
    'GET /api/scheduling/appointments/:uuid/check-in/': ({ params }) => checkIn(params.uuid),
    'PUT /api/scheduling/appointments/:uuid/check-in/': ({ params, body }) => Object.assign(checkIn(params.uuid), body),
    'POST /api/scheduling/appointments/:uuid/check-in/consents/:document/': ({ params, body }) => {
      const consent = { signer_type: 'patient', method: 'typed', signed_via: 'desk', ...body, uuid: idOf(`consent ${params.uuid} ${params.document}`), document: params.document, document_version: '1', signed_at: new Date().toISOString() };
      const record = checkIn(params.uuid);
      record.consents = [...(record.consents as Row[]).filter((c) => c.document !== params.document), consent];
      return consent;
    },
    'DELETE /api/scheduling/appointments/:uuid/check-in/consents/:document/': ({ params }) => {
      const record = checkIn(params.uuid);
      record.consents = (record.consents as Row[]).filter((c) => c.document !== params.document);
    },
    'POST /api/scheduling/visit-notes/:uuid/sign/': ({ params, body }) => Object.assign(rowsOf(NOTES).find((row) => row.uuid === params.uuid) ?? {}, { ...body, status: 'signed', signed_at: new Date().toISOString() }),
    'GET /api/scheduling/kiosk/': () => new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    'GET /api/scheduling/providers/:uuid/slots/': slots,
    'GET /api/scheduling/work-day/': () => ({ blocks: [{ start: '08:00:00', end: '17:00:00', location: locationRef(0) }], blocked: [] }),
    'GET /api/scheduling/appointments/:uuid/triage/': ({ params }) => rowsOf('/api/scheduling/triage/').find((row) => row.appointment === params.uuid) ?? { appointment: params.uuid, visit: visitRef(appointment(params.uuid)), status: 'draft' },
    'GET /api/scheduling/appointments/:uuid/triage/form/': ({ params }) => {
      const row = appointment(params.uuid);
      const saved = rowsOf(NOTES).find((n) => n.appointment === params.uuid);
      return { ...(saved ?? { appointment: params.uuid, template: TEMPLATES[1].uuid, form_name: TEMPLATES[1].name, answers: {}, status: 'draft' }), visit: visitRef(row) };
    },
    'PUT /api/scheduling/appointments/:uuid/triage/form/': ({ params, body }) => {
      const rows = rowsOf(NOTES);
      let saved = rows.find((n) => n.appointment === params.uuid);
      if (!saved) {
        saved = { uuid: idOf(`note ${params.uuid}`), appointment: params.uuid, visit: visitRef(appointment(params.uuid)), form_name: TEMPLATES[1].name, status: 'draft', start_datetime: appointment(params.uuid).start_datetime, created_at: new Date().toISOString() };
        rows.unshift(saved);
      }
      return Object.assign(saved, body, { updated_at: new Date().toISOString() });
    },
    'GET /api/scheduling/visit-notes/summary/': () => signedCount(rowsOf(NOTES)),
    'GET /api/scheduling/encounters/summary/': () => signedCount(rowsOf('/api/scheduling/encounters/')),
    'GET /api/scheduling/appointments/activity/': () => ({
      truncated: false,
      results: appointmentRows().filter((row) => String(row.start_datetime) < at(1)).map((row, i) => ({
        uuid: row.uuid, start_datetime: row.start_datetime, status_code: codeOf(row), rescheduled: i % 13 === 0, provider_name: (row.provider as Row).name, location_name: (row.location as Row).name, business_unit: (row.location as Row).business_unit,
        service: (row.appointment_type as Row).name, patient: { uuid: (row.patient as Row).uuid, age: dayjs().diff(dayjs(String((row.patient as Row).dob)), 'year'), gender: (row.patient as Row).sex, race: 'White', ethnicity: 'Not Hispanic or Latino', zip: '62701' },
        referring_providers: ['Nina Alvarez, MD'], diagnoses: row.indications, procedures: row.care_type === 'procedure' ? [{ code: '45378', description: 'Colonoscopy, diagnostic', units: '1' }] : [],
      })),
    }),
    'GET /api/scheduling/appointments/cancellations/': () => ({
      truncated: false,
      results: cancellations().map((row, i) => ({
        ...row, provider_name: (row.provider as Row).name, location_name: (row.location as Row).name, business_unit: (row.location as Row).business_unit, activity: (row.appointment_type as Row).name, status_code: codeOf(row),
        cancellation_reason: row.cancellation_reason || 'Did not arrive', cancelled_by_name: i % 2 ? (row.patient as Row).name : ME.full_name, cancelled_by_patient: i % 2 === 1,
      })),
    }),
  },
};
