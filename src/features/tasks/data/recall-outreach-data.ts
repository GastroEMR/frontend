/**
 * The Recall Outreach Agent as a design: the overdue recalls of one sample week and the missed visits that still have
 * no new time, whom the agent would contact, and how each patient would have answered. No agent exists behind it, so it shows only on the dummy data
 * (`dummy-data/data/tasks.ts` lists the same recalls) and is dropped from every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDateTime, TIME_FORMAT } from '../../../lib/formatters';
import { COVERAGE_DAY } from '../../schedule/data/coverage-run-data';

export type OutreachStatus = 'sent' | 'waiting' | 'person' | 'call' | 'booked' | 'out' | 'closed' | 'halted';

/** One overdue recall. `type` is a recall type and `provider` a provider of the dummy data, by name. */
export interface OutreachRecall {
  ref: string;
  type: string;
  provider: string;
  /** Days before today. */
  overdue: number;
}

/** Something that happened, `day` days after the approval. No `time`: at the moment of the approval. */
export interface OutreachEvent {
  day: number;
  time?: string;
  text: string;
  step?: 'First text' | 'Second text' | 'Call';
  /** The day it shows from, when the demo stops earlier on the same day. */
  from?: number;
}

/** Where the patient stands from this day on. */
export interface OutreachStage {
  from: number;
  status: OutreachStatus;
  latest: string;
  title: string;
  text: string;
}

/** A visit the patient did not come to and has not booked again. `visit` is an appointment type of the dummy data, by name. */
export interface MissedVisit {
  visit: string;
  provider: string;
  /** Days before today. */
  daysAgo: number;
  /** A missed procedure is a call from a person, never a message: the prep may have gone wrong or the patient may be unwell. */
  procedure?: boolean;
  /** The visit before this one was missed too. A second miss in a row is also a call: another message has already not worked. */
  again?: boolean;
}

/** A missed visit older than this many days is not chased any more. */
export const MISSED_MAX_DAYS = 90;
/** One text message. A longer text is split by the phone company, and the parts can arrive out of order. */
export const TEXT_LIMIT = 160;

/** What the list's "Due for" filter calls the missed visits. */
export const MISSED = 'Missed visits';

/** The patient's primary care provider, as the chart has it. */
export interface Pcp { name: string; fax: string }

export interface OutreachPatient {
  id: string;
  mrn: string;
  name: string;
  /** Nina Sorensen, whose fax still waits: when in the days after it this sample is. Shown under the name. */
  later?: string;
  recalls: OutreachRecall[];
  /** On the list for a missed visit, with or without an overdue recall. Either way it is one row and one message. */
  missed?: MissedVisit;
  /** The first text did not arrive, so the front desk calls. */
  undelivered?: boolean;
  /** Gets the recall notice by fax when the patient is texted. None on file: no fax. */
  pcp?: Pcp;
  /** Why the agent does not contact this patient. `booked`: the recall can be closed right here. */
  leftOut?: { why: string; booked?: boolean };
  events: OutreachEvent[];
  stages: OutreachStage[];
  /** What the patient wrote. Shown to the nurse, never answered by the agent. */
  quote?: string;
}

/** The three days the demo can show, as days after the approval. */
export const SAMPLE_DAYS = [0, 8, 15] as const;
/** Days between the two texts. Suggested default, the practice sets it. */
export const SECOND_TEXT_DAY = 7;
export const TEXT_GAPS = [3, 7, 14] as const;
export const CALL_DAY = 14;

export const shownDay = (offset: number) => dayjs().add(offset, 'day').format(DATE_FORMAT);
/** The list was built yesterday, so it is there at any hour of the demo. */
export const LIST_BUILT = shownDay(-1);

/** The first weekday on or after a day: nobody books or calls at the weekend. */
const weekday = (offset: number) => [0, 1, 2].map((n) => offset + n).find((n) => ![0, 6].includes(dayjs().add(n, 'day').day())) ?? offset;

export const eventTime = ({ day, time }: OutreachEvent, approvedAt: string) =>
  (time ? `${shownDay(day)} ${dayjs(`2000-01-01T${time}`).format(TIME_FORMAT)}` : formatDateTime(approvedAt));

