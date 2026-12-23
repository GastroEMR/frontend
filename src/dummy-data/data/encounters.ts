import catalog from '../catalog.json';
import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { at, author, CPT, icdRef, ME, pick, plus } from './people';
import { appointmentRows, NOTE_ANSWERS } from './schedule';
import { TEMPLATES } from './settings';

interface Spec { title: string; version: number; sections: { fields: { key: string; type: string; default?: unknown; options?: { value: string }[] }[] }[] }

const STEPS = ['checklist', 'pre-anaesthesia', 'intra', 'procedure', 'post-procedure', 'post-anaesthesia', 'checkout'];
const SPECS = catalog.docSpecs as unknown as Record<string, Spec>;
const KIND: Record<string, string> = { Colonoscopy: 'colonoscopy', EGD: 'egd', 'Flexible sigmoidoscopy': 'sigmoidoscopy' };
const IMPRESSION: Record<string, string> = {
  colonoscopy: 'One small polyp in the ascending colon, removed. Otherwise normal colon.', egd: 'Mild reflux changes at the gastroesophageal junction. Biopsies taken.', sigmoidoscopy: 'Small internal hemorrhoids. No active bleeding.',
};

const procedureVisits = () => appointmentRows().filter((row) => row.encounter_status).sort((a, b) => String(b.start_datetime).localeCompare(String(a.start_datetime)));

const encounterRows = () => procedureVisits().map((row): Row => {
  const name = String((row.appointment_type as Row).name);
  const isClosed = row.encounter_status === 'closed';
  const kind = KIND[name] ?? 'colonoscopy';
  const patient = row.patient as Row;
  const provider = row.provider as Row;
  const doneAt = plus(row.start_datetime, 70);
  return {
    uuid: idOf(`encounter ${row.uuid}`), appointment: row.uuid, procedure_name: name, patient_name: patient.name, provider_name: provider.name, start_datetime: row.start_datetime, timezone: row.timezone,
    status: row.encounter_status, closed_at: isClosed ? doneAt : null, patient_uuid: patient.uuid, provider, location: row.location, appointment_type: row.appointment_type, procedure_types: row.procedure_types,
    appointment_status: (row.status as Row).system_code, procedure_kind: kind, current_step: isClosed ? 'checkout' : 'intra', report_status: isClosed ? 'signed' : 'draft', report_kind: kind, opened_at: row.start_datetime,
    closed_by_name: isClosed ? author(1) : '', practice_phone: '(555) 555-0100', alerts: [],
    step_status: Object.fromEntries(STEPS.map((step, i) => [step, isClosed || i < 2 ? 'complete' : i === 2 ? 'in-progress' : 'todo'])),
    patient: { ...patient, date_of_birth: patient.dob, birth_sex: patient.sex, insurance: 'Blue Horizon Health', allergies: ['Penicillin'], no_known_allergies: false },
    checkin_consent: { signed_name: patient.name, signer_type: 'patient', signed_at: plus(row.start_datetime, -30), document_version: '1', signed_via: 'desk', method: 'typed' },
    consent_document: catalog.consentDocuments[0],
    documents: Object.keys(SPECS).map((doc_key, i) => ({ doc_key, status: isClosed || i < 2 ? 'signed' : 'draft', signed_name: isClosed || i < 2 ? provider.name : '', signed_at: isClosed || i < 2 ? doneAt : null, filed: isClosed })),
    reports: [{
      kind, status: isClosed ? 'signed' : 'draft', signed_at: isClosed ? doneAt : null, signed_name: isClosed ? provider.name : '', procedures_performed: [name], indication: row.reason,
      complications: 'None', findings: ['Ascending colon: one 4 mm sessile polyp, removed with a cold snare.'], impression: IMPRESSION[kind], recommendations: ['Follow up biopsy results'],
    }],
  };
});

const ENCOUNTERS = '/api/encounters/procedure/';
const encounter = (uuid: string) => rowsOf(ENCOUNTERS).find((row) => row.uuid === uuid) ?? rowsOf(ENCOUNTERS)[0];

/** A signed form is a filled-in one: each question's default, else its first answer. */
const answersFor = ({ sections }: Spec): Row => Object.fromEntries(sections.flatMap((s) => s.fields).map((f): [string, unknown] => {
  const first = f.options?.[0]?.value ?? '';
  if (f.default !== undefined && f.default !== null) return [f.key, f.default];
  if (f.type === 'check') return [f.key, true];
  if (f.type === 'checks') return [f.key, f.options?.map((o) => o.value) ?? []];
  return [f.key, f.type === 'select' || f.type === 'radio' ? first : f.type === 'time' ? '09:15' : f.type === 'textarea' ? 'No concerns.' : undefined];
}));

