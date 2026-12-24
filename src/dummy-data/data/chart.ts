import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { filedFaxes } from '../../features/referrals/hooks/use-fax-agent';
import { at, author, day, icdRef, PATIENTS, pick, PROVIDERS, times } from './people';

/** Every patient gets the same kinds of record, varied by who they are. */
const indexOf = (uuid: string) => Math.max(0, PATIENTS.findIndex((p) => p.uuid === uuid));
const isDemoPatient = (uuid: string) => PATIENTS.some((p) => p.uuid === uuid);

type Make = (i: number, who: number) => Row;
/** A chart list: `count` records per patient, newest first. A patient added in the app starts empty. */
const records = (kind: string, count: number, make: Make) => ({ uuid }: Record<string, string>): Row[] => (isDemoPatient(uuid)
  ? times(count, (i) => {
    const who = indexOf(uuid);
    return { uuid: idOf(`${kind} ${uuid} ${i}`), created_by_name: author(who + i), created_at: at(-(i * 40 + 6), '10:15'), updated_at: at(-(i * 40 + 6), '10:15'), ...make(i, who) };
  })
  : []);

const ALLERGIES = [['Penicillin', 'Drug', 'Hives'], ['Latex', 'Environmental', 'Skin rash'], ['Shellfish', 'Food', 'Swelling'], ['Sulfa drugs', 'Drug', 'Rash']];
const CONDITIONS = ['Hypertension', 'Type 2 diabetes', 'Hyperlipidemia', 'Hypothyroidism', 'Osteoarthritis'];
const SURGERIES = ['Cholecystectomy, laparoscopic', 'Appendectomy', 'Colonoscopy with polypectomy'];
const MEDS = [['Omeprazole', '20 mg', 'Once daily'], ['Lisinopril', '10 mg', 'Once daily'], ['Metformin', '500 mg', 'Twice daily'], ['Mesalamine', '1.2 g', 'Twice daily'], ['Atorvastatin', '20 mg', 'At bedtime']];
const DOCUMENTS = [['Colonoscopy report', 'Endoscopy Report'], ['Referral letter', 'Referral'], ['Pathology result', 'Lab Result'], ['Insurance card', 'Insurance']];

const document = (i: number, who: number): Row => {
  const [name, document_type] = pick(DOCUMENTS, i + who);
  return { name, document_type, size_bytes: 184_320 + i * 20_480, content_type: 'application/pdf', original_name: `${name.toLowerCase().replaceAll(' ', '-')}.pdf` };
};
/** What the fax agent filed to this chart (`features/referrals/hooks/use-fax-agent.ts`), newest first, above the rest. */
const faxDocuments = ({ uuid }: Record<string, string>): Row[] => filedFaxes()
  .filter(({ mrn }) => PATIENTS.find((p) => p.uuid === uuid)?.mrn === mrn)
  .map(({ id, type, from, by, received }) => ({
    uuid: idOf(`filed fax ${id}`), name: `${type}, ${from} (fax)`, document_type: 'Referral', size_bytes: 412_672, content_type: 'application/pdf', original_name: 'fax.pdf',
    created_by_name: `Fax agent, approved by ${by}`, created_at: received, updated_at: received,
  }));
const vitals: Make = (i, who) => ({
  recorded_on: day(-(i * 40 + 6)), recorded_time: '10:05:00', height_in: String(64 + (who % 8)), weight_lb: String(150 + who * 2 - i), bmi: (24 + (who % 7) * 0.8).toFixed(1),
  blood_pressure: `${118 + ((who + i) % 5) * 4}/${74 + (who % 4) * 2}`, pulse: 68 + ((who + i) % 9), temperature: '98.4', respiratory_rate: 16, pain_score: i % 3,
});
const labTests = (i: number, who: number): Row[] => [{
  uuid: idOf(`test ${who} ${i}`), test_name: pick(['Comprehensive metabolic panel', 'Complete blood count', 'Fecal calprotectin'], i), test_description: '', icd_codes: [icdRef(who + i).uuid], icds: [icdRef(who + i)], lab: 'Demo Reference Lab',
}];

