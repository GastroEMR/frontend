/**
 * Two text automations as a design, on one screen: the Rescheduling Agent, which answers a patient who replies to a
 * reminder that they cannot come, and the Google review request sent after a visit. No text service exists behind
 * either, so they show only on the dummy data and are dropped from every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';
import { COVERAGE_DAY } from '../../schedule/data/coverage-run-data';

/** Our suggested defaults. `docs/ai-agents/21-rescheduling-agent.md` and `22-review-requests.md` have the reasons. */
export const SLOTS_OFFERED = 3;
/** The offered times are looked for this many days ahead, with the same provider and visit type. */
export const LOOK_AHEAD_DAYS = 14;
/** With no pick by text after this long the agent calls the patient and offers the times by phone. The visit stays booked meanwhile. */
export const PICK_WITHIN = '1 hour';
/** A change less than this many hours before the visit adds the practice's late cancellation fee. */
export const LATE_WITHIN_HOURS = 24;
/** The late cancellation fee in dollars. The practice sets the amount: this is the sample default. */
export const LATE_FEE = 50;
/** The review request goes out this long after the visit is checked out. */
export const REVIEW_AFTER_HOURS = 2;
/** The contact limit: one request per patient in this many days. */
export const REVIEW_EVERY_DAYS = 90;
/** Never sent later than this: a visit that ends in the evening is asked the next morning. */
export const REVIEW_HOURS = '9:00 AM to 7:00 PM';
export const REVIEW_FROM_HOUR = 9;
export const REVIEW_TO_HOUR = 19;
export const REVIEW_LINK = 'g.page/r/gastroemr-main/review';

/** `call`: the agent called the patient. What was said on the AI call, in one or two sentences. Never a staff call. */
export interface TextMessage { from: 'practice' | 'patient' | 'agent' | 'call'; text: string; at: string }

interface TextBase {
  id: string;
  patient: string;
  /** Nina Sorensen, whose fax still waits: when in the days after it this sample is. Shown under the name. */
  later?: string;
  mrn: string;
  phone: string;
  /** The visit it is about, as shown. */
  visit: string;
  messages: TextMessage[];
  /** Why the agent did what it did, in one or two sentences. */
  why: string;
}

export interface RescheduleThread extends TextBase {
  kind: 'reschedule';
  /** The booked time the patient cannot make. */
  visitAt: string;
  /** The open times the agent texted, and the one the patient picked. */
  offered?: string[];
  picked?: number;
  /**
   * The late cancellation fee: the change came less than 24 hours before the visit. `card`: a card is on file with the
   * payment company and is charged when the visit is moved. `paid`: no card on file, and how the patient paid.
   */
  fee?: { card?: boolean; paid?: 'link' | 'phone' };
  /** Why the agent offered nothing and left it to a person. `to` gets the task. */
  person?: { to: 'Front desk' | 'Nurse'; reason: string };
  /** Approved by a colleague before the demo started. */
  handledBy?: string;
}

export interface ReviewRequest extends TextBase {
  kind: 'review';
  /** When the visit was checked out. */
  checkedOut: string;
  via: 'Text' | 'Email';
  /** Where an email request goes. */
  email?: string;
  /** Why no request goes out for this visit. */
  held?: string;
  /** The patient answered the request with words, not a review: a person reads it. */
  replied?: boolean;
  /** Why the request could not be sent, after one retry. */
  failed?: string;
}

export type TextThread = RescheduleThread | ReviewRequest;

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();
/** The offered times, earliest first: two offsets can land on the same Monday once a weekend is skipped. */
const slots = (...times: string[]) => times.sort();
const slot = (days: number, hour: number, minute = 0) => {
  const day = dayjs().add(days, 'day');
  const shift = day.day() === 6 ? 2 : day.day() === 0 ? 1 : 0;
  return day.add(shift, 'day').hour(hour).minute(minute).second(0).millisecond(0).toISOString();
};
export const slotLabel = (iso: string) => dayjs(iso).format('ddd MM-DD-YYYY, hh:mm A');

const reminder = (first: string, at: string) =>
  `Hi ${first}, a reminder of your visit at GastroEMR Main Clinic on ${slotLabel(at)}. Reply C to confirm or R if you cannot come. Reply STOP to opt out.`;
