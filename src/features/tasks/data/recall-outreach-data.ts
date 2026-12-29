/**
 * The Recall Outreach Agent as a design: the overdue recalls of one sample week and the missed visits that still have
 * no new time, whom the agent would contact, and how each patient would have answered. No agent exists behind it, so it shows only on the dummy data
 * (`dummy-data/data/tasks.ts` lists the same recalls) and is dropped from every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDateTime, TIME_FORMAT } from '../../../lib/formatters';
import { COVERAGE_DAY } from '../../schedule/data/coverage-run-data';

export type OutreachStatus = 'sent' | 'waiting' | 'person' | 'call' | 'noanswer' | 'booked' | 'out' | 'halted';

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
  step?: 'First email' | 'Second email' | 'Call';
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

export interface OutreachPatient {
  id: string;
  mrn: string;
  name: string;
  /** Nina Sorensen, whose fax still waits: when in the days after it this sample is. Shown under the name. */
  later?: string;
  recalls: OutreachRecall[];
  /** On the list for a missed visit, with or without an overdue recall. Either way it is one row and one message. */
  missed?: MissedVisit;
  noEmail?: boolean;
  /** Agreed to text messages, so the second step also sends one. */
  texts?: boolean;
  bounced?: boolean;
  /** Why the agent does not contact this patient. `booked`: the recall can be closed right here. */
  leftOut?: { why: string; booked?: boolean };
  events: OutreachEvent[];
  stages: OutreachStage[];
  /** What the patient wrote. Shown to the nurse, never answered by the agent. */
  quote?: string;
}

/** The three days the demo can show, as days after the approval. */
export const SAMPLE_DAYS = [0, 8, 15] as const;
export const SECOND_EMAIL_DAY = 7;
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

const FIRST: OutreachEvent = { day: 0, text: 'First email sent', step: 'First email' };
const SECOND: OutreachEvent = { day: SECOND_EMAIL_DAY, time: '09:00', text: 'Second email sent', step: 'Second email' };
/** Goes with the second email, only to a patient who agreed to texts. */
const TEXT: OutreachEvent = { day: SECOND_EMAIL_DAY, time: '09:00', text: 'Text sent. The patient agreed to texts' };
const SENT: OutreachStage = {
  from: 0, status: 'sent', latest: 'First email sent', title: 'First email sent.', text: `If the patient has not booked, the second email goes out on ${shownDay(SECOND_EMAIL_DAY)}.`,
};
const CLOSED = 'Agent closed the recall. No more messages';

/** Someone booked by staff: the two lines of history and the stage they lead to. */
const booking = (day: number, time: string, visit: number, who: string, text: string, step?: 'Call'): { events: OutreachEvent[]; stage: OutreachStage } => ({
  events: [{ day, time, text: `${who} booked a visit for ${shownDay(visit)}`, step }, { day, time, text: CLOSED }],
  stage: { from: day, status: 'booked', latest: `Visit on ${shownDay(visit)}`, title: `Booked for ${shownDay(visit)}.`, text },
});

const nadia = booking(weekday(8), '08:40', weekday(12), 'Nurse called the patient and', 'A nurse called the patient. The recall is closed.', 'Call');
const henry = booking(weekday(12), '10:15', weekday(29), 'Front desk called and', 'The recall is closed.', 'Call');
const george = booking(weekday(1), '11:20', weekday(21), 'Front desk', 'The recall is closed and the second email was not sent.');
const edward = booking(weekday(3), '14:40', weekday(27), 'Front desk', 'The recall is closed and the second email was not sent.');
const aisha = booking(weekday(SECOND_EMAIL_DAY), '15:10', weekday(19), 'Front desk', 'The recall is closed. No call is needed.');
const nina = booking(weekday(9), '11:05', weekday(20), 'Front desk', 'The recall is closed. No call is needed.');