const CHART = '/api/patients/:uuid';
const LISTS: Record<string, (params: Record<string, string>) => Row[]> = {
  [`${CHART}/allergies/`]: records('allergy', 2, (i, who) => {
    const [allergen, allergy_type, reaction] = pick(ALLERGIES, i + who);
    return { allergen, allergy_type, reaction, severity: pick(['Moderate', 'Mild', 'Severe'], i + who), status: 'Active', onset_date: day(-900 - i * 200) };
  }),
  [`${CHART}/diagnoses/`]: records('diagnosis', 3, (i, who) => {
    const { uuid, code, description } = icdRef(who + i);
    return { icd: uuid, icd_code: code, icd_description: description, diagnosis_type: pick(['Chronic', 'Acute'], i), status: i === 2 ? 'Historical' : 'Active', onset_date: day(-200 - i * 150), resolve_date: i === 2 ? day(-60) : null };
  }),
  [`${CHART}/history/medical/`]: records('medical', 3, (i, who) => ({ condition: pick(CONDITIONS, i + who), status: pick(['Active', 'Chronic', 'Resolved'], i), onset_date: day(-1200 - i * 90), resolved_date: i === 2 ? day(-300) : null })),
  [`${CHART}/history/surgical/`]: records('surgical', 2, (i, who) => ({ procedure: pick(SURGERIES, i + who), procedure_date: day(-1500 - i * 400), surgeon: pick(PROVIDERS, who).name, facility: 'GastroEMR Endoscopy Center' })),
  [`${CHART}/history/social/`]: records('social', 3, (i) => pick<Row>([
    { problem_type: 'Tobacco Use', response: 'Never smoker' }, { problem_type: 'Alcohol Use', response: 'Monthly or less' }, { problem_type: 'Physical Activity', response: '3–4 days a week' },
  ], i)),
  [`${CHART}/vitals/`]: records('vital', 4, vitals),
  [`${CHART}/notes/`]: records('note', 3, (i) => ({ text: pick(['Patient called to confirm the bowel prep instructions.', 'Prefers morning appointments.', 'Requested a copy of the last pathology report.'], i) })),
  [`${CHART}/alert-notes/`]: records('alert', 1, (_, who) => ({ text: pick(['Takes a blood thinner — confirm hold instructions before any procedure.', 'Needs a wheelchair on arrival.', 'Allergic to latex: use latex-free supplies.'], who), visible_at: 'Scheduling, Check-In, Encounter', priority: pick(['High', 'Medium'], who), is_active: true })),
  [`${CHART}/documents/`]: (params) => [...faxDocuments(params), ...records('document', 4, document)(params)],
  [`${CHART}/flags/`]: records('flag', 1, (_, who) => ({ flag_uuid: idOf(`flag ${pick(['Fall risk', 'Anticoagulant', 'VIP'], who)}`), name: pick(['Fall risk', 'Anticoagulant', 'VIP'], who), color: pick(['#D92D20', '#B54708', '#0E9384'], who), description: '' })),
  [`${CHART}/lab-orders/`]: records('lab', 2, (i, who) => ({ name: pick(['Pre-procedure labs', 'IBD monitoring'], i), instructions: 'Fasting not required.', recorded_on: day(-(i * 40 + 6)), recorded_time: '10:20:00', tests: labTests(i, who), results: [] })),
  [`${CHART}/lab-results/`]: records('lab result', 1, (_, who) => ({ lab_name: 'Demo Reference Lab', recorded_on: day(-20), recorded_time: '14:00:00', reviewer: pick(PROVIDERS, who).uuid, reviewer_name: pick(PROVIDERS, who).name, note: 'Within normal limits.', document: { uuid: idOf(`lab file ${who}`), ...document(2, 0) } })),
  [`${CHART}/imaging-orders/`]: records('imaging', 1, (_, who) => ({ modality: pick(['CT Scan', 'Ultrasound', 'MRI'], who), body_part: 'Abdomen', priority: 'Routine', facility: 'GastroEMR Imaging Center', indications: [icdRef(who).uuid], indication_codes: [icdRef(who)], provider: pick(PROVIDERS, who).uuid, provider_name: pick(PROVIDERS, who).name, status: 'Ordered' })),
  [`${CHART}/non-visit-orders/`]: records('non-visit', 1, (_, who) => ({ order_type: 'Telephone Order', description: 'Refill omeprazole 20 mg, 90 days.', provider: pick(PROVIDERS, who).uuid, provider_name: pick(PROVIDERS, who).name, status: 'Ordered' })),
  [`${CHART}/letters/`]: records('letter', 2, (i, who) => ({ kind: pick(['Patient', 'Clinician'], i), recipient: i ? 'Dr. Nina Alvarez' : PATIENTS[who].name, subject: pick(['Your biopsy results', 'Consultation summary'], i), body: 'Your biopsy results were benign. No further treatment is needed at this time.', sent_at: at(-(i * 40 + 5), '15:00'), routes: ['Portal'] })),
  [`${CHART}/medication-entries/`]: records('med', 3, (i, who) => {
    const [name, dose, frequency] = pick(MEDS, i + who);
    return { name, dose, frequency, route: 'PO' };
  }),
  [`${CHART}/medications/active/`]: records('active med', 3, (i, who) => {
    const [name, dose, frequency] = pick(MEDS, i + who);
    return { key: idOf(`active ${who} ${i}`), source: pick(['triage', 'chart'], i), name, dose, frequency, route: 'PO', visit_date: day(-(i * 40 + 6)), visit_type: 'Office visit', recorded_by: author(who) };
  }),
  [`${CHART}/medications/`]: records('procedure med', 3, (i, who) => ({ name: pick(['Propofol', 'Lidocaine', 'Ondansetron'], i), dose: pick(['120 mg', '40 mg', '4 mg'], i), route: 'IV', category: pick(['Sedation', 'Anesthetic', 'Antiemetic'], i), given_on: day(-46), given_at: at(-46, `09:1${i}`), given_by: author(who), encounter_status: 'closed', procedure: 'Colonoscopy', location: 'GastroEMR Endoscopy Center' })),
  [`${CHART}/payment-cards/`]: records('card', 1, (_, who) => ({ brand: pick(['Visa', 'Mastercard'], who), last_four: '4242', expiry_month: 8, expiry_year: 2029, cardholder_name: PATIENTS[who].name, billing_zip: '62701', status: 'Active', is_default: true, chargeable: false })),
};

const summary = (uuid: string, name: string) => {
  const results = rowsOf(`${CHART}/${name}/`, { uuid });
  return { count: results.length, results: results.slice(0, 5) };
};

export const chart: DummyArea = {
  lists: Object.fromEntries(Object.entries(LISTS).map(([route, rows]) => [route, { rows }])),
  handlers: {
    [`GET ${CHART}/clinical-summary/`]: ({ params: { uuid } }) => ({
      diagnoses: summary(uuid, 'diagnoses'), allergies: summary(uuid, 'allergies'), medical_history: summary(uuid, 'history/medical'),
      surgical_history: summary(uuid, 'history/surgical'), social_history: summary(uuid, 'history/social'), vitals: summary(uuid, 'vitals'), documents: summary(uuid, 'documents'),
      medications: { source_appointment: null, source_date: day(-6), results: rowsOf(`${CHART}/medication-entries/`, { uuid }).map(({ name, dose, frequency }) => ({ medication: null, name, dose, frequency })) },
    }),
  },
};