const offer = (times: string[], late = false) =>
  `No problem. These times are open: ${times.map((iso, at) => `${at + 1}) ${slotLabel(iso)}`).join('  ')}. Reply 1, 2 or 3. Your visit stays booked until the new time is confirmed.${late ? ` Your visit is less than ${LATE_WITHIN_HOURS} hours away, so a $${LATE_FEE} late cancellation fee applies.` : ''}`;
/** The same words for every patient, whatever happened at the visit. Nothing about the visit is in it. */
export const reviewText = (first: string, via: 'Text' | 'Email' = 'Text') =>
  `Hi ${first}, thank you for visiting GastroEMR Main Clinic. If you have a minute, a review helps other patients find us: ${REVIEW_LINK}. ${via === 'Text' ? 'Reply STOP to opt out.' : 'To stop these emails, use the link at the bottom.'}`;

// Review samples keep to the sending hours at whatever hour the demo is opened. Sent requests hang on an afternoon
// (now, or the last 3:00 PM); the scheduled one on a checkout just now, or on last evening's so it waits for 9:00 AM.
const now = dayjs();
const day = now.hour() < 14 ? now.subtract(1, 'day') : now;
const afternoon = now.hour() >= 14 && now.hour() < 19 ? now : day.hour(15).minute(0);
const earlier = (minutes: number) => afternoon.subtract(minutes, 'minute').toISOString();
const lastCheckout = now.hour() >= 9 && now.hour() < 19 ? ago(45) : (now.hour() < 9 ? now.subtract(1, 'day') : now).hour(18).minute(40).toISOString();

// Two days ahead or more, so none of these is within the 24 hours of the late cancellation fee.
const omarAt = slot(2, 10);
const omarSlots = slots(slot(3, 9), slot(4, 14, 30), slot(6, 11));
const lenaAt = slot(2, 15);
const lenaSlots = slots(slot(3, 9, 30), slot(5, 13), slot(7, 10));
const walterAt = slot(2, 8);
const aishaAt = slot(2, 11, 30);
const ivanAt = slot(2, 9);
const ninaAt = slot(2, 10);
/** The second one is her visit on the coverage run (`features/schedule/data/coverage-run-data.ts`). */
const ninaSlots = slots(slot(3, 11), COVERAGE_DAY.hour(15).minute(30).toISOString(), slot(8, 9, 30));
const ivanSlots = slots(slot(3, 16), slot(4, 10), slot(8, 9));
const isaacAt = slot(2, 14);
const isaacSlots = slots(slot(3, 10, 30), slot(5, 9), slot(6, 15));
const lucilleAt = slot(2, 13, 30);
const lucilleSlots = slots(slot(3, 8, 30), slot(4, 11), slot(7, 14));
/** Less than 24 hours away at whatever hour the demo is opened: this afternoon, or tomorrow morning. */
const lateAt = (now.hour() < 12 ? now.hour(16).minute(30) : now.add(1, 'day').hour(9).minute(0)).second(0).millisecond(0).toISOString();
const nadiaSlots = slots(slot(2, 10, 30), slot(3, 15), slot(5, 9, 30));
const edwardSlots = slots(slot(2, 13), slot(4, 9), slot(6, 10, 30));

