import dayjs from '../../lib/dayjs';
import { SAMPLE_VOICEMAILS } from '../../features/communication/data/voicemail-data';
import { bookedSlotOf, SAMPLE_ORDERS } from '../../features/schedule/data/procedure-orders-data';
import { SAMPLE_OUTREACH } from '../../features/tasks/data/recall-outreach-data';
import { find, idOf, remember, type Row } from '../fill';
import { rowsOf, type DummyArea, type Handler } from '../server';
import { at, author, day, locationRef, ME, PATIENTS, patientRef, pick, providerRef, PROVIDERS, STAFF, times } from './people';
import { RECALL_TYPES } from './settings';

const TASKS = '/api/tasks/';
const RECALLS = '/api/tasks/recalls/';
const EVENTS = '/api/tasks/:uuid/events/';

const SUBJECTS: [string, string, string][] = [
  ['Call patient about biopsy results', 'result_review', 'high'], ['Obtain prior authorization for infusion', 'prior_authorization', 'high'], ['Refill request — omeprazole', 'prescription', 'medium'], ['Send records to primary care', 'medical_records', 'low'],
  ['Review referral from Lakeside Family Medicine', 'referral', 'medium'], ['Confirm bowel prep instructions', 'clinical', 'medium'], ['Resolve claim denial', 'billing', 'high'], ['Schedule follow-up visit', 'general', 'low'],
];
const userRef = (i: number) => {
  const { uuid, full_name } = pick(STAFF, i);
  return { uuid, full_name, avatar_url: '' };
};
const me = () => userRef(0);

const taskRows = () => times(24, (i): Row => {
  const [subject, task_type, priority] = pick(SUBJECTS, i);
  const status = pick(['open', 'open', 'in_progress', 'completed', 'open', 'open'], i);
  const due = i % 5 === 1 ? -2 : (i % 9) - (status === 'completed' ? 9 : 0);
  return {
    uuid: idOf(`task ${i}`), reference: `T-${1040 - i}`, subject, message: `${subject}. Please update the chart when done.`, task_type, priority, status, display_status: due < 0 && status !== 'completed' ? 'overdue' : status, patient: patientRef(i),
    assigned_to: userRef(i % 3 === 0 ? 0 : i), assigned_role: null, location: locationRef(i), created_by: userRef(i + 2), start_date: day(-i % 7), due_date: day(due), completed_at: status === 'completed' ? at(-1, '14:00') : null, created_at: at(-i, '09:30'), updated_at: at(-i, '09:30'),
  };
});

/** The team the agents' unfinished items go to (Settings > AI Agents): nobody owns the task until one of them takes it. */
const FRONT_DESK = { uuid: idOf('role Front Desk / Scheduler'), name: 'Front Desk / Scheduler' };

/** The patient a voicemail was matched to. A caller the agent matched to no chart has none: the task says who to call back. */
const chartOf = (name?: string) => { const at = PATIENTS.findIndex((row) => `${row.first_name} ${row.last_name}` === name); return at < 0 ? null : at; };

/** Tasks the agents opened before the demo started, so their screens and this list agree. */
const agentRows = (): Row[] => [
  ...SAMPLE_ORDERS.flatMap((order): [string, string, number | null, string][] => (order.task ? [[order.task, 'Procedure scheduling agent', PATIENTS.findIndex((row) => row.mrn === order.mrn), bookedSlotOf(order) ? 'clinical' : 'general']] : [])),
  ...SAMPLE_VOICEMAILS.flatMap((message): [string, string, number | null, string][] => (message.action === 'task' || message.failed ? [[`Call back ${message.name || message.phone}: ${message.reason}`, 'Voicemail agent', chartOf(message.match?.name), 'general']] : [])),
].map(([subject, agent, patient, task_type], n): Row => ({
  uuid: idOf(`agent task ${n}`), reference: `T-${1041 + n}`, subject, message: `${subject}. Opened by the ${agent.toLowerCase()}.`, task_type, priority: 'medium', status: 'open', display_status: 'open', patient: patient === null ? null : patientRef(patient),
  assigned_to: null, assigned_role: FRONT_DESK, location: locationRef(0), created_by: { uuid: idOf(agent), full_name: agent, avatar_url: '' }, start_date: day(0), due_date: day(1), completed_at: null, created_at: at(0, '07:30'), updated_at: at(0, '07:30'),
}));

