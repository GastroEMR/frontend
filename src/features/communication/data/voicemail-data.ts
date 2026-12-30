/**
 * The Voicemail Intake Agent as a design: twelve sample messages, how the agent would sort each one, and the one thing
 * it would do about it. No agent or phone line exists behind it, so it shows only on the dummy data
 * (`dummy-data/data/leads.ts` lists the lead it makes) and is dropped from every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';

/** In the order the agent checks them: the first that fits wins. */
export const CATEGORY = {
  urgent: 'Urgent medical',
  office: 'Referring office',
  scheduling: 'A patient wants a visit',
  newComplete: 'New patient, complete',
  newIncomplete: 'New patient, details missing',
  other: 'Not about a visit',
  unclear: 'Unclear',
} as const;
export type VoicemailCategory = keyof typeof CATEGORY;

/** The one thing the agent does. `text` waits for staff; the rest is done, or left to a person. */
export type VoicemailAction = 'alert' | 'text' | 'task' | 'lead' | 'person';

/** Whom the agent alerts about an urgent message. The clinic names both. */
export const CLINICIAN = 'Marcus Reed, MD';
export const BACKUP = 'Samuel Ortiz, NP';
export const BACKUP_AFTER = 10;
/** How the alert reaches them: nobody watches this screen at night. It never holds the caller's name or what was said. */
export const ALERT_VIA = 'an app notification and a text with no patient details';
/** Minutes after which, with still nobody calling back, both are alerted again and an administrator is told. */
export const AGAIN_AFTER = 20;
/** What the clinician decided on the call. A sample list: the clinic's clinician sets the final one. */
export const OUTCOMES = ['Told to go to the emergency room', 'Visit booked', 'Advice given, no visit needed', 'Other'] as const;

export interface Voicemail {
  id: string;
  received: string;
  /** The caller's number, from the phone line. */
  phone: string;
  /** As said in the message. Empty when not said: the agent never fills it in. */
  name: string;
  dob: string;
  reason: string;
  category: VoicemailCategory;
  action: VoicemailAction;
  /** What was said, sentence by sentence. */
  lines: string[];
  /** The words that decided the category, marked in the message. */
  heard: string[];
  /** Why this category and this action, in one or two sentences. */
  why: string;
  /** What the chart search gave. */
  chart: string;
  /** The one chart it matched. */
  match?: { name: string; mrn: string };
  /** What whoever calls back needs to do or ask. */
  toDo?: string[];
  /** Came in a moment ago: the agent works on it once someone opens it. */
  live?: boolean;
  /** Finished by a colleague before the demo started. */
  handledBy?: string;
  /** Why the approved follow-up did not go through. The agent opened a call-back task instead. */
  failed?: string;
}

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();

