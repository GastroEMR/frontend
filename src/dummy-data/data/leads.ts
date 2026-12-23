import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { at, author, patientRef, pick } from './people';

const NAMES = ['Julian Hart', 'Monica Reyes', 'Dennis Walsh', 'Farah Aziz', 'Trevor Lindgren', 'Paula Simmons', 'Kenji Mori', 'Angela Dubois', 'Curtis Boyd', 'Leila Nasser', 'Warren Pike', 'Simone Archer'];

const leadRows = () => NAMES.map((name, i): Row => {
  const [first_name, last_name] = name.split(' ');
  const status = pick(['new', 'new', 'draft', 'converted', 'new', 'rejected'], i);
  const patient = patientRef(i);
  return {
    uuid: idOf(`lead ${name}`), first_name, last_name, dob: `19${60 + i * 2}-0${(i % 9) + 1}-1${i % 9}`, phone: `(555) 555-08${10 + i}`,
    email: `${first_name}.${last_name}@example.com`.toLowerCase(), status, created_at: at(-i, '11:20'), updated_at: at(-i, '11:20'),
    rejection: status === 'rejected' ? { reason: 'Out of service area', note: '', by: author(2), at: at(-i + 1) } : null,
    conversion: status === 'converted' ? { patient_uuid: patient.uuid, patient_name: patient.name, mrn: patient.mrn, by: author(2), at: at(-i + 1) } : null,
    draft: null,
  };
});

const LEADS = '/api/leads/';
const setLead = (uuid: string, change: Row) => Object.assign(rowsOf(LEADS).find((row) => row.uuid === uuid) ?? {}, change);

export const leads: DummyArea = {
  lists: { [LEADS]: { rows: leadRows, date: 'created_at' } },
  handlers: {
    'GET /api/leads/open-count/': () => ({ count: rowsOf(LEADS).filter((row) => row.status === 'new').length }),
    'POST /api/leads/:uuid/reject/': ({ params, body }) => setLead(params.uuid, { status: 'rejected', rejection: { ...body, by: author(0), at: new Date().toISOString() } }),
    'POST /api/leads/:uuid/reopen/': ({ params }) => setLead(params.uuid, { status: 'new', rejection: null }),
  },
};