const POLYP = 'Colonoscopy — polyp surveillance';
const AVERAGE = 'Colonoscopy — average risk';
const BARRETT = 'EGD — Barrett’s surveillance';
const IBD = 'IBD follow-up';
const LIVER = 'Liver elastography';
const [BENNETT, REED, NAIR] = ['Olivia Bennett, MD', 'Marcus Reed, MD', 'Priya Nair, MD'];

const MARSH: Pcp = { name: 'Dr. Helen Marsh', fax: '(555) 555-0171' };
const DUNN: Pcp = { name: 'Dr. Robert Dunn', fax: '(555) 555-0172' };
const COLE: Pcp = { name: 'Dr. Anita Cole', fax: '(555) 555-0173' };

const FIRST: OutreachEvent = { day: 0, text: 'Recall notice texted to the patient', step: 'First text' };
const SECOND: OutreachEvent = { day: SECOND_TEXT_DAY, time: '09:00', text: 'Recall notice texted a second time', step: 'Second text' };
const SENT: OutreachStage = {
  from: 0, status: 'sent', latest: 'Recall notice texted', title: 'Recall notice texted.', text: `If the patient has not booked, the recall notice is texted a second time on ${shownDay(SECOND_TEXT_DAY)}.`,
};
const CLOSED = 'Agent closed the recall. No more messages';

/** Someone booked by staff: the two lines of history and the stage they lead to. */
const booking = (day: number, time: string, visit: number, who: string, text: string, step?: 'Call'): { events: OutreachEvent[]; stage: OutreachStage } => ({
  events: [{ day, time, text: `${who} booked a visit for ${shownDay(visit)}`, step }, { day, time, text: CLOSED }],
  stage: { from: day, status: 'booked', latest: `Visit on ${shownDay(visit)}`, title: `Booked for ${shownDay(visit)}.`, text },
});

const nadia = booking(weekday(8), '08:40', weekday(12), 'Nurse called the patient and', 'A nurse called the patient. The recall is closed.', 'Call');
const henry = booking(weekday(12), '10:15', weekday(29), 'Front desk called and', 'The recall is closed.', 'Call');
const george = booking(weekday(1), '11:20', weekday(21), 'Front desk', 'The recall is closed and the second text was not sent.');
const edward = booking(weekday(3), '14:40', weekday(27), 'Front desk', 'The recall is closed and the second text was not sent.');
const aisha = booking(weekday(SECOND_TEXT_DAY), '15:10', weekday(19), 'Front desk', 'The recall is closed. No call is needed.');
const nina = booking(weekday(9), '11:05', weekday(20), 'Front desk', 'The recall is closed. No call is needed.');