export const SAMPLE_VOICEMAILS: Voicemail[] = [
  {
    id: 'omar', received: ago(1), phone: '(555) 555-0119', name: 'Omar Haddad', dob: '1982-07-19', reason: 'Move a follow-up visit',
    category: 'scheduling', action: 'text', live: true,
    lines: [
      'Hi, this is Omar Haddad, date of birth July nineteenth, nineteen eighty-two.',
      "I'm a patient with you, and I have a follow-up visit coming up.",
      'Something came up at work, so I need to move it to another day.',
      'Any morning is fine. Thank you.',
    ],
    heard: ["I'm a patient with you", 'I need to move it to another day'],
    why: 'An existing patient wants to move a visit. A text with the booking link lets them choose a time.',
    chart: 'Name and birth date match one chart, and the call came from the number on it.', match: { name: 'Omar Haddad', mrn: '10304' },
  },
  {
    id: 'victor', received: ago(14), phone: '(555) 555-0121', name: 'Victor Santana', dob: '1975-04-22', reason: 'Bleeding after a procedure',
    category: 'urgent', action: 'alert',
    lines: [
      'Hello, my name is Victor Santana, April twenty-second, nineteen seventy-five.',
      'I had some polyps taken out a couple of days ago.',
      "Since this morning there is quite a lot of blood when I go, and I'm feeling light-headed.",
      'I also wanted to move my follow-up visit. Please call me back.',
    ],
    heard: ['polyps taken out a couple of days ago', 'quite a lot of blood', 'light-headed'],
    why: 'Bleeding after a procedure is on the urgent list, so nothing else in this message is handled until a clinician has called. No text goes to an urgent caller.',
    chart: 'Name and birth date match one chart.', match: { name: 'Victor Santana', mrn: '10318' },
    toDo: ['Ask about the bleeding first', 'The caller also wants to move the follow-up visit'],
  },
  {
    id: 'unclear', received: ago(21), phone: '(555) 555-0147', name: '', dob: '', reason: 'Not clear',
    category: 'unclear', action: 'person',
    lines: ['Hello, it is (unclear).', 'I was told to call about (unclear) since last night.', '(unclear) call me back.'],
    heard: ['since last night'],
    why: 'Most of the message cannot be made out. The agent does not guess: an unclear message is never treated as routine.',
    chart: 'Not searched. No name was heard.',
    toDo: ['Listen to the recording', 'Call the number back today'],
  },
  {
    id: 'beatrice', received: ago(33), phone: '(555) 555-0120', name: 'Beatrice Kowalski', dob: '', reason: 'Question about a bill',
    category: 'other', action: 'task',
    lines: ['Hi, this is Beatrice Kowalski.', "I got a bill in the mail and I'm worried about it. I thought my insurance paid this.", 'Can someone from billing call me? Thanks.'],
    heard: ["I'm worried about it", 'someone from billing'],
    why: 'A question about a bill, not about a visit. "Worried" is about the bill, not about a symptom, so this is not urgent. The agent created a task for staff with what the caller asked.',
    chart: 'The name matches one chart. No birth date was said, so it is not confirmed.',
    toDo: ['Billing to call back', 'Confirm the birth date before discussing the bill'],
  },
  {
    id: 'adrian', received: ago(52), phone: '(555) 555-0830', name: 'Adrian Cole', dob: '1979-03-03', reason: 'Heartburn for several months',
    category: 'newComplete', action: 'lead',
    lines: [
      'Good morning. My name is Adrian Cole, and I would be a new patient.',
      'My birth date is March third, nineteen seventy-nine.',
      "I've had heartburn for several months and my doctor said to see a specialist.",
      'You can reach me on this number.',
    ],
    heard: ['a new patient', 'March third, nineteen seventy-nine', 'heartburn for several months'],
    why: 'A new patient who left a name, a birth date and a reason. The agent created a lead and a call-back task for the front desk. A lead is not a referral, and not a chart.',
    chart: 'No chart has this name and birth date.',
  },
  {
    id: 'george', received: ago(60), phone: '(555) 555-0123', name: 'George Pemberton', dob: '1956-01-03', reason: 'New insurance member ID',
    category: 'other', action: 'task',
    lines: ['Hello, this is George Pemberton, January third, nineteen fifty-six.', 'I have a new insurance card. My new member ID is on it.', 'Please update my file. Thank you.'],
    heard: ['a new insurance card', 'new member ID'],
    why: 'The caller has a new member ID. The agent does not change a member ID or insurance from a voicemail. It created a task for staff.',
    chart: 'Name and birth date match one chart.', match: { name: 'George Pemberton', mrn: '10332' },
    toDo: ['Ask for the new member ID and the plan name', 'Update the insurance on the chart'],
  },
  {
    id: 'lakeside', received: ago(68), phone: '(555) 555-0510', name: 'Lakeside Family Medicine', dob: '', reason: 'Karen asks if a referral arrived',
    category: 'office', action: 'task',
    lines: [
      "Hi, this is Karen from Doctor Marsh's office at Lakeside Family Medicine.",
      'We are faxing over a referral for a colonoscopy, and it is marked STAT.',
      'Could you call us to confirm you have it? Thank you.',
    ],
    heard: ["Doctor Marsh's office", 'a referral'],
    why: 'A referring office is checking on a referral. STAT is the office\'s mark on its fax, not a symptom the caller described, so this is not sorted as Urgent. The front desk has a task to call them.',
    chart: 'Not searched. The caller did not name the patient.',
    toDo: ['Check the referral in Referrals > Document In', 'Call the office to confirm it arrived'],
  },
  {
    id: 'priscilla', received: ago(81), phone: '(555) 555-0166', name: 'Priscilla', dob: '', reason: 'New patient, wants an appointment',
    category: 'newIncomplete', action: 'task',
    lines: ['Hello, this is Priscilla.', "I'm looking for a new stomach doctor and I'd like to make an appointment.", 'Please call me when you can.'],
    heard: ['a new stomach doctor', 'make an appointment'],
    why: 'A new patient, but the last name and birth date are missing. The agent makes no lead or chart from part of the details.',
    chart: 'Not searched. A first name is not enough.',
    toDo: ['Ask for the last name', 'Ask for the birth date', 'Ask what the visit is for'],
  },
  {
    id: 'daniel', received: ago(97), phone: '(555) 555-0190', name: 'Daniel Okafor', dob: '', reason: 'Check a visit time',
    category: 'scheduling', action: 'task',
    lines: ['Hi, Daniel Okafor here. I am one of your patients.', 'I have a visit next week and I may need a later time.', 'Give me a call, thanks.'],
    heard: ['one of your patients', 'I may need a later time'],
    why: 'An existing patient wants to change a visit, but two patients have this name. A text could reach the wrong person, so staff call instead.',
    chart: 'Two charts have this name: MRN 10248 and MRN 10612. No birth date was said, and the number is on neither.',
    toDo: ['Ask for the birth date to find the right chart', 'Move the visit if needed'],
  },
  {
    id: 'samuel', received: ago(118), phone: '(555) 555-0129', name: 'Samuel Whitaker', dob: '1959-05-31', reason: 'Book a visit',
    category: 'scheduling', action: 'task',
    lines: ['This is Samuel Whitaker, May thirty-first, nineteen fifty-nine.', 'I am a patient there and I want to book a visit with Doctor Reed.', 'Thank you.'],
    heard: ['I am a patient there', 'book a visit'],
    why: 'An existing patient wants to book. They have opted out of texts, so the agent asks staff to call.',
    chart: 'Name and birth date match one chart. It says: no text messages.', match: { name: 'Samuel Whitaker', mrn: '10374' },
    toDo: ['Book a visit with Marcus Reed, MD'],
  },
  {
    id: 'eleanor', received: ago(140), phone: '(555) 555-0110', name: 'Eleanor Whitfield', dob: '1958-03-14', reason: 'Book a follow-up',
    category: 'scheduling', action: 'text', handledBy: 'Taylor Quinn',
    lines: ['Hello, Eleanor Whitfield, March fourteenth, nineteen fifty-eight.', 'I am a patient of yours and I need to book my next follow-up.', 'Bye now.'],
    heard: ['a patient of yours', 'book my next follow-up'],
    why: 'An existing patient wants to book a visit.',
    chart: 'Name and birth date match one chart, and the call came from the number on it.', match: { name: 'Eleanor Whitfield', mrn: '10241' },
  },
  {
    id: 'hannah', received: ago(163), phone: '(555) 555-0122', name: 'Hannah Fitzgerald', dob: '1992-08-15', reason: 'Move a visit',
    category: 'scheduling', action: 'text', handledBy: 'Taylor Quinn', failed: 'The phone company reported that this number does not take texts. Nothing reached the caller.',
    lines: ['Hi, this is Hannah Fitzgerald, August fifteenth, nineteen ninety-two.', 'I am a patient and I need to move my visit to another day.', 'Thanks.'],
    heard: ['I am a patient', 'move my visit'],
    why: 'An existing patient wants to move a visit.',
    chart: 'Name and birth date match one chart, and the call came from the number on it.', match: { name: 'Hannah Fitzgerald', mrn: '10325' },
    toDo: ['Move the visit', 'Ask for a mobile number that takes texts'],
  },
];
