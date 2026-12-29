/**
 * The Voice Agent as a design: seven sample calls it answered, what was said, and the one thing it did. No phone line
 * or speech service exists behind it, so it shows only on the dummy data and is dropped from every build that uses the
 * real API. Unlike the voicemail agent it talks to the caller while they are on the line.
 */
import dayjs from '../../../lib/dayjs';

/** Our suggested defaults. `docs/ai-agents/20-voice-agent.md` has the reasons. */
export const SLOTS_OFFERED = 3;
/** A time the caller picked is held this long for staff to confirm, then released. */
export const HOLD_FOR = '1 business day';
/** Whom an urgent caller is transferred to in opening hours. The clinic names both. */
export const URGENT_LINE = 'Marcus Reed, MD';
export const URGENT_BACKUP = 'Samuel Ortiz, NP';
/** Said first on every call, before anything else. */
export const GREETING = 'Thank you for calling GastroEMR Main Clinic. I am an automated assistant and this call is recorded. If this is an emergency, hang up and call 911.';

/**
 * How the call ended. `hold`: the caller picked a time and it waits for staff. `task`: the agent could not finish and
 * opened a call-back task. `transfer`: handed to a person while the caller was on the line. `urgent`: handed to a
 * clinician at once.
 */
export type CallOutcome = 'hold' | 'task' | 'transfer' | 'urgent';

export interface CallLine { who: 'agent' | 'caller'; text: string }

export interface VoiceCall {
  id: string;
  received: string;
  phone: string;
  /** As the caller said it. Empty when not said: the agent never fills it in. */
  name: string;
  dob: string;
  reason: string;
  /** Seconds on the line with the agent. */
  seconds: number;
  outcome: CallOutcome;
  lines: CallLine[];
  /** Why it ended this way, in one or two sentences. */
  why: string;
  /** What the chart search gave. */
  chart: string;
  match?: { name: string; mrn: string };
  /** The visit the times were offered for. */
  visit?: string;
  /** The open times the agent read out, and the one the caller picked. */
  offered?: string[];
  picked?: number;
  /** A caller with no chart: the agent created a lead, never a patient. */
  lead?: boolean;
  /** Who took the transfer. */
  to?: string;
  /** What whoever calls back needs to do. */
  toDo?: string[];
  /** Confirmed by a colleague before the demo started. */
  handledBy?: string;
  /** Nobody confirmed the held time in time: the agent released it and opened a call-back task. */
  expired?: boolean;
}

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();
/** An open time some days ahead. A weekend day moves to Monday. */
const slot = (days: number, hour: number, minute = 0) => {
  const day = dayjs().add(days, 'day');
  const shift = day.day() === 6 ? 2 : day.day() === 0 ? 1 : 0;
  return day.add(shift, 'day').hour(hour).minute(minute).second(0).millisecond(0).toISOString();
};
export const slotLabel = (iso: string) => dayjs(iso).format('ddd MM-DD-YYYY, hh:mm A');
/** The offered times, earliest first: two offsets can land on the same Monday once a weekend is skipped. */
const slots = (...times: string[]) => times.sort();
const said = (iso: string) => dayjs(iso).format('dddd [at] h:mm A');

const omarSlots = slots(slot(2, 9, 30), slot(3, 14), slot(6, 10, 15));
const marisolSlots = slots(slot(4, 11), slot(5, 9), slot(7, 15, 30));
const ivanSlots = slots(slot(1, 8, 30), slot(2, 13), slot(3, 16));
const lenaSlots = slots(slot(2, 10), slot(4, 9, 15), slot(5, 14, 45));
const hannahSlots = slots(slot(-1, 9), slot(-1, 13, 30), slot(1, 10));