const documents = new Map<string, Row>();
const documentOf = (uuid: string, doc_key: string): Row => {
  const key = `${uuid} ${doc_key}`;
  if (!documents.has(key)) {
    const summary = (encounter(uuid).documents as Row[]).find((d) => d.doc_key === doc_key);
    documents.set(key, { ...summary, uuid: idOf(key), doc_key, data: summary?.status === 'signed' ? answersFor(SPECS[doc_key]) : {}, spec: SPECS[doc_key], spec_version: SPECS[doc_key]?.version ?? 1, outstanding: [], signer_role: 'Physician', updated_at: at(0, '08:00') });
  }
  return documents.get(key) as Row;
};
const saveDocument = (uuid: string, docKey: string, change: Row) => {
  const document = Object.assign(documentOf(uuid, docKey), change, { updated_at: new Date().toISOString() });
  encounter(uuid).documents = (encounter(uuid).documents as Row[]).map((d) => (d.doc_key === docKey ? { ...d, status: document.status, signed_name: document.signed_name, signed_at: document.signed_at } : d));
  return document;
};

const logRows = ({ uuid, logKey }: Record<string, string>): Row[] => {
  const start = encounter(uuid).start_datetime;
  const row = (i: number, minutes: number, fields: Row): Row => ({
    uuid: idOf(`${logKey} ${uuid} ${i}`), initials: 'JB', note: '', created_by_name: author(1), created_at: plus(start, minutes), updated_at: plus(start, minutes), recorded_at: plus(start, minutes), ...fields,
  });
  switch (logKey) {
    case 'times': return ['Anaesthesia start', 'Scope in', 'Caecum reached', 'Scope out'].map((marker, i) => row(i, i * 8 + 2, { marker, phase: 'Intra', elapsed_min: i * 8, source: 'Manual', room: '1', verified: true }));
    case 'vitals': return ['Pre', 'Intra', 'Intra', 'Post'].map((phase, i) => row(i, i * 10 - 5, { phase, systolic: 124 - i * 3, diastolic: 78 - i, heart_rate: 72 + i, spo2: 98, resp_rate: 16, pain: 0, ramsay: phase === 'Intra' ? 3 : null, map: 93 - i, high: false }));
    case 'aldrete': return ['Baseline', 'Post Procedure'].map((phase, i) => row(i, i * 45 - 5, { phase, activity: 2, respiration: 2, circulation: 2, consciousness: 2 - i, oxygen: 2, total: 10 - i, dischargeable: true }));
    case 'iv': return [row(0, -10, { solution: 'LR', volume_ml: 1000, rate_ml_h: 'TKO', status: 'active', infused_ml: null, started_at: plus(start, -10), ended_at: null })];
    case 'oxygen': return [row(0, 0, { started_at: start, delivery: 'Nasal Cannula', flow_lpm: '2.0', spo2_start: 97, indication: 'Sedation', status: 'active', stopped_at: null })];
    case 'meds-given': return [['Lidocaine', '40 mg'], ['Propofol', '120 mg']].map(([name, dose], i) => row(i, 3 + i, { name, dose, route: 'IV', given_at: plus(start, 3 + i), given_by: author(1), given_count: 1, is_reversal: false }));
    case 'med-orders': return [row(0, -20, { name: 'Propofol', category: 'Sedation', unit: 'mg', strength: '200', status: 'Active', discontinued_at: null })];
    case 'specimens': return [row(0, 20, { label: 'A', report_kind: encounter(uuid).procedure_kind, segment: 'ascending', segment_label: 'Ascending colon', site: 'Ascending colon', lab: 'Demo Reference Lab', status: 'In transit', sent_at: plus(start, 60), instruments: [], instrument_names: ['Cold snare'], pot: '1' })];
    default: return [];
  }
};

const findingRows = ({ uuid }: Record<string, string>): Row[] => [{
  uuid: idOf(`finding ${uuid}`), position: 1, segment: encounter(uuid).procedure_kind === 'egd' ? 'antrum' : 'ascending', finding_type: 'polyp', values: { count: '1', size: { from: '4', to: '4' }, morphology: 'Sessile', removalMethods: ['Cold snare polypectomy'] },
  narrative: 'One 4 mm sessile polyp, removed with a cold snare.', summary: 'One 4 mm sessile polyp, removed with a cold snare.', created_at: encounter(uuid).start_datetime, updated_at: encounter(uuid).start_datetime,
}];

