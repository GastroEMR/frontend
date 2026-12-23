import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { at, author, ME, patientRef, pick, times } from './people';

const SENDERS = ['Lakeside Family Medicine', 'Hillcrest Primary Care', 'Valley Internal Medicine', 'Demo Imaging Group'];
const FAX = '/api/referrals/fax/inbound-documents/';
const MAIL = '/api/referrals/mail/inbound/';
const read = (value: string) => ({ value, confidence: 0.96 });

/** The patient on a referral: filed to a chart, turned away, or still only what the scan read. */
const entry = (kind: string, i: number): Row => {
  const patient = patientRef(i + 6);
  const isFiled = i % 4 === 1;
  const isRejected = i % 4 === 3;
  return {
    uuid: idOf(`${kind} entry ${i}`), position: 1, first_page: 1, last_page: 3, patient: isFiled ? patient.uuid : null, patient_name: isFiled ? patient.name : '', patient_mrn: isFiled ? patient.mrn : '', linked_by_name: isFiled ? author(2) : '',
    rejection_reason: isRejected ? 'Out of service area' : '', rejected_by_name: isRejected ? author(2) : '', rejected_at: isRejected ? at(-i, '13:00') : null,
    extracted: { fields: { firstName: read(String(patient.first_name)), lastName: read(String(patient.last_name)), dob: read(String(patient.dob)), phone: read(String(patient.phone)), reason: read('Evaluation for colonoscopy') }, documents: ['Referral letter', 'Office notes'], urgent: i % 5 === 0 },
  };
};
const state = (i: number) => pick(['new', 'converted', 'new', 'rejected'], i);

const faxRows = () => times(16, (i): Row => ({
  uuid: idOf(`fax ${i}`), srfax_fax_id: `DEMO-${7000 + i}`, sender_fax_number: `(555) 555-05${10 + i}`, recipient_fax_number: '(555) 555-0101', subject: `Referral from ${pick(SENDERS, i)}`, received_at: at(-Math.floor(i / 2), i % 2 ? '14:12' : '09:36'), original_file_name: `referral-${String(i + 1).padStart(3, '0')}.pdf`,
  content_type: 'application/pdf', size_bytes: 240_000 + i * 9000, page_count: 3, status: i === 9 ? 'FAILED' : 'COMPLETED', failure_reason: i === 9 ? 'The fax could not be fetched.' : '', patients: i === 9 ? [] : [entry('fax', i)], outgoing: [], is_read: i > 3, read_at: i > 3 ? at(-1) : null,
  ocr_status: 'DONE', ocr_completed_at: at(-Math.floor(i / 2), '14:20'), created_at: at(-Math.floor(i / 2)), updated_at: at(-Math.floor(i / 2)), state: i === 9 ? 'failed' : state(i),
}));
const mailRows = () => times(8, (i): Row => ({
  uuid: idOf(`mail ${i}`), from_email: `referrals${i + 1}@example.com`, from_name: pick(SENDERS, i), to_email: 'office@example.com', subject: pick(['New patient referral', 'Records request', 'Referral — screening colonoscopy'], i), text: 'Please see the attached referral and office notes. Call us with any questions.', received_at: at(-i, '10:24'),
  attachments: [{ index: 0, name: 'referral.pdf', content_type: 'application/pdf', size_bytes: 210_000 }], patients: [entry('mail', i)], outgoing: [], is_read: i > 1, ocr_status: 'DONE', created_at: at(-i), updated_at: at(-i), state: state(i),
}));

const matchInbox = (row: Row, name: string, values: string[]) => {
  const isOpen = (row.patients as Row[]).some((p) => !p.patient && !p.rejected_at);
  if (name === 'unread') return !row.is_read;
  if (name === 'unassigned') return isOpen;
  if (name === 'received_from') return String(row.received_at) >= values[0];
  if (name === 'received_to') return String(row.received_at).slice(0, 10) <= values[0].slice(0, 10);
  return undefined;
};

export const referrals: DummyArea = {
  lists: {
    [FAX]: { rows: faxRows, match: matchInbox },
    [MAIL]: { rows: mailRows, match: matchInbox },
    '/api/referrals/fax/outbound/': {
      rows: () => times(9, (i) => ({
        uuid: idOf(`sent fax ${i}`), kind: 'SEND', to_number: `(555) 555-05${20 + i}`, recipient_name: pick(SENDERS, i), note: 'Visit summary attached.', reference: `DOC-${310 + i}`, file_names: ['visit-summary.pdf'], page_count: 2, size_bytes: 120_000, has_document: true, status: i === 4 ? 'FAILED' : 'SENT', error: i === 4 ? 'No answer' : '',
        sent_at: at(-i, '15:30'), sent_by_name: author(i), created_at: at(-i, '15:30'), patient_names: [patientRef(i).name],
      })),
      make: () => ({ status: 'SENT', sent_at: new Date().toISOString(), sent_by_name: ME.full_name }),
    },
    '/api/referrals/mail/outbound/': {
      rows: () => times(5, (i) => ({ uuid: idOf(`sent mail ${i}`), kind: 'SEND', to_emails: [`clinic${i + 1}@example.com`], cc_emails: [], subject: 'Consultation summary', body: 'Please find the consultation summary attached.', attachments: [], status: 'SENT', sent_at: at(-i, '12:10'), sent_by_name: author(i), created_at: at(-i, '12:10') })),
      make: () => ({ status: 'SENT', sent_at: new Date().toISOString(), sent_by_name: ME.full_name }),
    },
  },
  handlers: {
    'GET /api/referrals/fax/outbound/sender/': () => ({ configured: true, sender_email: 'office@example.com', caller_id: '(555) 555-0101', max_file_size_mb: 20 }),
    'POST /api/referrals/fax/inbound-documents/:faxUuid/read/': ({ params }) => Object.assign(rowsOf(FAX).find((row) => row.uuid === params.faxUuid) ?? {}, { is_read: true }),
    'POST /api/referrals/mail/inbound/:emailUuid/read/': ({ params }) => Object.assign(rowsOf(MAIL).find((row) => row.uuid === params.emailUuid) ?? {}, { is_read: true }),
  },
};