export const SAMPLE_VOICE_CALLS: VoiceCall[] = [
  {
    id: 'omar', received: ago(9), phone: '(555) 555-0119', name: 'Omar Haddad', dob: '1982-07-19', reason: 'Book a follow-up visit', seconds: 96, outcome: 'hold',
    visit: 'Follow-up visit with Marcus Reed, MD', offered: omarSlots, picked: 1,
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'I need a follow-up with Dr. Reed.' },
      { who: 'agent', text: 'I can help with that. What is your full name and date of birth?' },
      { who: 'caller', text: 'Omar Haddad, July nineteenth, nineteen eighty-two.' },
      { who: 'agent', text: `Thank you. The next open times with Dr. Reed are ${omarSlots.map(said).join(', ')}. Which one works?` },
      { who: 'caller', text: 'The second one.' },
      { who: 'agent', text: `I am holding ${said(omarSlots[1])} for you. It is not booked yet: our staff confirm it, and you get a text when they do.` },
    ],
    why: 'An existing patient asked for an office visit. The agent offered the next three open times and holds the one picked. Staff confirm it.',
    chart: 'Name and birth date match one chart, and the call came from the number on it.', match: { name: 'Omar Haddad', mrn: '10304' },
  },
  {
    id: 'marisol', received: ago(41), phone: '(555) 555-0193', name: 'Marisol Vega', dob: '1975-03-02', reason: 'New patient, referred for reflux', seconds: 132, outcome: 'hold',
    visit: 'New patient visit with Samuel Ortiz, NP', offered: marisolSlots, picked: 0, lead: true,
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'My doctor referred me to you for acid reflux. I have not been there before.' },
      { who: 'agent', text: 'Welcome. What is your full name and date of birth?' },
      { who: 'caller', text: 'Marisol Vega, March second, nineteen seventy-five.' },
      { who: 'agent', text: 'Which insurance plan do you have?' },
      { who: 'caller', text: 'Summit Mutual.' },
      { who: 'agent', text: `The next open new patient times are ${marisolSlots.map(said).join(', ')}. Which one works?` },
      { who: 'caller', text: 'The first.' },
      { who: 'agent', text: `I am holding ${said(marisolSlots[0])} for you. Our staff confirm it and text you. Please bring your insurance card.` },
    ],
    why: 'No chart matches, so the agent created a lead and holds the time on it. It never creates a patient.',
    chart: 'No chart matches this name and birth date.',
  },
  {
    id: 'grace', received: ago(58), phone: '(555) 555-0127', name: '', dob: '', reason: 'Black stools and dizziness', seconds: 24, outcome: 'urgent', to: URGENT_LINE,
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'I have had black stools since yesterday and I feel dizzy when I stand up.' },
      { who: 'agent', text: 'I am connecting you to a clinician now. Please stay on the line.' },
    ],
    why: 'The caller described bleeding and dizziness. The agent asked nothing more and transferred the call at once. It gives no advice.',
    chart: 'The number is on this one chart. Not verified: the agent did not stop to ask for a name or a birth date.', match: { name: 'Grace Lindqvist', mrn: '10288' },
  },
  {
    id: 'victor', received: ago(95), phone: '(555) 555-0163', name: 'Victor Santana', dob: '1959-05-30', reason: 'Schedule a colonoscopy', seconds: 71, outcome: 'task',
    toDo: ['Check that the order is cleared by the clinician', 'Offer procedure times from Schedule > To schedule'],
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'Dr. Reed said I need a colonoscopy. I want to set the date.' },
      { who: 'agent', text: 'What is your full name and date of birth?' },
      { who: 'caller', text: 'Victor Santana, May thirtieth, nineteen fifty-nine.' },
      { who: 'agent', text: 'Thank you. A procedure is scheduled by our staff, because of the preparation and your ride home. Someone will call you today.' },
    ],
    why: 'The agent books office visits only. A procedure needs clearance, prep and a driver, so it opened a call-back task.',
    chart: 'Name and birth date match one chart.', match: { name: 'Victor Santana', mrn: '10318' },
  },
  {
    id: 'billing', received: ago(140), phone: '(555) 555-0188', name: '', dob: '', reason: 'Question about a bill', seconds: 31, outcome: 'transfer', to: 'Billing',
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'I got a bill I do not understand. Can I talk to someone?' },
      { who: 'agent', text: 'Of course. I am transferring you to our billing team.' },
    ],
    why: 'The caller asked for a person. The agent transfers whenever a caller asks, and for anything that is not booking a visit.',
    chart: 'The agent did not look for a chart: the caller was transferred before giving a birth date.',
  },
  {
    id: 'ivan', received: ago(205), phone: '(555) 555-0171', name: 'Ivan Petrov', dob: '1990-09-12', reason: 'None of the offered times fit', seconds: 88, outcome: 'task', visit: 'Follow-up visit with Marcus Reed, MD', offered: ivanSlots,
    toDo: ['Offer a time after 5 PM or on Saturday', 'The caller prefers a call after 4 PM'],
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'I need to see Dr. Reed again, but only after five in the evening.' },
      { who: 'agent', text: 'What is your full name and date of birth?' },
      { who: 'caller', text: 'Ivan Petrov, September twelfth, nineteen ninety.' },
      { who: 'agent', text: `The next open times are ${ivanSlots.map(said).join(', ')}. I have none after five.` },
      { who: 'caller', text: 'None of those work.' },
      { who: 'agent', text: 'I understand. Our staff will call you back to find a time. When is a good time to call?' },
      { who: 'caller', text: 'After four.' },
    ],
    why: 'The caller took none of the three times. The agent offers three and then stops, so staff call back.',
    chart: 'Name and birth date match one chart.', match: { name: 'Ivan Petrov', mrn: '10342' },
  },
  {
    id: 'lena', received: ago(260), phone: '(555) 555-0134', name: 'Lena Brooks', dob: '1988-01-14', reason: 'Book a follow-up visit', seconds: 84, outcome: 'hold', handledBy: 'Taylor Quinn',
    visit: 'Follow-up visit with Samuel Ortiz, NP', offered: lenaSlots, picked: 2,
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'I would like a follow-up visit.' },
      { who: 'agent', text: 'What is your full name and date of birth?' },
      { who: 'caller', text: 'Lena Brooks, January fourteenth, nineteen eighty-eight.' },
      { who: 'agent', text: `The next open times are ${lenaSlots.map(said).join(', ')}. Which one works?` },
      { who: 'caller', text: 'The last one.' },
      { who: 'agent', text: `I am holding ${said(lenaSlots[2])} for you. Our staff confirm it and text you.` },
    ],
    why: 'An existing patient asked for an office visit. The agent held the time picked and staff confirmed it.',
    chart: 'Name and birth date match one chart, and the call came from the number on it.', match: { name: 'Lena Brooks', mrn: '10355' },
  },
  {
    id: 'hannah', received: ago(60 * 50), phone: '(555) 555-0122', name: 'Hannah Fitzgerald', dob: '1992-08-15', reason: 'Book a follow-up visit', seconds: 79, outcome: 'hold', expired: true,
    visit: 'Follow-up visit with Marcus Reed, MD', offered: hannahSlots, picked: 2,
    toDo: ['The held time was released. Offer a new time for the visit'],
    lines: [
      { who: 'agent', text: `${GREETING} How can I help?` },
      { who: 'caller', text: 'I need a follow-up visit with Dr. Reed.' },
      { who: 'agent', text: 'What is your full name and date of birth?' },
      { who: 'caller', text: 'Hannah Fitzgerald, August fifteenth, nineteen ninety-two.' },
      { who: 'agent', text: 'I have three open times with Dr. Reed. Which one works?' },
      { who: 'caller', text: 'The last one.' },
      { who: 'agent', text: 'I am holding it for you. It is not booked yet: our staff confirm it, and you get a text when they do.' },
    ],
    why: `Nobody confirmed the held time within ${HOLD_FOR}. The agent released it, so the calendar is not blocked, and opened a call-back task.`,
    chart: 'Name and birth date match one chart, and the call came from the number on it.', match: { name: 'Hannah Fitzgerald', mrn: '10325' },
  },
];