const OPTIONS = catalog.reportOptions as Record<string, Row>;
const procedure_codes = CPT.filter(([, , category]) => category === 'ENDOSCOPY').map(([code, description]) => ({ code, description, modifier: '', is_favorite: true }));
const FINDINGS = '/api/encounters/procedure/:uuid/report/findings/';
const reports = new Map<string, Row>();
const reportOf = (uuid: string, wanted?: string | null): Row => {
  const { procedure_kind, status, provider, start_datetime, reports: signed } = encounter(uuid);
  const kind = wanted || String(procedure_kind);
  const key = `${uuid} ${kind}`;
  if (!reports.has(key)) {
    const isSigned = status === 'closed';
    reports.set(key, {
      uuid: idOf(`report ${key}`), kind, procedures_performed: [kind === 'egd' ? '43239' : '45385'], modifiers: {}, indication: (signed as Row[])[0].indication, icd_codes: [icdRef(1).uuid], icd_details: [icdRef(1)], schedule_icd_codes: [icdRef(1)],
      prep_type: 'Boston Bowel Prep Scale (BBPS)', prep_quality: 'Good', bbps: { right: 2, transverse: 3, left: 3 }, details: { position: 'Left lateral decubitus', distension: 'CO2 insufflation' }, blood_loss: 'Minimal', complications: 'None',
      impression: IMPRESSION[kind] ?? '', recommendations: ['biopsy'], recall_interval: 3, recall_unit: 'years', custom_recommendations: [], status: isSigned ? 'signed' : 'draft', signed_at: isSigned ? plus(start_datetime, 70) : null,
      signed_name: isSigned ? (provider as Row).name : '', photos: [], options: { ...(OPTIONS[kind] ?? OPTIONS.colonoscopy), procedure_codes }, outstanding: [], updated_at: start_datetime,
    });
  }
  return { ...reports.get(key), findings: rowsOf(FINDINGS, { uuid }) };
};
const saveReport = (uuid: string, kind: string | null, change: Row) => {
  const { kind: key } = reportOf(uuid, kind);
  Object.assign(reports.get(`${uuid} ${key}`) as Row, change);
  return reportOf(uuid, kind);
};
const signature = (name: unknown) => ({ status: 'signed', signed_name: String(name || ME.full_name), signed_at: new Date().toISOString() });
const UNSIGNED = { status: 'draft', signed_name: '', signed_at: null };

const NOTES = '/api/encounters/visit-notes/';
const noteRows = () => appointmentRows().filter((row) => row.visit_note_status && String(row.start_datetime) > at(-40)).map((row, i): Row => {
  const template = pick(TEMPLATES, i);
  const isSigned = row.visit_note_status === 'signed';
  const patient = row.patient as Row;
  const provider = row.provider as Row;
  const uuid = idOf(`visit note ${row.uuid}`);
  return {
    uuid, patient: patient.uuid, patient_name: patient.name, patient_mrn: patient.mrn, appointment: row.uuid, appointment_start: row.start_datetime, template: template.uuid, template_name: template.name, template_type: template.template_type,
    provider: provider.uuid, provider_name: provider.name, service_at: row.start_datetime, status: row.visit_note_status, signed_at: isSigned ? plus(row.start_datetime, 45) : null, signed_name: isSigned ? provider.name : '', signed_by_name: isSigned ? provider.name : '',
    created_by_name: provider.name, created_at: row.start_datetime, updated_at: plus(row.start_datetime, 45), sections: sectionsOf(uuid),
  };
});
const sectionsOf = (note: string): Row[] => catalog.templateFields.filter((f) => f.key in NOTE_ANSWERS).map((f, i) => ({
  uuid: idOf(`section ${note} ${f.key}`), position: i + 1, field_key: f.key, label: f.label, title: f.label, input_kind: f.input_kind, options: f.options, columns: f.columns, value: NOTE_ANSWERS[f.key], updated_at: at(0, '08:00'), updated_by_name: '',
}));
const note = (uuid: string) => rowsOf(NOTES).find((row) => row.uuid === uuid) ?? rowsOf(NOTES)[0];

const CAHPS_COLUMNS = [
  'Patient First Name', 'Patient Middle initial', 'Patient Last Name', 'Patient DOB', 'Patient Gender', 'Medical Record Number', 'Unique Patient Visit ID', 'Patient Address 1', 'Patient Address 2', 'Patient City', 'Patient State', 'Patient ZIP', 'Patient Phone',
  'Patient Mobile Phone', 'Email', 'Patient Language', 'Admission Date', 'Procedure Start Time', 'Discharge Date', 'Discharge Status', 'CPT_Gcodes', 'Procedure Description', 'Provider Name', 'Location Name', 'CCN',
];

/** Both quality measures read the same colonoscopies. */
const qualityRows = () => rowsOf(ENCOUNTERS).filter((row) => row.procedure_kind === 'colonoscopy' && row.status === 'closed').map((row, i) => ({
  key: row.uuid, encounter: row.uuid, procedure_date: String(row.start_datetime).slice(0, 10), patient_name: row.patient_name, mrn: (row.patient as Row).mrn, provider: row.provider_name, location: (row.location as Row).name, business_unit: 'ASC', sex: (row.patient as Row).sex, age: 48 + (i % 27),
  colonoscopy_type: pick(['Screening', 'Surveillance', 'Screening'], i), icd_codes: ['Z12.11'], cpt_codes: ['45385'], recall: pick(['10 years', '3 years', '7 years'], i), adr_denominator: i % 5 !== 4, adr_ineligible: i % 5 === 4 ? 'Not a screening colonoscopy' : '', adenoma: i % 5 < 2, ssl: i % 9 === 0,
  asc09_denominator: i % 3 !== 1, asc09_ineligible: i % 3 === 1 ? 'Polyps found' : '', asc09_numerator: i % 4 !== 3,
}));

