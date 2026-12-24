import catalog from '../catalog.json';
import { idOf, type Row } from '../fill';
import type { DummyArea } from '../server';
import { SAMPLE_AI_AGENTS } from '../../features/settings/data/ai-agents';
import { modeChanges } from '../../features/settings/hooks/use-ai-agents';
import { at, author, CODES, CPT, day, ME, patientRef, PAYERS, pick, PROVIDERS, STAFF, times } from './people';

const master = (kind: string, name: string, i: number, extra: Row): Row => ({
  uuid: idOf(`${kind} ${name}`), name, status: 1, status_display: 'Active', is_active: true, is_favorite: i < 2,
  created_at: at(-250), updated_at: at(-i - 5), ...extra,
});
const address = (i: number) => ({ address_type: 'Physical', address_line1: `${200 + i * 10} Sample Street`, city: 'Springfield', state: 'IL', zip: '62701', country: 'US' });

export const RECALL_TYPES: Row[] = [
  ['Colonoscopy — average risk', 'Colonoscopy', 10, 'YEAR'], ['Colonoscopy — polyp surveillance', 'Colonoscopy', 3, 'YEAR'],
  ['EGD — Barrett’s surveillance', 'EGD', 3, 'YEAR'], ['IBD follow-up', 'Office visit', 6, 'MONTH'], ['Liver elastography', 'Elastography', 12, 'MONTH'],
].map(([name, activity, timeframe, unit], i) => master('recall', String(name), i, {
  description: `${activity} recall`, activity, timeframe, unit, unit_display: unit === 'YEAR' ? 'Years' : 'Months',
}));

const flags = () => ([
  ['Fall risk', '#D92D20'], ['Anticoagulant', '#B54708'], ['Interpreter needed', '#3461AD'], ['Latex allergy', '#7A5AF8'], ['VIP', '#0E9384'],
] as const).map(([name, color], i): Row => ({ uuid: idOf(`flag ${name}`), name, color, description: `${name} — shown on the chart banner`, created_by_name: author(i), created_at: at(-90 + i), updated_at: at(-i - 1) }));

/** A visit note's sections: these fields of the template catalogue, with the headings they print under. */
const NOTE_KEYS = ['referring-physicians', 'chief-complaint', 'history-of-present-illness', 'review-of-systems', 'physical-exam', 'assessment'];
const NOTE_FIELDS = catalog.templateFields.filter((f) => NOTE_KEYS.includes(f.key));
export const templateSections = NOTE_FIELDS.map((f) => ({ field: f.key, title: f.label, value: '', props: {} }));
export const TEMPLATES: Row[] = ([
  ['Office visit — new patient', 'visit'], ['Office visit — follow-up', 'visit'], ['Pre-procedure H&P', 'endoscopy'],
  ['Infusion visit', 'infusion'], ['Esophageal manometry', 'manometry'],
] as const).map(([name, template_type], i) => ({
  uuid: idOf(`template ${name}`), name, template_type, sections: templateSections, is_active: true, created_by_name: author(i), created_at: at(-120), updated_at: at(-i * 3 - 2), in_use: i < 2,
}));

const MACROS: [string, string][] = [
  ['.normalabd', 'Abdomen soft, non-tender, non-distended. Normal bowel sounds. No hepatosplenomegaly.'],
  ['.gerdplan', 'Continue proton pump inhibitor daily, 30 minutes before breakfast. Elevate head of bed. Avoid late meals.'],
  ['.prepinstr', 'Clear liquid diet the day before the procedure. Split-dose bowel preparation reviewed with the patient.'],
  ['.polypfu', 'Pathology will be reviewed and the recall interval confirmed by letter.'],
];

const EVENTS = ['chart.view', 'chart.update', 'auth.login', 'appointment.create', 'report.export', 'role.update', 'agent.mode_change'];

/**
 * The agents in the audit log, each as a user of its own: what it did (`features/settings/data/ai-agents.ts`), and
 * every change of how one runs made since the app opened. No patient is named, as on the agents' own page.
 */
const agentAudit = (): Row[] => [
  ...modeChanges().map(({ at: timestamp, text }, i): Row => ({
    uuid: idOf(`audit mode ${i} ${timestamp}`), timestamp, user: ME.uuid, user_name: ME.full_name, user_login: ME.email, role: ME.role,
    event: 'agent.mode_change', category: 'admin', resource: 'AI agent', patient_name: '', mrn: '', outcome: 'success', source: 'Web', ip_address: '192.0.2.10', details: text,
  })),
  ...SAMPLE_AI_AGENTS.flatMap(({ id, name, activity = [] }) => activity.map(({ at: timestamp, text }, i): Row => ({
    uuid: idOf(`audit agent ${id} ${i}`), timestamp, user: idOf(`agent ${id}`), user_name: `${name} agent`, user_login: 'AI agent, no sign-in', role: 'AI agent',
    event: `agent.${id.replace('-', '_')}`, category: /^(Read|Asked|Checked)/.test(text) ? 'phi-read' : 'phi-write', resource: 'AI agent', patient_name: '', mrn: '',
    outcome: 'success', source: 'Agent', ip_address: '', details: text,
  }))),
];

