/**
 * The Self Check-in Agent as a design: today's visits of the dummy schedule (`dummy-data/data/schedule.ts` books the
 * same ones) and how far each patient got on their phone or the lobby tablet. No agent exists behind it, so it shows
 * only on the dummy data and is dropped from every build that uses the real API.
 */

/** The tablet stands here, and finds only today's visits at this place. */
export const TABLET_AT = 'GastroEMR Endoscopy Center';
export const COPAY = '$30.00';

export const FORMS = [
  { id: 'privacy', name: 'Privacy notice', text: 'This says how the clinic may use and share your health information, and how you can see it or ask us to correct it. (Sample wording. The clinic supplies the final form.)' },
  { id: 'insurance', name: 'Insurance and payment form', text: 'This lets the clinic bill your insurance and send it what it needs to pay for your visit. You pay what the plan does not cover. (Sample wording. The clinic supplies the final form.)' },
] as const;
export type FormId = (typeof FORMS)[number]['id'];

export interface CheckIn {
  /** Where they checked in: at home from the link, or on the tablet. Missing until they start. */
  from?: 'link' | 'tablet';
  /** A photo of their photo ID. Staff compare it with the chart; the agent does not judge it. */
  photoId?: boolean;
  card?: 'same' | 'new';
  signed?: FormId[];
  copay?: 'paid' | 'desk';
  /** They got to the end. */
  finished?: boolean;
  arrived?: boolean;
  /** Why the front desk has to step in. */
  help?: string;
}

export interface CheckInVisit {
  id: string;
  mrn: string;
  first: string;
  last: string;
  dob: string;
  phone: string;
  time: string;
  type: string;
  location: string;
  /** Needs a nurse and a clinician's consent talk before it starts. */
  procedure?: boolean;
  checkIn: CheckIn;
  /** What happened before the demo started. Times are counted from the visit, so they fit any hour of the day. */
  history: [when: string, text: string][];
  /** The visit has started or is over. */
  past?: boolean;
}

/** Read from a new card's photo, beside what is on file. */
export const CARD_ON_FILE = { plan: 'Blue Horizon Health PPO', member: 'BHH2045518' };
export const CARD_NEW = { plan: 'Summit Mutual PPO', member: 'SMT8830127' };

const LINK: [string, string] = ['Day before', 'The agent sent the check-in link'];
const ALL_DONE: CheckIn = { photoId: true, card: 'same', signed: ['privacy', 'insurance'], copay: 'paid', finished: true, arrived: true };

export const SAMPLE_CHECK_INS: CheckInVisit[] = [
  {
    id: 'grace', mrn: '10255', first: 'Grace', last: 'Lindqvist', dob: '1965-11-23', phone: '(555) 555-0112', time: '08:00', type: 'Colonoscopy', location: TABLET_AT, procedure: true, past: true,
    checkIn: { ...ALL_DONE, from: 'link' }, history: [LINK, ['Day before', 'The patient finished every step at home'], ['20 min early', 'The patient tapped "I am here". Marked Arrived']],
  },
  {
    id: 'isaac', mrn: '10290', first: 'Isaac', last: 'Thornton', dob: '1967-09-28', phone: '(555) 555-0117', time: '08:30', type: 'EGD', location: TABLET_AT, procedure: true, past: true,
    checkIn: { ...ALL_DONE, from: 'tablet' }, history: [LINK, ['25 min early', 'The patient checked in on the tablet. Marked Arrived']],
  },
  {
    id: 'theodore', mrn: '10360', first: 'Theodore', last: 'Banks', dob: '1963-09-01', phone: '(555) 555-0127', time: '10:00', type: 'Follow-up visit', location: 'GastroEMR West Clinic', past: true,
    checkIn: { ...ALL_DONE, from: 'link', copay: 'desk' }, history: [LINK, ['Morning of the visit', 'The patient finished at home and chose to pay at the desk'], ['10 min early', 'The patient tapped "I am here". Marked Arrived']],
  },
  {
    id: 'henry', mrn: '10262', first: 'Henry', last: 'Castellano', dob: '1949-06-09', phone: '(555) 555-0113', time: '11:30', type: 'Hepatology consult', location: 'GastroEMR West Clinic',
    checkIn: { ...ALL_DONE, from: 'link', card: 'new', copay: 'desk' }, history: [LINK, ['Morning of the visit', 'The patient finished at home with a new insurance card, so the copay waits for the desk'], ['15 min early', 'The patient tapped "I am here". Marked Arrived'], ['15 min early', 'The new insurance card does not match the one on file']],
  },
  {
    id: 'lucille', mrn: '10297', first: 'Lucille', last: 'Abernathy', dob: '1944-02-11', phone: '(555) 555-0118', time: '13:00', type: 'Flexible sigmoidoscopy', location: TABLET_AT, procedure: true,
    checkIn: { ...ALL_DONE, from: 'link', arrived: false }, history: [LINK, ['Day before', 'The patient finished every step at home']],
  },
  {
    id: 'george', mrn: '10332', first: 'George', last: 'Pemberton', dob: '1956-01-03', phone: '(555) 555-0123', time: '13:45', type: 'Colonoscopy', location: TABLET_AT, procedure: true,
    checkIn: {}, history: [LINK],
  },
  {
    id: 'nadia', mrn: '10367', first: 'Nadia', last: 'Petrov', dob: '1977-12-20', phone: '(555) 555-0128', time: '14:30', type: 'EGD', location: TABLET_AT, procedure: true,
    checkIn: { from: 'link', photoId: true, card: 'same', signed: ['privacy'], help: 'The patient did not sign the insurance and payment form.' },
    history: [LINK, ['Day before', 'The patient started at home and skipped the insurance and payment form'], ['Day before', 'The agent stopped and asked the front desk to help']],
  },
];