export const encounters: DummyArea = {
  lists: {
    [ENCOUNTERS]: { rows: encounterRows, date: 'start_datetime', match: (row, name, values) => (name === 'patient' ? values.includes(String(row.patient_uuid)) : undefined) },
    '/api/encounters/procedure/:uuid/logs/:logKey/': { rows: logRows },
    [FINDINGS]: { rows: findingRows },
    [NOTES]: { rows: noteRows, make: () => ({ status: 'draft' }) },
  },
  handlers: {
    'POST /api/encounters/procedure/': ({ body }) => rowsOf(ENCOUNTERS).find((row) => row.appointment === body.appointment) ?? rowsOf(ENCOUNTERS)[0],
    'GET /api/encounters/procedure/:uuid/documents/:docKey/': ({ params }) => documentOf(params.uuid, params.docKey),
    'PUT /api/encounters/procedure/:uuid/documents/:docKey/': ({ params, body }) => saveDocument(params.uuid, params.docKey, body),
    'POST /api/encounters/procedure/:uuid/documents/:docKey/sign/': ({ params, body }) => saveDocument(params.uuid, params.docKey, signature(body.signed_name)),
    'DELETE /api/encounters/procedure/:uuid/documents/:docKey/sign/': ({ params }) => saveDocument(params.uuid, params.docKey, UNSIGNED),
    'POST /api/encounters/procedure/:uuid/close/': ({ params }) => Object.assign(encounter(params.uuid), { status: 'closed', closed_at: new Date().toISOString(), closed_by_name: ME.full_name }),
    'GET /api/encounters/procedure/:uuid/report/': ({ params, query }) => reportOf(params.uuid, query.get('kind')),
    'PUT /api/encounters/procedure/:uuid/report/': ({ params, query, body }) => saveReport(params.uuid, query.get('kind'), body),
    'POST /api/encounters/procedure/:uuid/report/sign/': ({ params, query, body }) => saveReport(params.uuid, query.get('kind'), signature(body.signed_name)),
    'DELETE /api/encounters/procedure/:uuid/report/sign/': ({ params, query }) => saveReport(params.uuid, query.get('kind'), UNSIGNED),
    'GET /api/encounters/procedure/quality/': () => ({ truncated: false, results: qualityRows() }),
    'GET /api/encounters/procedure/cahps/': () => ({
      columns: CAHPS_COLUMNS, excluded: [], sent_at: null,
      results: rowsOf(ENCOUNTERS).filter((row) => row.status === 'closed').slice(0, 25).map((row) => {
        const patient = row.patient as Row;
        const [first_name, last_name] = String(patient.name).split(' ');
        return { key: row.uuid, first_name, last_name, date_of_birth: patient.dob, gender: patient.sex, mrn: patient.mrn, visit_id: String(row.uuid).slice(0, 8), address1: '120 Maple Street', city: 'Springfield', state: 'IL', zip: '62701', phone: patient.phone, email: 'patient@example.com', language: 'English', procedure_date: String(row.start_datetime).slice(0, 10), start_time: '08:00', cpt_codes: '45385', description: row.procedure_name, provider_name: row.provider_name, location_name: 'GastroEMR Endoscopy Center' };
      }),
    }),
    'GET /api/encounters/appointments/:uuid/coding/': () => ({
      editable: true, missing: [], diagnoses: [{ ...icdRef(1), code: icdRef(1).uuid, code_value: icdRef(1).code, sequence: 1 }], impressions: [], procedures: [],
      lines: [{ procedure: idOf('CPT 45385'), code: '45385', description: CPT[2][1], units: '1', modifiers: [], diagnosis_pointers: [1] }],
    }),
    'POST /api/encounters/visit-notes/:uuid/sign/': ({ params, body }) => Object.assign(note(params.uuid), signature(body.signed_name)),
    'POST /api/encounters/visit-notes/:uuid/amend/': ({ params, body }) => Object.assign(note(params.uuid), { status: 'draft', amend_reason: body.reason ?? '' }),
    'PATCH /api/encounters/visit-notes/:uuid/sections/:sectionUuid/': ({ params, body }) => Object.assign((note(params.uuid).sections as Row[]).find((s) => s.uuid === params.sectionUuid) ?? {}, body),
  },
};