export const SAMPLE_OUTREACH: OutreachPatient[] = [
  {
    id: 'henry', mrn: '10262', name: 'Henry Castellano', bounced: true, recalls: [{ ref: 'R-471', type: POLYP, provider: BENNETT, overdue: 146 }],
    events: [FIRST, { day: 0, text: 'Email bounced. The address no longer works' }, { day: 0, text: 'Call task created for the front desk' }, ...henry.events],
    stages: [
      { from: 0, status: 'call', latest: 'First email bounced', title: 'The email bounced, so someone needs to call.', text: 'Call (555) 555-0113 and ask for a new email address. The agent will not try the old one again.' },
      henry.stage,
    ],
  },
  {
    id: 'nadia', mrn: '10367', name: 'Nadia Petrov', recalls: [{ ref: 'R-474', type: POLYP, provider: BENNETT, overdue: 124 }],
    quote: 'I was going to call this week. I have noticed some bleeding since Tuesday. Should I wait for the appointment?',
    events: [
      FIRST, SECOND, { day: 8, time: '08:15', text: 'Patient sent a portal message' }, { day: 8, time: '08:15', text: 'Agent stopped all messages and created a nurse task' },
      ...nadia.events.map((event) => ({ ...event, from: 9 })),
    ],
    stages: [
      SENT,
      { from: 8, status: 'person', latest: `Sent a portal message on ${shownDay(8)}`, title: 'The patient wrote back. A nurse needs to answer.', text: 'The agent did not answer and has stopped all messages to this patient. The nurse task is due by 09:15 AM. After that, an administrator is alerted.' },
      { ...nadia.stage, from: 9 },
    ],
  },
  {
    id: 'george', mrn: '10332', name: 'George Pemberton', recalls: [{ ref: 'R-479', type: POLYP, provider: BENNETT, overdue: 100 }],
    events: [FIRST, ...george.events], stages: [SENT, george.stage],
  },
  {
    id: 'lucille', mrn: '10297', name: 'Lucille Abernathy', noEmail: true, recalls: [{ ref: 'R-483', type: LIVER, provider: NAIR, overdue: 86 }],
    events: [{ day: 0, text: 'No email on file. Call task created for the front desk', step: 'Call' }, { day: weekday(12), time: '10:30', text: 'Front desk called and left a voicemail' }],
    stages: [
      { from: 0, status: 'call', latest: 'No email on file', title: 'There is no email on file, so someone needs to call.', text: 'Call (555) 555-0118. Ask for an email address while you have the patient on the phone.' },
      { from: weekday(12), status: 'noanswer', latest: `Voicemail left on ${shownDay(weekday(12))}`, title: 'The front desk left a voicemail.', text: 'The call task stays open. Call (555) 555-0118 again on another day.' },
    ],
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
    leftOut: { why: 'Declined care reminders' }, events: [], stages: [],
  },
  {
    id: 'isaac', mrn: '10290', name: 'Isaac Thornton', texts: true,
    recalls: [{ ref: 'R-497', type: BARRETT, provider: REED, overdue: 48 }, { ref: 'R-498', type: AVERAGE, provider: REED, overdue: 48 }],
    events: [FIRST, SECOND, TEXT, { day: CALL_DAY, time: '09:00', text: 'No reply to two emails and a text. Call task created for the front desk', step: 'Call' }],
    stages: [
      SENT,
      { from: SECOND_EMAIL_DAY, status: 'waiting', latest: `Second email and a text sent on ${shownDay(SECOND_EMAIL_DAY)}`, title: 'No reply yet.', text: `If the patient has not booked by ${shownDay(CALL_DAY)}, the agent creates a call task for the front desk. The two recalls share one message.` },
      { from: CALL_DAY, status: 'call', latest: 'No reply to two emails and a text', title: 'Two emails, a text and no reply, so someone needs to call.', text: 'Call (555) 555-0117. The two recalls can be booked in one call.' },
    ],
  },
  {
    id: 'aisha', mrn: '10339', name: 'Aisha Rahman', texts: true, recalls: [{ ref: 'R-502', type: IBD, provider: BENNETT, overdue: 35 }],
    missed: { visit: 'Follow-up visit', provider: BENNETT, daysAgo: 9 },
    events: [FIRST, SECOND, TEXT, ...aisha.events], stages: [SENT, aisha.stage],
  },
  {
    id: 'rosa', mrn: '10381', name: 'Rosa Delgado', recalls: [{ ref: 'R-505', type: AVERAGE, provider: REED, overdue: 29 }],
    leftOut: { why: 'Already had 3 messages in the last 30 days' }, events: [], stages: [],
  },
  {
    id: 'yuki', mrn: '10395', name: 'Yuki Tanaka', recalls: [{ ref: 'R-508', type: IBD, provider: BENNETT, overdue: 22 }],
    events: [FIRST, { day: 3, time: '18:32', text: 'Patient used the stop link in the email' }, { day: 3, time: '18:32', text: 'Agent stopped all reminders to this patient' }],
    stages: [
      SENT,
      { from: 3, status: 'out', latest: `Used the stop link on ${shownDay(3)}`, title: 'The patient asked for no more reminders.', text: 'The recall stays open so the provider can see it. Only the patient can turn reminders back on.' },
    ],
  },
  {
    id: 'nina', mrn: '10409', name: 'Nina Sorensen', later: 'Later: when the next exam is due', texts: true, recalls: [{ ref: 'R-500', type: AVERAGE, provider: BENNETT, overdue: 14 }],
    events: [FIRST, SECOND, TEXT, ...nina.events],
    stages: [
      SENT,
      { from: SECOND_EMAIL_DAY, status: 'waiting', latest: `Second email and a text sent on ${shownDay(SECOND_EMAIL_DAY)}`, title: 'No reply yet.', text: `If the patient has not booked by ${shownDay(CALL_DAY)}, the agent creates a call task for the front desk.` },
      nina.stage,
    ],
  },
  // Missed visits with no new time. No recall is behind these five.
  {
    id: 'philip', mrn: '10388', name: 'Philip Mercer', recalls: [], missed: { visit: 'Follow-up visit', provider: REED, daysAgo: 6 },
    events: [FIRST, { day: weekday(2), time: '09:35', text: `Front desk booked a visit for ${shownDay(weekday(9))}` }, { day: weekday(2), time: '09:35', text: 'Agent closed the missed visit. No more messages' }],
    stages: [SENT, { from: weekday(2), status: 'booked', latest: `Visit on ${shownDay(weekday(9))}`, title: `Booked for ${shownDay(weekday(9))}.`, text: 'The missed visit is closed and the second email was not sent.' }],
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
  'Declined care reminders or opted out',
  'Marked "do not contact" by the provider',
  'Visit already booked',
  'Missed visit the provider marked "no need to rebook"',
  `Missed visit older than ${MISSED_MAX_DAYS} days, with no recall`,
  'Had an automatic recall notice in the last few days',
  'At the message limit',
  'No email and no phone on file',
  'Inactive or deceased',
];

/** Sample wording. It names no visit, and every text says how to stop them. */
export const CLINIC_TEXT = 'GastroEMR Main Clinic: it is time to schedule your next visit. Call (555) 555-0100. Reply STOP to end texts.';

export const FIRST_NAME = '[first name]';
export type EmailKey = 'first' | 'second';
export interface Email { subject: string; body: string }

/** Sample wording for the clinic's compliance lead to approve. It never says what the visit is for. */
export const CLINIC_EMAILS: Record<EmailKey, Email> = {
  first: {
    subject: 'Please call us to schedule',
    body: `Hello ${FIRST_NAME},\n\nOur records show it is time to schedule your next visit with us.\n\nCall (555) 555-0100, or send us a message in the patient portal. If you have already scheduled, you can ignore this email.\n\nThank you,\nGastroEMR Main Clinic`,
  },
  second: {
    subject: 'Reminder: please schedule your visit',
    body: `Hello ${FIRST_NAME},\n\nWe wrote last week about scheduling your next visit and have not seen a booking yet.\n\nCall (555) 555-0100, or send us a message in the patient portal, and we will find a time that works for you.\n\nThank you,\nGastroEMR Main Clinic`,
  },
};