export const SAMPLE_OUTREACH: OutreachPatient[] = [
  {
    id: 'henry', mrn: '10262', name: 'Henry Castellano', undelivered: true, pcp: MARSH, recalls: [{ ref: 'R-471', type: POLYP, provider: BENNETT, overdue: 146 }],
    events: [FIRST, { day: 0, text: 'Text not delivered. The number on file may be a landline' }, { day: 0, text: 'Call task created for the front desk' }, ...henry.events],
    stages: [
      { from: 0, status: 'call', latest: 'Text not delivered', title: 'The text was not delivered, so someone needs to call.', text: 'Call (555) 555-0113 and ask for a mobile number. The agent will not text this number again.' },
      henry.stage,
    ],
  },
  {
    id: 'nadia', mrn: '10367', name: 'Nadia Petrov', pcp: DUNN, recalls: [{ ref: 'R-474', type: POLYP, provider: BENNETT, overdue: 124 }],
    quote: 'I was going to call this week. I have noticed some bleeding since Tuesday. Should I wait for the appointment?',
    events: [
      FIRST, SECOND, { day: 8, time: '08:15', text: 'Patient replied to the text' }, { day: 8, time: '08:15', text: 'Agent stopped all messages and created a nurse task' },
      ...nadia.events.map((event) => ({ ...event, from: 9 })),
    ],
    stages: [
      SENT,
      { from: 8, status: 'person', latest: `Replied to the text on ${shownDay(8)}`, title: 'The patient wrote back. A nurse needs to answer.', text: 'The agent did not answer and has stopped all messages to this patient. The nurse task is due by 09:15 AM. After that, an administrator is alerted.' },
      { ...nadia.stage, from: 9 },
    ],
  },
  {
    id: 'george', mrn: '10332', name: 'George Pemberton', pcp: MARSH, recalls: [{ ref: 'R-479', type: POLYP, provider: BENNETT, overdue: 100 }],
    events: [FIRST, ...george.events], stages: [SENT, george.stage],
  },
  {
    id: 'lucille', mrn: '10297', name: 'Lucille Abernathy', recalls: [{ ref: 'R-483', type: LIVER, provider: NAIR, overdue: 86 }],
    leftOut: { why: 'No mobile number on file' }, events: [], stages: [],
  },
  {
    id: 'edward', mrn: '10402', name: 'Edward Callahan', recalls: [{ ref: 'R-486', type: BARRETT, provider: REED, overdue: 82 }],
    events: [FIRST, ...edward.events], stages: [SENT, edward.stage],
  },
  {
    id: 'daniel', mrn: '10248', name: 'Daniel Okafor', recalls: [{ ref: 'R-490', type: POLYP, provider: BENNETT, overdue: 68 }],
    // The insurance agent's sample visit.
    leftOut: { why: `Visit already booked for ${COVERAGE_DAY.format(DATE_FORMAT)}`, booked: true }, events: [], stages: [],
  },
  {
    id: 'samuel', mrn: '10374', name: 'Samuel Whitaker', recalls: [{ ref: 'R-493', type: AVERAGE, provider: REED, overdue: 61 }],
    leftOut: { why: 'Declined recall notices' }, events: [], stages: [],
  },
  {
    id: 'isaac', mrn: '10290', name: 'Isaac Thornton', pcp: COLE,
    recalls: [{ ref: 'R-497', type: BARRETT, provider: REED, overdue: 48 }, { ref: 'R-498', type: AVERAGE, provider: REED, overdue: 48 }],
    events: [FIRST, SECOND, { day: CALL_DAY, time: '09:00', text: 'No booking after two texts. Call task created for the front desk', step: 'Call' }],
    stages: [
      SENT,
      { from: SECOND_TEXT_DAY, status: 'waiting', latest: `Texted a second time on ${shownDay(SECOND_TEXT_DAY)}`, title: 'No booking yet.', text: `If the patient has not booked by ${shownDay(CALL_DAY)}, the agent creates a call task for the front desk. The two recalls share one text.` },
      { from: CALL_DAY, status: 'call', latest: 'No booking after two texts', title: 'Two texts and no booking, so someone needs to call.', text: 'Call (555) 555-0117. The two recalls can be booked in one call.' },
    ],
  },
  {
    id: 'aisha', mrn: '10339', name: 'Aisha Rahman', pcp: DUNN, recalls: [{ ref: 'R-502', type: IBD, provider: BENNETT, overdue: 35 }],
    missed: { visit: 'Follow-up visit', provider: BENNETT, daysAgo: 9 },
    events: [FIRST, SECOND, ...aisha.events], stages: [SENT, aisha.stage],
  },
  {
    id: 'rosa', mrn: '10381', name: 'Rosa Delgado', recalls: [{ ref: 'R-505', type: AVERAGE, provider: REED, overdue: 29 }],
    leftOut: { why: 'Already had 3 messages in the last 30 days' }, events: [], stages: [],
  },
  {
    id: 'yuki', mrn: '10395', name: 'Yuki Tanaka', pcp: COLE, recalls: [{ ref: 'R-508', type: IBD, provider: BENNETT, overdue: 22 }],
    events: [FIRST, { day: 3, time: '18:32', text: 'Patient replied STOP to the text' }, { day: 3, time: '18:32', text: 'Agent stopped all recall notices to this patient' }],
    stages: [
      SENT,
      { from: 3, status: 'out', latest: `Replied STOP on ${shownDay(3)}`, title: 'The patient asked for no more recall notices.', text: 'The recall stays open so the provider can see it. Only the patient can turn recall notices back on.' },
    ],
  },
  {
    id: 'nina', mrn: '10409', name: 'Nina Sorensen', later: 'Later: when the next exam is due', pcp: MARSH, recalls: [{ ref: 'R-500', type: AVERAGE, provider: BENNETT, overdue: 14 }],
    events: [FIRST, SECOND, ...nina.events],
    stages: [
      SENT,
      { from: SECOND_TEXT_DAY, status: 'waiting', latest: `Texted a second time on ${shownDay(SECOND_TEXT_DAY)}`, title: 'No booking yet.', text: `If the patient has not booked by ${shownDay(CALL_DAY)}, the agent creates a call task for the front desk.` },
      nina.stage,
    ],
  },
  // Missed visits with no new time. No recall is behind these five.
  {
    id: 'philip', mrn: '10388', name: 'Philip Mercer', recalls: [], missed: { visit: 'Follow-up visit', provider: REED, daysAgo: 6 },
    events: [FIRST, { day: weekday(2), time: '09:35', text: `Front desk booked a visit for ${shownDay(weekday(9))}` }, { day: weekday(2), time: '09:35', text: 'Agent closed the missed visit. No more messages' }],
    stages: [SENT, { from: weekday(2), status: 'booked', latest: `Visit on ${shownDay(weekday(9))}`, title: `Booked for ${shownDay(weekday(9))}.`, text: 'The missed visit is closed and the second text was not sent.' }],
  },
  {
    id: 'omar', mrn: '10304', name: 'Omar Haddad', recalls: [], missed: { visit: 'Colonoscopy', provider: BENNETT, daysAgo: 3, procedure: true },
    events: [{ day: 0, text: 'Missed procedure. Call task created for the front desk. No message sent', step: 'Call' }],
    stages: [
      { from: 0, status: 'call', latest: 'Missed a procedure', title: 'A missed procedure, so someone needs to call.', text: 'Call (555) 555-0119. Ask whether the prep went wrong or the patient is unwell. The order may need its checks again before a new time is offered.' },
    ],
  },
  // The second missed visit in a row: a message did not work the first time, so a person calls.
  {
    id: 'walter', mrn: '10276', name: 'Walter Novak', recalls: [], missed: { visit: 'Follow-up visit', provider: REED, daysAgo: 5, again: true },
    events: [{ day: 0, text: 'Second missed visit in a row. Call task created for the front desk. No message sent', step: 'Call' }],
    stages: [
      { from: 0, status: 'call', latest: 'Missed two visits in a row', title: 'A second missed visit in a row, so someone needs to call.', text: 'Call (555) 555-0115. Ask what makes the visits hard to keep, and offer another day or time.' },
    ],
  },
  // Too old to chase: `batchOf()` leaves it out with the reason.
  { id: 'victor', mrn: '10318', name: 'Victor Santana', recalls: [], missed: { visit: 'Follow-up visit', provider: NAIR, daysAgo: 120 }, events: [], stages: [] },
  {
    id: 'beatrice', mrn: '10311', name: 'Beatrice Kowalski', recalls: [], missed: { visit: 'Follow-up visit', provider: NAIR, daysAgo: 12 },
    leftOut: { why: 'The provider marked the missed visit "no need to rebook"' }, events: [], stages: [],
  },
];

/** The rules, as the setup screen lists them. */
export const LEAVE_OUT_RULES = [
  'Declined recall notices or opted out of texts',
  'Marked "do not contact" by the provider',
  'Visit already booked',
  'Missed visit the provider marked "no need to rebook"',
  `Missed visit older than ${MISSED_MAX_DAYS} days, with no recall`,
  'Had an automatic recall notice in the last few days',
  'At the message limit',
  'No mobile number on file',
  'Inactive or deceased',
];

/** Sample wording of the recall notice, for the practice to set. It names no visit, and says how to stop the texts. */
export const CLINIC_TEXT = 'GastroEMR Main Clinic: it is time to schedule your next visit. Call (555) 555-0100. Reply STOP to end texts.';

export const FIRST_NAME = '[first name]';

/** Why the front desk closes a recall after the call, when no visit was booked. */
export const CLOSE_REASONS = ['Patient declined the visit', 'Had the visit somewhere else', 'Could not reach the patient', 'Patient left the practice', 'Patient asked us to stop'] as const;
export type CloseReason = (typeof CLOSE_REASONS)[number];