export const settings: DummyArea = {
  lists: {
    '/api/settings/master/codes/': { rows: () => CODES },
    '/api/settings/master/payers/': { rows: () => PAYERS },
    '/api/settings/master/clinicians/': {
      rows: () => [['Nina', 'Alvarez'], ['Peter', 'Holloway'], ['Ruth', 'Yamada'], ['Colin', 'Fraser']].map(([first_name, last_name], i) => master('clinician', `${first_name} ${last_name}`, i, {
        first_name, last_name, title: 'MD', suffix: 'MD', clinic_name: pick(['Lakeside Family Medicine', 'Hillcrest Primary Care'], i), phone: `(555) 555-04${10 + i}`, fax: `(555) 555-05${10 + i}`, address: address(i),
      })),
    },
    '/api/settings/master/instruments/': {
      rows: () => ['Colonoscope A', 'Colonoscope B', 'Gastroscope A', 'Gastroscope B', 'Cold snare', 'Biopsy forceps'].map((name, i) => master('instrument', name, i, {
        serial_number: `DEMO-${3001 + i}`, manufacturer: 'Demo Medical', model: `DM-${190 + i}`, date_in_service: day(-600 + i * 20), repair_count: i % 2,
        repairs: i % 2 ? [{ uuid: idOf(`repair ${name}`), sent_date: day(-60), repair_date: day(-55), returned_date: day(-50), details: 'Routine service' }] : [], is_out_for_repair: false,
      })),
    },
    '/api/settings/master/pharmacies/': {
      rows: () => ['Corner Drug', 'Main Street Pharmacy', 'Wellness Mail Order'].map((name, i) => master('pharmacy', name, i, {
        pharmacy_type: i === 2 ? 'Mail Order' : 'Retail', phone: `(555) 555-06${10 + i}`, fax: `(555) 555-07${10 + i}`, open_24_hours: i === 1 ? 'Yes' : 'No', address: address(i + 4),
      })),
    },
    '/api/settings/master/recall-types/': { rows: () => RECALL_TYPES },
    '/api/settings/master/imports/': { rows: () => [] },
    '/api/settings/provider/patient-flags/': { rows: flags },
    '/api/settings/billing/fee-schedules/': {
      rows: () => CPT.map(([value, description, , fee], i) => master('fee', value, i, {
        procedure: idOf(`CPT ${value}`), procedure_code: value, procedure_description: description, provider: pick(PROVIDERS, i).uuid, provider_name: pick(PROVIDERS, i).name,
        payer: pick(PAYERS, i).uuid, payer_name: pick(PAYERS, i).name, rate: fee, allowed_amount: (Number(fee) * 0.7).toFixed(2), from_date: day(-180), end_date: day(180), effective_status: 'active',
      })),
    },
    '/api/settings/documents/macros/': {
      rows: () => MACROS.map(([name, description], i) => ({ uuid: idOf(name), name, description, created_by_name: author(i + 6), created_at: at(-60), updated_at: at(-i - 1) })),
    },
    '/api/settings/documents/note-templates/': { rows: () => TEMPLATES },
    '/api/settings/documents/template-fields/': { rows: () => catalog.templateFields },
    '/api/settings/availability/forms/': { rows: () => TEMPLATES.map(({ uuid, name }) => ({ uuid, name })) },
    '/api/settings/audit/logs/': {
      rows: () => [...agentAudit(), ...times(36, (i) => {
        const user = pick(STAFF, i);
        return {
          uuid: idOf(`audit ${i}`), timestamp: at(-Math.floor(i / 5), `${String(16 - (i % 8)).padStart(2, '0')}:${10 + i}`), user: user.uuid, user_name: user.full_name, user_login: user.email,
          role: user.role, event: pick(EVENTS, i), category: pick(['phi-read', 'phi-write', 'auth', 'phi-write', 'export', 'admin'], i), resource: pick(['Patient chart', 'Patient chart', 'Session', 'Appointment', 'Report', 'Role'], i),
          patient_name: i % 6 < 2 ? patientRef(i).name : '', mrn: i % 6 < 2 ? patientRef(i).mrn : '', outcome: i % 11 === 7 ? 'failure' : 'success', source: 'Web', ip_address: '192.0.2.10', details: '',
        };
      })],
      date: 'timestamp',
    },
  },
  handlers: {
    'GET /api/settings/audit/logs/events/': () => EVENTS,
    'GET /api/settings/availability/cancellation-policy/': () => ({ window: 48, window_unit: 'hour', fee: 75, fee_kind: 'amount', updated_at: at(-40) }),
  },
};
