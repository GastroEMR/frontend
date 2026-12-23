import { find, idOf, type Row } from '../fill';
import { rowsOf, type DummyArea, type DummyRequest } from '../server';
import { at, ME, PATIENTS, pick, PROVIDERS, STAFF, times } from './people';

const CHATS = '/api/chat/conversations/';
const MESSAGES = '/api/chat/conversations/:uuid/messages/';
const now = () => new Date().toISOString();

const participant = (person: Row): Row => {
  const isPatient = PATIENTS.includes(person);
  const isProvider = PROVIDERS.includes(person);
  return {
    uuid: person.uuid, person_type: isPatient ? 'PATIENT' : isProvider ? 'PROVIDER' : 'STAFF', job_role: isPatient ? null : { name: isProvider ? 'Physician' : person.role }, person: { uuid: person.uuid, name: person.full_name, avatar_url: '' },
    patient_uuid: isPatient ? person.uuid : null, phone: person.phone ?? null, email: person.email ?? null, mrn: person.mrn ?? null, dob: person.dob ?? null,
  };
};
const recipient = (person: Row): Row => ({ id: person.uuid, name: person.full_name, audience: PATIENTS.includes(person) ? 'patients' : 'clinicians', email: person.email, avatar_url: '' });

const LINES = [
  'Hi, I have a question about my prep instructions.', 'Of course — which part can I help with?', 'Can I take my blood pressure medicine that morning?', 'Yes, with a small sip of water. Please hold any diabetes medicine until after the procedure.', 'Thank you, that helps!',
];

const direct = (person: Row, i: number): Row => ({
  id: idOf(`chat ${person.uuid}`), uuid: idOf(`chat ${person.uuid}`), conversation_type: 'DIRECT', participant: participant(person), participants: [participant(ME), participant(person)], last_message_preview: LINES[4], last_message_at: at(-i, '11:42'), participant_count: 2,
  unread_count: i % 4 === 0 ? 2 : 0, has_urgent: i === 0, is_owner: true, created_at: at(-20 - i), updated_at: at(-i, '11:42'),
});
const group = (subject: string, i: number): Row => ({
  id: idOf(`group ${subject}`), uuid: idOf(`group ${subject}`), conversation_type: 'GROUP', group_type: 'STAFF', subject, participants: [ME, ...STAFF.slice(1, 4), PROVIDERS[i]].map(participant), participant_count: 5, last_message_preview: 'Room 2 is ready.', last_message_at: at(-i, '10:05'),
  unread_count: i ? 0 : 1, is_owner: true, created_at: at(-60), updated_at: at(-i, '10:05'),
});
const conversations = () => [...PATIENTS.slice(0, 6).map(direct), ...[...PROVIDERS.slice(0, 2), ...STAFF.slice(1, 4)].map((p, i) => direct(p, i + 1)), ...['Endoscopy team', 'Front desk'].map(group)];

const conversation = (uuid: string) => rowsOf(CHATS).find((row) => row.id === uuid);

export const messagesOf = (id: string, other: Row, day: number, isMine: (i: number) => boolean = (i) => i % 2 === 1): Row[] => times(LINES.length, (i) => ({
  id: idOf(`message ${id} ${i}`), conversation_id: id, body: LINES[i], is_urgent: false, sender_participant_id: isMine(i) ? ME.uuid : other.uuid, sender_name: isMine(i) ? ME.full_name : other.full_name, sender_role: null, author: isMine(i) ? 'You' : other.full_name,
  is_mine: isMine(i), read_count: 1, delivered_count: 1, status: 'READ', created_at: at(-day, `11:3${i}`), updated_at: at(-day, `11:3${i}`),
}));

const messageRows = ({ uuid }: Record<string, string>): Row[] => {
  const chat = conversation(uuid);
  const people = (chat?.participants ?? []) as Row[];
  const other = people.find((p) => p.uuid !== ME.uuid);
  if (!chat || !other || !chat.last_message_at) return [];
  return messagesOf(uuid, find(other.uuid) ?? ME, 0).map((message) => ({ ...message, created_at: chat.last_message_at }));
};