/** The recall outreach agent's overdue list (`features/tasks/data/recall-outreach-data.ts`), so the table and the agent agree. */
const overdueRows = () => SAMPLE_OUTREACH.flatMap((sample) => sample.recalls.map((recall, n): Row => {
  const patient = PATIENTS.findIndex((row) => row.mrn === sample.mrn);
  // The automatic notice goes out 30 days before the due date.
  const contacted = sample.noEmail ? null : at(-recall.overdue - 30);
  return {
    uuid: idOf(`recall ${recall.ref}`), reference: recall.ref, patient: { ...patientRef(patient), email: PATIENTS[patient].email }, recall_type: RECALL_TYPES.find(({ name }) => name === recall.type), provider: providerRef(PROVIDERS.findIndex(({ name }) => name === recall.provider)),
    location: locationRef(n), due_date: day(-recall.overdue), note: '', status: 'pending', display_status: 'overdue', last_contacted_at: contacted, last_contacted_via: contacted ? 'email' : '', created_by: me(), created_at: at(-recall.overdue - 180), updated_at: at(-recall.overdue - 30),
  };
}));
/** Patients of the recalls that are not overdue: none of the agent's. */
const LATER_PATIENTS = [9, 10, 11, 12, 2, 4, 5, 6, 15, 16, 17];
const recallRows = () => [...overdueRows(), ...times(11, (n): Row => {
  const i = n + 3;
  const type = pick(RECALL_TYPES, i);
  const due = i * 9 - 27;
  return {
    uuid: idOf(`recall ${i}`), reference: `R-${520 - i}`, patient: { ...patientRef(LATER_PATIENTS[n]), email: 'patient@example.com' }, recall_type: type, provider: providerRef(i), location: locationRef(i), due_date: day(due), note: i % 3 ? '' : 'Patient prefers a phone call.', status: i % 6 === 5 ? 'letter_sent' : 'pending',
    display_status: i % 6 === 5 ? 'letter_sent' : due < 30 ? 'due' : 'upcoming', last_contacted_at: i % 6 === 5 ? at(-4) : null, last_contacted_via: i % 6 === 5 ? 'Letter' : '', created_by: me(), created_at: at(-i * 5 - 1), updated_at: at(-i),
  };
})];

/** Today's shift began at eight, or two hours ago when the clinic's clock is not that far yet. */
const startedToday = (i: number) => {
  const started = [at(0, `08:0${i}`), dayjs().subtract(2, 'hour').toISOString()].sort()[0];
  return started < at(0, '00:00') ? at(0, '00:00') : started;
};
const shiftRows = () => times(20, (d): Row[] => (STAFF.map((person, i): Row => {
  const isOpen = d === 0;
  return {
    uuid: idOf(`shift ${d} ${i}`), clock_in: isOpen ? startedToday(i) : at(-d, `08:0${i}`), clock_out: isOpen ? null : at(-d, `16:3${i}`), notes: '', source: 'clock', shift_type: 'regular', employee: { uuid: person.uuid, full_name: person.full_name, role: person.role, is_provider: false },
    breaks: isOpen ? [] : [{ uuid: idOf(`break ${d} ${i}`), start: at(-d, '12:00'), end: at(-d, '12:30') }], created_by_name: person.full_name, created_at: at(-d, '08:00'), corrections: [],
  };
}))).flat().filter((row) => ![0, 6].includes(dayjs(String(row.clock_in)).day()));

const TIMECLOCK = '/api/timeclock/shifts/';
const mine = (row: Row) => (row.employee as Row).uuid === ME.uuid;
const openShift = () => rowsOf(TIMECLOCK).find((row) => mine(row) && !row.clock_out);
const now = () => new Date().toISOString();

const move = (status: string, extra: () => Row = () => ({})): Handler => ({ params, body }) => {
  const task = rowsOf(TASKS).find((row) => row.uuid === params.uuid) ?? {};
  rowsOf(EVENTS, params).push({ uuid: idOf(`event ${now()}`), kind: { in_progress: 'started', open: 'reopened' }[status] ?? status, detail: '', note: body.note ?? body.reason ?? '', actor: me(), created_at: now() });
  return Object.assign(task, { status, display_status: status, updated_at: now(), ...extra() });
};

