import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { at, author, day, ME, PATIENTS, times } from './people';

const MEDICATIONS = '/api/inventory/medications/';
const DRUGS: [name: string, strength: string, unit: string, category: string, count: number, route: string][] = [
  ['Propofol', '200', 'mg', 'Sedation', 48, 'IV'], ['Lidocaine', '100', 'mg', 'Anesthetic', 36, 'IV'], ['Fentanyl', '100', 'mcg', 'Opioid', 24, 'IV'], ['Midazolam', '5', 'mg', 'Sedation', 30, 'IV'], ['Ondansetron', '4', 'mg', 'Antiemetic', 60, 'IV'],
  ['Naloxone', '0.4', 'mg', 'Reversal', 12, 'IV'], ['Flumazenil', '0.5', 'mg', 'Reversal', 10, 'IV'], ['Glycopyrrolate', '0.2', 'mg', 'Anticholinergic', 18, 'IV'], ['Simethicone', '40', 'mg', 'Antifoaming', 40, 'PO'], ['Epinephrine', '1', 'mg', 'Emergency', 8, 'IV'],
];
const medicationRows = () => DRUGS.map(([name, strength, unit, category, start_count, route], i): Row => ({
  uuid: idOf(`drug ${name}`), name, strength, unit, category, generic_name: name, brand_name: '', route, concentration: '', start_count, created_by: author(0), status: 1, created_at: at(-200), updated_at: at(-i - 1),
}));

const line = (drug: Row, i: number, daysAgo: number): Row => {
  const given = daysAgo ? (i * 3 + daysAgo) % 7 : 0;
  const end = Number(drug.start_count) - given;
  return {
    uuid: idOf(`count ${drug.uuid} ${daysAgo}`), filed: true, medication: drug.uuid, medication_name: drug.name, medication_strength: drug.strength, unit: drug.unit, medication_category: drug.category, medication_status: 1, count_date: day(-daysAgo), start_count: drug.start_count, added: 0, given,
    given_by: given ? author(1) : '', wasted: 0, witness: '', end_count: daysAgo ? end : null, expected_end: end, discrepancy: daysAgo ? 0 : null, start_nurse1_initials: 'JB', start_nurse2_initials: 'RS', start_confirmed_at: at(-daysAgo, '07:30'),
    end_nurse1_initials: daysAgo ? 'JB' : '', end_nurse2_initials: daysAgo ? 'RS' : '', end_confirmed_at: daysAgo ? at(-daysAgo, '17:10') : null, locked_at: daysAgo ? at(-daysAgo, '17:15') : null, locked_by: daysAgo ? ME.full_name : null, note: '', created_at: at(-daysAgo, '07:30'), updated_at: at(-daysAgo, '17:15'),
  };
};

const sheets = new Map<string, Row[]>();
const sheet = (date: string | null): Row[] => {
  const wanted = date ?? day(0);
  if (!sheets.has(wanted)) {
    const daysAgo = Math.max(0, times(400, (n) => day(-n)).indexOf(wanted));
    sheets.set(wanted, rowsOf(MEDICATIONS).map((drug, i) => ({ ...line(drug, i, daysAgo), count_date: wanted })));
  }
  return sheets.get(wanted) as Row[];
};
const drugOf = (uuid: string) => rowsOf(MEDICATIONS).find((row) => row.uuid === uuid);

export const inventory: DummyArea = {
  lists: {
    [MEDICATIONS]: { rows: medicationRows, make: () => ({ status: 1, created_by: ME.full_name }) },
    '/api/inventory/medications/:uuid/tracks/': {
      rows: ({ uuid }) => {
        const drug = drugOf(uuid);
        return drug ? times(14, (i) => line(drug, 2, i + 1)) : [];
      },
      date: 'count_date',
    },
    '/api/inventory/medications/:uuid/administrations/': {
      rows: ({ uuid }) => times(5, (i) => ({
        uuid: idOf(`administration ${uuid} ${i}`), given_at: at(-1, `0${8 + (i % 2)}:${15 + i * 7}`), patient_uuid: PATIENTS[i].uuid, patient_name: PATIENTS[i].name, dose: `1 ${drugOf(uuid)?.unit ?? 'dose'}`, given_count: 1, given_by: author(1), wasted: false,
      })),
    },
  },
  handlers: {
    'GET /api/inventory/count-sheet/': ({ query }) => sheet(query.get('date') ?? query.get('count_date')),
    'POST /api/inventory/count-sheet/confirm/': ({ body }) => sheet(String(body.count_date ?? body.date ?? day(0))).map((row) => Object.assign(row, { locked_at: new Date().toISOString(), locked_by: ME.full_name, end_count: row.end_count ?? row.expected_end })),
    'POST /api/inventory/count-sheet/unlock/': ({ body }) => sheet(String(body.count_date ?? body.date ?? day(0))).map((row) => Object.assign(row, { locked_at: null, locked_by: null })),
  },
};