const send = ({ params, body }: DummyRequest) => {
  const message: Row = {
    id: idOf(`sent ${now()}`), conversation_id: params.uuid, body: body.body ?? '', is_urgent: Boolean(body.is_urgent), sender_participant_id: ME.uuid, sender_name: ME.full_name, author: 'You', is_mine: true, status: 'SENT', created_at: now(), updated_at: now(),
  };
  rowsOf(MESSAGES, params).push(message);
  Object.assign(conversation(params.uuid) ?? {}, { last_message_preview: message.body, last_message_at: message.created_at });
  return message;
};
const start = (extra: (people: Row[]) => Row) => ({ body }: DummyRequest) => {
  const wanted = Object.values(body).flat().filter((v) => find(v)).map((v) => find(v) as Row);
  const existing = wanted.length === 1 && !body.subject ? rowsOf(CHATS).find((row) => row.conversation_type === 'DIRECT' && (row.participant as Row).uuid === wanted[0].uuid) : undefined;
  if (existing) return existing;
  const id = idOf(`chat ${now()}`);
  const chat: Row = { id, uuid: id, participants: [ME, ...wanted].map(participant), participant_count: wanted.length + 1, is_owner: true, last_message_at: null, created_at: now(), updated_at: now(), ...extra(wanted) };
  rowsOf(CHATS).unshift(chat);
  return chat;
};

const NOTICES: [string, string, string][] = [
  ['patient_checked_in', 'Patient checked in', 'has arrived for an 11:30 visit.'], ['task_assigned', 'New task assigned to you', 'Call patient about biopsy results.'], ['document_uploaded', 'Document uploaded', 'uploaded an insurance card.'],
  ['lead_registered', 'New lead', 'A new patient registered online.'], ['report_ready_to_sign', 'Report ready to sign', 'Colonoscopy report is waiting for a signature.'],
];
const NOTIFICATIONS = '/api/notifications/';
export const notices = (count: number) => times(count, (i): Row => {
  const [kind, title, body] = pick(NOTICES, i);
  return { uuid: idOf(`notice ${i}`), kind, title, body: i % 2 ? body : `${pick(PATIENTS, i).name} ${body}`, data: {}, read_at: i < 3 ? null : at(-i), created_at: at(-Math.floor(i / 3), `${String(15 - (i % 6)).padStart(2, '0')}:20`) };
});

export const chat: DummyArea = {
  lists: {
    [CHATS]: {
      rows: conversations,
      match: (row, name, values) => {
        if (name === 'unread') return Number(row.unread_count) > 0;
        if (name === 'urgent') return Boolean(row.has_urgent);
        if (name === 'audience') return (row.participant as Row | undefined)?.person_type === 'PATIENT' === (values[0] === 'patients');
        return undefined;
      },
    },
    [MESSAGES]: { rows: messageRows },
    [NOTIFICATIONS]: { rows: () => notices(12), match: (row, name) => (name === 'unread' ? !row.read_at : undefined) },
  },
  handlers: {
    'GET /api/message/recipients/': ({ query }) => {
      const audience = query.get('audience');
      const search = query.get('search')?.toLowerCase() ?? '';
      const people = audience === 'patients' ? PATIENTS : audience ? [...PROVIDERS, ...STAFF.slice(1)] : [...PROVIDERS, ...STAFF.slice(1), ...PATIENTS];
      return people.map(recipient).filter((r) => String(r.name).toLowerCase().includes(search));
    },
    'GET /api/chat/conversations/:uuid/': ({ params }) => ({ ...conversation(params.uuid), messages: rowsOf(MESSAGES, params), has_more: false }),
    'GET /api/chat/conversations/:uuid/messages/': ({ params }) => ({ results: rowsOf(MESSAGES, params), has_more: false, next_before: null }),
    'POST /api/chat/conversations/:uuid/messages/': send,
    'POST /api/chat/conversations/:uuid/read/': ({ params }) => Object.assign(conversation(params.uuid) ?? {}, { unread_count: 0, has_urgent: false }),
    'POST /api/chat/conversations/': start((people) => ({ conversation_type: 'DIRECT', participant: people[0] ? participant(people[0]) : null })),
    'POST /api/chat/groups/': (request) => start(() => ({ conversation_type: 'GROUP', group_type: 'STAFF', subject: request.body.subject ?? request.body.name ?? 'New group' }))(request),
    'POST /api/notifications/read/': () => {
      rowsOf(NOTIFICATIONS).forEach((row) => { row.read_at = row.read_at ?? now(); });
    },
  },
};
