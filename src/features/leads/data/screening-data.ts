/**
 * The Website lead agent as a design: the questions the "Request a visit" page asks, and sample requests. A request
 * from the website or a QR card is a lead (a new patient self-referral). A referral is a patient sent by another
 * physician and lives in Referrals. After the 29 Dec 2026 call no answer makes a lead urgent: every lead is called
 * within 24 hours, in one queue.
 * No agent exists behind it, so it shows only on the dummy data (`dummy-data/data/leads.ts` lists the leads it made)
 * and is dropped from every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';

export const CLINIC = { name: 'GastroEMR Main Clinic', provider: 'Marcus Reed, MD', phone: '(555) 555-0100' };

/** One button each on the page a phone opens. */
export const VISIT_TYPES = [
  { label: 'New patient visit', hint: 'See a specialist about a stomach or bowel problem' },
  { label: 'Colonoscopy screening', hint: 'A routine screening, with no symptoms' },
  { label: 'Follow-up visit', hint: 'You have been seen here before' },
];

/** Sample questions. The practice sets the final ones. The answers only inform the person who calls: none makes a lead urgent. */
export const REASONS = ['Blood in the stool', 'Losing weight without trying', 'Trouble swallowing', 'Belly pain most days', 'Something else'];
/** Every lead is called within this many hours, whatever it says. */
export const CALL_WITHIN_HOURS = 24;
/** How many reach-outs the lead list has a column for. */
export const REACH_OUTS = ['1st', '2nd', '3rd'] as const;
export const YES_NO = ['Yes', 'No', 'Not sure'] as const;
export const PLANS = ['Blue Shield PPO', 'HealthFirst HMO', 'Medicare', 'No insurance', 'Not sure'];
export const WANTS = ['As soon as possible', 'Mornings', 'Afternoons'];

/**
 * The offices that hand out cards, and the pages that carry the website link. Each has its own short code in the web address, so every request
 * says which office it came from, and the clinic can see whether an office hands its cards out. The code never
 * changes once cards are printed.
 */
export const OFFICES = [
  { code: 'lakeside', name: 'Lakeside Family Medicine', source: 'QR card' },
  { code: 'harbor', name: 'Harborview Internal Medicine', source: 'QR card' },
  { code: 'northgate', name: 'Northgate Primary Care', source: 'Website link' },
  { code: 'valley', name: 'Valley Internal Medicine', source: 'Website link' },
] as const;

/** The office a request page was opened for. An address with no code, or one we do not know, counts for the first office. */
export const officeFor = (code: string | null, from: string | null = null) =>
  OFFICES.find((office) => office.code === code) ?? (from === 'link' ? OFFICES[2] : OFFICES[0]);

/** Three sample visit times, for the appointment a sample lead was booked for: 9:30, 11:00 and 2:15 on the next three working days. */
export function openTimes(from = dayjs()): string[] {
  const times: string[] = [];
  for (let day = from.add(1, 'day'); times.length < 3; day = day.add(1, 'day')) {
    if (day.day() === 0 || day.day() === 6) continue;
    const [hour, minute] = [[9, 30], [11, 0], [14, 15]][times.length];
    times.push(day.hour(hour).minute(minute).second(0).millisecond(0).toISOString());
  }
  return times;
}
export const shownTime = (time: string) => dayjs(time).format('ddd, MMM D [at] h:mm A');

export interface Answers {
  /** Which of `REASONS` bring them in. Missing until the questions are answered. */
  reasons?: string[];
  colonoscopy?: string;
  thinner?: string;
  plan?: string;
}

export interface ReachOut { at: string; by: string; result: string }

export interface Screening {
  phone: string;
  first: string;
  last: string;
  /** Empty until the last step: name and phone are saved first, so there is someone to call back. */
  dob: string;
  email: string;
  received: string;
  source: 'QR card' | 'Website link';
  /** The office whose card or link it was. */
  office: string;
  visit: string;
  answers: Answers;
  /** When they would like to come. A request, never a booking: the front desk call and schedule. */
  wants?: string;
  /** The visit the front desk booked for this lead on the call. The agent never books one. */
  appointment?: string;
  /** The same phone sent the form again. Kept as one lead. */
  sentTwice?: boolean;
  /** Sample reach-outs already made by staff, oldest first: when, and what came of it. */
  reachOuts?: ReachOut[];
}

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();

export const SAMPLE_SCREENINGS: Screening[] = [
  {
    phone: '(555) 555-0841', first: 'Rosa', last: 'Delgado', dob: '', email: '', received: ago(6),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'New patient visit', answers: {},
  },
  {
    phone: '(555) 555-0842', first: 'Hector', last: 'Alvarez', dob: '1968-09-12', email: 'hector.alvarez@example.com', received: ago(48),
    source: 'Website link', office: 'Northgate Primary Care', visit: 'New patient visit', wants: 'Mornings',
    answers: { reasons: ['Blood in the stool', 'Losing weight without trying'], colonoscopy: 'No', thinner: 'Yes', plan: 'HealthFirst HMO' },
    reachOuts: [{ at: ago(30), by: 'Front desk', result: 'No answer, voicemail left' }],
  },
  {
    phone: '(555) 555-0843', first: 'Nina', last: 'Sorensen', dob: '1976-02-08', email: 'nina.sorensen@example.com', received: ago(125),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'Colonoscopy screening', wants: 'As soon as possible', sentTwice: true,
    answers: { reasons: ['Something else'], colonoscopy: 'No', thinner: 'No', plan: 'Blue Shield PPO' },
  },
  {
    phone: '(555) 555-0845', first: 'Owen', last: 'Bradley', dob: '1981-04-22', email: 'owen.bradley@example.com', received: ago(75),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'New patient visit', wants: 'Mornings', appointment: openTimes()[1],
    answers: { reasons: ['Belly pain most days'], colonoscopy: 'Yes', thinner: 'No', plan: 'Blue Shield PPO' },
    reachOuts: [{ at: ago(20), by: 'Front desk', result: 'Reached, visit booked' }],
  },
  // The same office faxed a referral for a Becker with this phone and no birth date (`AGENT-NO-DOB`): a possible match, for a person to decide.
  {
    phone: '(555) 555-0162', first: 'Thomas', last: 'Becker', dob: '1971-06-03', email: 'thomas.becker@example.com', received: ago(34),
    source: 'Website link', office: 'Valley Internal Medicine', visit: 'Colonoscopy screening', wants: 'Afternoons',
    answers: { reasons: ['Something else'], colonoscopy: 'No', thinner: 'No', plan: 'Medicare' },
  },
  {
    phone: '(555) 555-0844', first: 'Gabriel', last: 'Stone', dob: '', email: '', received: ago(190),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'Follow-up visit', answers: {},
    reachOuts: [{ at: ago(150), by: 'Front desk', result: 'No answer' }, { at: ago(40), by: 'Front desk', result: 'No answer, text sent' }],
  },
];