export const tasks: DummyArea = {
  lists: {
    [TASKS]: {
      rows: () => [...agentRows(), ...taskRows()],
      match: (row, name, values) => {
        if (name === 'mine') return (row.assigned_to as Row | null)?.uuid === ME.uuid;
        if (name === 'sent_by_me') return (row.created_by as Row).uuid === ME.uuid;
        if (name === 'status') return values.includes(String(row.display_status)) || values.includes(String(row.status));
        return undefined;
      },
    },
    [RECALLS]: { rows: recallRows, match: (row, name, values) => (name === 'status' ? values.includes(String(row.display_status)) : undefined), make: () => ({ reference: `R-${600 + rowsOf(RECALLS).length}`, status: 'pending', display_status: 'upcoming', created_by: me() }) },
    [EVENTS]: { rows: ({ uuid }) => [{ uuid: idOf(`event ${uuid}`), kind: 'created', detail: '', note: '', actor: me(), created_at: at(-3) }] },
    [TIMECLOCK]: { rows: shiftRows },
    '/api/timeclock/exceptions/': {
      rows: () => times(6, (i) => ({
        uuid: idOf(`exception ${i}`), kind: pick(['missed_clock_out', 'long_shift', 'edited_entry'], i), status: i > 3 ? 'resolved' : 'open', employee: { uuid: STAFF[i].uuid, full_name: STAFF[i].full_name, role: STAFF[i].role }, started_at: at(-i - 1, '08:00'), ended_at: at(-i - 1, '19:30'),
        detail: pick(['No clock-out recorded', 'Shift ran over ten hours', 'Entry changed by a manager'], i), created_at: at(-i - 1, '20:00'), resolved_by_name: i > 3 ? author(0) : '', resolved_at: i > 3 ? at(-i) : null,
      })),
    },
  },
  handlers: {
    'POST /api/tasks/': ({ body }) => {
      const recipients = (body.recipients ?? [{}]) as { user?: string; role?: string }[];
      const made = recipients.map((to, i): Row => ({
        ...body, uuid: idOf(`new task ${Date.now()} ${i}`), reference: `T-${1041 + rowsOf(TASKS).length + i}`, status: 'open', display_status: 'open', patient: body.patient ? find(body.patient) : null, assigned_to: to.user ? find(to.user) : null,
        assigned_role: to.role ? { uuid: to.role, name: rowsOf('/api/settings/practice/roles/').find((r) => r.uuid === to.role)?.name } : null, created_by: me(), created_at: now(), updated_at: now(),
      }));
      rowsOf(TASKS).unshift(...remember(made));
      return made;
    },
    'GET /api/tasks/summary/': () => {
      const open = rowsOf(TASKS).filter((row) => !['completed', 'cancelled'].includes(String(row.status)));
      const own = open.filter((row) => (row.assigned_to as Row | null)?.uuid === ME.uuid);
      const overdue = (rows: Row[]) => rows.filter((row) => row.display_status === 'overdue').length;
      const recalls = (status: string) => rowsOf(RECALLS).filter((row) => row.display_status === status).length;
      return { scope: 'practice', my_open: own.length, my_overdue: overdue(own), unowned_for_my_role: 0, all_open: open.length, all_overdue: overdue(open), by_type: {}, recalls_overdue: recalls('overdue'), recalls_due: recalls('due') };
    },
    'POST /api/tasks/:uuid/start/': move('in_progress'),
    'POST /api/tasks/:uuid/claim/': move('in_progress', () => ({ assigned_to: me() })),
    'POST /api/tasks/:uuid/complete/': move('completed', () => ({ completed_at: now() })),
    'POST /api/tasks/:uuid/cancel/': move('cancelled'),
    'POST /api/tasks/:uuid/reopen/': move('open', () => ({ completed_at: null })),
    'POST /api/tasks/:uuid/comments/': ({ params, body }) => {
      const event = { uuid: idOf(`comment ${now()}`), kind: 'comment', detail: '', note: body.note ?? body.message ?? body.text ?? '', actor: me(), created_at: now() };
      rowsOf(EVENTS, params).push(event);
      return event;
    },
    'GET /api/timeclock/exceptions/patterns/': () => [{ employee: { uuid: STAFF[1].uuid, full_name: STAFF[1].full_name }, missed_punches: 3, long_shifts: 1, no_activity: 0, repeated: ['missed_punches'] }],
    /** One's own shifts unless another employee, or everyone, is asked for. */
    'GET /api/timeclock/shifts/': ({ query }) => {
      const [since, until, user] = [query.get('since'), query.get('until'), query.get('user') ?? ME.uuid];
      return rowsOf(TIMECLOCK).filter((row) => (user === 'all' || (row.employee as Row).uuid === user)
        && (!since || String(row.clock_in) >= new Date(since).toISOString())
        && (!until || String(row.clock_in) < new Date(until).toISOString()));
    },
    'POST /api/timeclock/shifts/clock-in/': ({ body }) => {
      const shift: Row = { uuid: idOf(`shift ${now()}`), clock_in: now(), clock_out: null, notes: body.notes ?? '', breaks: [], source: 'clock', employee: { uuid: ME.uuid, full_name: ME.full_name, role: ME.role }, created_at: now() };
      rowsOf(TIMECLOCK).unshift(shift);
      return shift;
    },
    'POST /api/timeclock/shifts/clock-out/': () => Object.assign(openShift() ?? {}, { clock_out: now() }),
    'POST /api/timeclock/shifts/break/start/': () => {
      const shift = openShift() ?? {};
      return Object.assign(shift, { breaks: [...(shift.breaks as Row[] ?? []), { uuid: idOf(`break ${now()}`), start: now(), end: null }] });
    },
    'POST /api/timeclock/shifts/break/end/': () => {
      const shift = openShift() ?? {};
      return Object.assign(shift, { breaks: (shift.breaks as Row[] ?? []).map((b) => (b.end ? b : { ...b, end: now() })) });
    },
  },
};
