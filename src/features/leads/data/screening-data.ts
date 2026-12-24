/**
 * The Referral Screening Agent as a design: the questions the "Request a visit" page asks, and four sample requests.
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

/** Sample questions. The clinic's clinician writes the final ones and decides which answers are urgent. */
export const EMERGENCY_SIGNS = ['Vomiting blood', 'Black or very bloody stool', 'Severe belly pain that does not stop', 'Fainting or chest pain'];
export const PROMPT_SIGNS = ['Blood in the stool', 'Losing weight without trying', 'Trouble swallowing', 'Belly pain most days'];
export const YES_NO = ['Yes', 'No', 'Not sure'] as const;
export const PLANS = ['Blue Shield PPO', 'HealthFirst HMO', 'Medicare', 'No insurance', 'Not sure'];
export const WANTS = ['As soon as possible', 'Mornings', 'Afternoons'];

export interface Answers {
  /** "Do you have any of these right now?" Not answered yet when missing. */
  emergency?: boolean;
  /** Which of `PROMPT_SIGNS`, in the last month. Missing until the page is sent. */
  signs?: string[];
  colonoscopy?: string;
  thinner?: string;
  plan?: string;
}

export interface Screening {
  phone: string;
  first: string;
  last: string;
  /** Empty until the last step: name and phone are saved first, so there is someone to call back. */
  dob: string;
  email: string;
  received: string;
  source: 'QR card' | 'Referral link';
  /** The office whose card or link it was. */
  office: string;
  visit: string;
  answers: Answers;
  /** When they would like to come. A request, never a booking. */
  wants?: string;
  /** The same phone sent the form again. Kept as one lead. */
  sentTwice?: boolean;
}

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();

export const SAMPLE_SCREENINGS: Screening[] = [
  {
    phone: '(555) 555-0841', first: 'Rosa', last: 'Delgado', dob: '', email: '', received: ago(6),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'New patient visit', answers: { emergency: true },
  },
  {
    phone: '(555) 555-0842', first: 'Hector', last: 'Alvarez', dob: '1968-09-12', email: 'hector.alvarez@example.com', received: ago(48),
    source: 'Referral link', office: 'Northgate Primary Care', visit: 'New patient visit', wants: 'Mornings',
    answers: { emergency: false, signs: ['Blood in the stool', 'Losing weight without trying'], colonoscopy: 'No', thinner: 'Yes', plan: 'HealthFirst HMO' },
  },
  {
    phone: '(555) 555-0843', first: 'Nina', last: 'Petrov', dob: '1976-02-08', email: 'nina.petrov@example.com', received: ago(125),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'Colonoscopy screening', wants: 'As soon as possible', sentTwice: true,
    answers: { emergency: false, signs: [], colonoscopy: 'No', thinner: 'No', plan: 'Blue Shield PPO' },
  },
  {
    phone: '(555) 555-0844', first: 'Gabriel', last: 'Stone', dob: '', email: '', received: ago(190),
    source: 'QR card', office: 'Lakeside Family Medicine', visit: 'Follow-up visit', answers: {},
  },
];