export const SAMPLE_TEXT_THREADS: TextThread[] = [
  {
    kind: 'reschedule', id: 'omar', patient: 'Omar Haddad', mrn: '10304', phone: '(555) 555-0119', visit: 'Follow-up visit with Marcus Reed, MD', visitAt: omarAt, offered: omarSlots, picked: 1,
    messages: [
      { from: 'practice', text: reminder('Omar', omarAt), at: ago(64) },
      { from: 'patient', text: 'R', at: ago(52) },
      { from: 'agent', text: offer(omarSlots), at: ago(51) },
      { from: 'patient', text: '2', at: ago(38) },
      { from: 'agent', text: `Thank you. We are checking ${slotLabel(omarSlots[1])} and will text you when it is confirmed.`, at: ago(38) },
    ],
    why: 'The patient replied that they cannot come and picked the second time.',
  },
  {
    kind: 'reschedule', id: 'nina', patient: 'Nina Sorensen', later: 'Later: once the visit is booked', mrn: '10409', phone: '(555) 555-0843', visit: 'New patient visit with Olivia Bennett, MD', visitAt: ninaAt, offered: ninaSlots, picked: 1,
    messages: [
      { from: 'practice', text: reminder('Nina', ninaAt), at: ago(47) },
      { from: 'patient', text: 'R', at: ago(29) },
      { from: 'agent', text: offer(ninaSlots), at: ago(28) },
      { from: 'patient', text: '2', at: ago(21) },
      { from: 'agent', text: `Thank you. We are checking ${slotLabel(ninaSlots[1])} and will text you when it is confirmed.`, at: ago(21) },
    ],
    why: 'The patient replied that they cannot come and picked the second time.',
  },
  {
    kind: 'reschedule', id: 'lena', patient: 'Lena Brooks', mrn: '10355', phone: '(555) 555-0134', visit: 'Follow-up visit with Samuel Ortiz, NP', visitAt: lenaAt, offered: lenaSlots,
    messages: [
      { from: 'practice', text: reminder('Lena', lenaAt), at: ago(30) },
      { from: 'patient', text: 'I cant make it, can I come another day?', at: ago(12) },
      { from: 'agent', text: offer(lenaSlots), at: ago(11) },
    ],
    why: 'The patient wrote in their own words that they cannot come. The agent texted three open times and is waiting for a pick.',
  },
  {
    kind: 'reschedule', id: 'walter', patient: 'Walter Novak', mrn: '10276', phone: '(555) 555-0115', visit: 'Colonoscopy with Marcus Reed, MD', visitAt: walterAt,
    person: { to: 'Front desk', reason: 'A procedure is never moved by text: the prep, the driver and the insurance check all change with the date.' },
    messages: [
      { from: 'practice', text: reminder('Walter', walterAt), at: ago(150) },
      { from: 'patient', text: 'R', at: ago(121) },
      { from: 'agent', text: 'Thank you for telling us. Our staff will call you today to find a new date. Please keep following your prep instructions until you hear from us.', at: ago(120) },
    ],
    why: 'The visit is a procedure, so the agent offered no times and opened a call task for the front desk.',
  },
  {
    kind: 'reschedule', id: 'aisha', patient: 'Aisha Rahman', mrn: '10339', phone: '(555) 555-0124', visit: 'Follow-up visit with Marcus Reed, MD', visitAt: aishaAt,
    person: { to: 'Nurse', reason: 'The reply mentions pain and vomiting. The agent does not offer times to someone who may need to be seen sooner.' },
    messages: [
      { from: 'practice', text: reminder('Aisha', aishaAt), at: ago(200) },
      { from: 'patient', text: 'I cant come, the pain is much worse and I have been throwing up all night', at: ago(176) },
      { from: 'agent', text: 'Thank you for telling us. A nurse will call you shortly. If this is an emergency, call 911.', at: ago(175) },
    ],
    why: 'The patient described symptoms. The agent sent the safety message, offered nothing and alerted the nurse.',
  },
  {
    kind: 'reschedule', id: 'ivan', patient: 'Ivan Petrov', mrn: '10342', phone: '(555) 555-0171', visit: 'Follow-up visit with Marcus Reed, MD', visitAt: ivanAt, offered: ivanSlots, picked: 0, handledBy: 'Taylor Quinn',
    messages: [
      { from: 'practice', text: reminder('Ivan', ivanAt), at: ago(320) },
      { from: 'patient', text: 'R', at: ago(301) },
      { from: 'agent', text: offer(ivanSlots), at: ago(300) },
      { from: 'patient', text: '1', at: ago(288) },
      { from: 'agent', text: `Thank you. We are checking ${slotLabel(ivanSlots[0])} and will text you when it is confirmed.`, at: ago(288) },
      { from: 'practice', text: `Your visit is moved to ${slotLabel(ivanSlots[0])}. See you then.`, at: ago(271) },
    ],
    why: 'The patient picked the first time and staff approved the move.',
  },
  {
    kind: 'reschedule', id: 'isaac', patient: 'Isaac Thornton', mrn: '10290', phone: '(555) 555-0117', visit: 'Follow-up visit with Samuel Ortiz, NP', visitAt: isaacAt, offered: isaacSlots, picked: 2,
    messages: [
      { from: 'practice', text: reminder('Isaac', isaacAt), at: ago(190) },
      { from: 'patient', text: 'R', at: ago(170) },
      { from: 'agent', text: offer(isaacSlots), at: ago(169) },
      { from: 'call', text: 'The agent called Isaac and read out the three times. Isaac picked the third.', at: ago(108) },
      { from: 'agent', text: `Thank you. We are checking ${slotLabel(isaacSlots[2])} and will text you when it is confirmed.`, at: ago(106) },
    ],
    why: `The patient picked no time by text in ${PICK_WITHIN}. The agent called and the patient picked the third time on the call. No front desk task was needed.`,
  },
  {
    kind: 'reschedule', id: 'lucille', patient: 'Lucille Abernathy', mrn: '10297', phone: '(555) 555-0118', visit: 'Follow-up visit with Marcus Reed, MD', visitAt: lucilleAt, offered: lucilleSlots,
    messages: [
      { from: 'practice', text: reminder('Lucille', lucilleAt), at: ago(245) },
      { from: 'patient', text: 'I cannot come that day', at: ago(226) },
      { from: 'agent', text: offer(lucilleSlots), at: ago(225) },
      { from: 'call', text: 'The agent called Lucille and read out the three times. None fit: Lucille asked for a Friday afternoon.', at: ago(164) },
      { from: 'agent', text: 'Thank you. Our staff will call you to find a new time. Your visit stays booked until then.', at: ago(162) },
    ],
    why: `The patient picked no time by text in ${PICK_WITHIN}, and none on the AI call. Only then did the agent open a call task for the front desk. The first visit stays booked.`,
  },
  {
    kind: 'reschedule', id: 'nadia', patient: 'Nadia Petrov', mrn: '10367', phone: '(555) 555-0128', visit: 'Follow-up visit with Marcus Reed, MD', visitAt: lateAt, offered: nadiaSlots, picked: 0, fee: { card: true },
    messages: [
      { from: 'practice', text: reminder('Nadia', lateAt), at: ago(95) },
      { from: 'patient', text: 'R', at: ago(70) },
      { from: 'agent', text: offer(nadiaSlots, true), at: ago(69) },
      { from: 'patient', text: '1', at: ago(55) },
      { from: 'agent', text: `Thank you. We are checking ${slotLabel(nadiaSlots[0])} and will text you when it is confirmed. The $${LATE_FEE} late cancellation fee is charged to your card on file when the visit is moved.`, at: ago(55) },
    ],
    why: `The patient asked to change less than ${LATE_WITHIN_HOURS} hours before the visit, so the late cancellation fee applies. A card is on file: it is charged when the visit is moved.`,
  },
  {
    kind: 'reschedule', id: 'edward', patient: 'Edward Callahan', mrn: '10402', phone: '(555) 555-0133', visit: 'Follow-up visit with Samuel Ortiz, NP', visitAt: lateAt, offered: edwardSlots, picked: 1, fee: { paid: 'link' },
    messages: [
      { from: 'practice', text: reminder('Edward', lateAt), at: ago(130) },
      { from: 'patient', text: 'R', at: ago(112) },
      { from: 'agent', text: offer(edwardSlots, true), at: ago(111) },
      { from: 'patient', text: '2', at: ago(98) },
      { from: 'agent', text: `Thank you. Please pay the $${LATE_FEE} late cancellation fee here: pay.gastroemr.example/fee. We move your visit when it is paid.`, at: ago(98) },
      { from: 'agent', text: `Payment received. We are checking ${slotLabel(edwardSlots[1])} and will text you when it is confirmed.`, at: ago(84) },
    ],
    why: `The patient asked to change less than ${LATE_WITHIN_HOURS} hours before the visit, so the late cancellation fee applies. No card is on file, so the agent texted a payment link. The patient paid.`,
  },
  {
    kind: 'review', id: 'review-clara', patient: 'Clara Johansson', mrn: '10353', phone: '(555) 555-0126', visit: 'New patient visit with Samuel Ortiz, NP', checkedOut: lastCheckout, via: 'Text',
    messages: [],
    why: `The visit is checked out. The request goes out ${REVIEW_AFTER_HOURS} hours after checkout, and never outside ${REVIEW_HOURS}.`,
  },
  {
    kind: 'review', id: 'review-theodore', patient: 'Theodore Banks', mrn: '10360', phone: '(555) 555-0127', visit: 'Follow-up visit with Marcus Reed, MD', checkedOut: earlier(190), via: 'Text',
    messages: [{ from: 'practice', text: reviewText('Theodore'), at: earlier(70) }],
    why: 'Sent 2 hours after checkout. The patient agreed to texts and was not asked in the last 90 days.',
  },
  {
    kind: 'review', id: 'review-grace', patient: 'Grace Lindqvist', mrn: '10255', phone: '(555) 555-0112', visit: 'Follow-up visit with Marcus Reed, MD', checkedOut: earlier(260), via: 'Text', replied: true,
    messages: [
      { from: 'practice', text: reviewText('Grace'), at: earlier(140) },
      { from: 'patient', text: 'I waited 50 minutes past my appointment time. Not happy.', at: earlier(122) },
    ],
    why: 'The patient answered the request with a complaint. The agent never replies to it: it opened a task for the practice manager.',
  },
  {
    kind: 'review', id: 'review-victor', patient: 'Victor Santana', mrn: '10318', phone: '(555) 555-0121', visit: 'Follow-up visit with Samuel Ortiz, NP', checkedOut: earlier(230), via: 'Text',
    held: `Contact limit: asked 34 days ago. One request per patient in ${REVIEW_EVERY_DAYS} days.`,
    messages: [],
    why: 'The contact limit is reached: the patient was already asked this quarter, so the agent holds this request back.',
  },
  {
    kind: 'review', id: 'review-henry', patient: 'Henry Castellano', mrn: '10262', phone: '(555) 555-0113', visit: 'Colonoscopy with Marcus Reed, MD', checkedOut: earlier(245), via: 'Text',
    held: 'The visit was a procedure with sedation. No request is sent that day.',
    messages: [],
    why: 'A patient may not remember the visit well on the day of sedation, so the agent holds this request back.',
  },
  {
    kind: 'review', id: 'review-yuki', patient: 'Yuki Tanaka', mrn: '10395', phone: '(555) 555-0132', visit: 'Follow-up visit with Marcus Reed, MD', checkedOut: earlier(215), via: 'Text',
    held: 'Removed at check-out. The front desk removed the review link for this visit.',
    messages: [],
    why: 'The front desk removed the review link at check-out, so no request is sent for this visit. The next visit is asked as usual.',
  },
  {
    kind: 'review', id: 'review-sofia', patient: 'Sofia Marchetti', mrn: '10283', phone: '(555) 555-0116', visit: 'Flexible sigmoidoscopy with Marcus Reed, MD', checkedOut: earlier(255), via: 'Text',
    held: 'Complication recorded for the visit. No request is sent.',
    messages: [],
    why: 'A complication is recorded for this visit, so the agent holds this request back.',
  },
  {
    kind: 'review', id: 'review-philip', patient: 'Philip Mercer', mrn: '10388', phone: '(555) 555-0131', visit: 'Follow-up visit with Samuel Ortiz, NP', checkedOut: earlier(280), via: 'Text',
    failed: 'The number did not accept the text. Tried twice.',
    messages: [],
    why: 'The text could not be delivered. No email is sent the same day, so the patient is not asked twice.',
  },
  {
    kind: 'review', id: 'review-leonard', patient: 'Leonard Fischer', mrn: '10346', phone: '(555) 555-0125', visit: 'Follow-up visit with Marcus Reed, MD', checkedOut: earlier(300), via: 'Email', email: 'leonard.fischer@example.com',
    messages: [{ from: 'practice', text: reviewText('Leonard', 'Email'), at: earlier(180) }],
    why: 'The patient did not agree to texts, so the request went by email.',
  },
];
