/**
 * The Self Check-in Agent as a design: today's visits of the dummy schedule (`dummy-data/data/schedule.ts` books the
 * same ones) and how far each patient got on their phone or the lobby tablet. No agent exists behind it, so it shows
 * only on the dummy data and is dropped from every build that uses the real API.
 */

/** The tablet stands here, and finds only today's visits at this place. */
export const TABLET_AT = 'GastroEMR Endoscopy Center';

export const FORMS = [
  { id: 'privacy', name: 'Privacy notice', text: 'This says how the clinic may use and share your health information, and how you can see it or ask us to correct it. (Sample wording. The clinic supplies the final form.)' },
  { id: 'insurance', name: 'Insurance and payment form', text: 'This lets the clinic bill your insurance and send it what it needs to pay for your visit. You pay what the plan does not cover. (Sample wording. The clinic supplies the final form.)' },
] as const;
export type FormId = (typeof FORMS)[number]['id'];

/**
 * Forms a patient new to the practice fills in, as one more item of check-in. The agent stores the answers and never
 * judges them: a nurse reads them before the visit. (Sample questions. The clinic supplies the final forms.)
 */
export const INTAKE_FORMS = [
  { id: 'history', name: 'Medical history', questions: ['Have you had surgery on your stomach or bowel?', 'Do you have diabetes, heart disease or lung disease?'] },
  { id: 'medicines', name: 'Medicines and allergies', questions: ['Do you take a blood thinner?', 'Are you allergic to any medicine?'] },
] as const;
export type IntakeId = (typeof INTAKE_FORMS)[number]['id'];

export interface CheckIn {
  /** Where they checked in: at home from the link, or on the tablet. Missing until they start. */
  from?: 'link' | 'tablet';
  /** A photo of their photo ID. Every patient is asked, and the copy is saved in the chart. The agent does not judge it. */
  photoId?: boolean;
  card?: 'same' | 'new';
  /** Both sides of the second insurance card, when the chart has a second plan. */
  card2?: boolean;
  signed?: FormId[];
  /** New patient forms filled in, and the questions answered Yes, for the nurse. */
  intake?: IntakeId[];
  intakeYes?: string[];
  copay?: 'paid' | 'desk';
  /** They paid the balance on the account with the copay. */
  balancePaid?: boolean;
  /** They got to the end. */
  finished?: boolean;
  /** When the check-in was finished, as shown. With `from` or the staff member it makes the line "Checked in by". */
  finishedAt?: string;
  /** They tapped "I am here" on the link. The link works from anywhere, so this is what they say, not Arrived. */
  here?: boolean;
  /** Seen at the clinic: checked in on the tablet there, or marked by staff. */
  arrived?: boolean;
  /** Why the front desk has to step in. */
  help?: string;
  /** Why the agent did not send the link: every message is filled in and checked before it goes out. */
  unsent?: string;
}

export interface CheckInVisit {
  id: string;
  mrn: string;
  first: string;
  last: string;
  /** Nina Sorensen, whose fax still waits: when in the days after it this sample is. Shown under the name. */
  later?: string;
  dob: string;
  phone: string;
  time: string;
  type: string;
  location: string;
  /** Needs a nurse and a clinician's consent talk before it starts. */
  procedure?: boolean;
  /** A second plan on the chart: check-in asks for that card too. */
  secondPlan?: string;
  /** First visit to the practice: check-in adds the new patient forms. */
  newPatient?: boolean;
  /**
   * The estimate staff approved for this visit (Schedule > Coverage run): what check-in asks the patient to pay.
   * Missing while no estimate is approved. Then there is no amount, and the payment waits for the desk: never $0.
   */
  estimate?: { amount: string; approvedBy: string };
  /** A balance on the patient's account from earlier visits. Check-in flags it, and the patient can pay it with the copay. */
  balance?: string;
  checkIn: CheckIn;
  /** What happened before the demo started. Times are counted from the visit, so they fit any hour of the day. */
  history: [when: string, text: string][];
  /** The visit has started or is over. */
  past?: boolean;
}

/** The link offers "I am here" from this many minutes before the visit, on its day. */
export const HERE_FROM = 30;
/** In Settings > AI Agents. While it does not answer, the tablet offers only the front desk for payment. */
export const CARD_READER = 'Card reader at the tablet';

/** Read from a new card's photo, beside what is on file. `copay`: what the new plan answered when it was checked then and there. */
export const CARD_ON_FILE = { plan: 'Blue Horizon Health PPO', member: 'BHH2045518' };
export const CARD_NEW = { plan: 'Summit Mutual PPO', member: 'SMT8830127', copay: '$30.00' };
/** The sample staff member who finishes a check-in at the desk. */
export const DESK_STAFF = 'Taylor Quinn';

const LINK: [string, string] = ['Day before', 'The agent sent the check-in link'];
/** A tap on the link, then the person who saw them. */
const here = (tapped: number): [string, string][] => [[`${tapped} min early`, 'The patient tapped "I am here" on the link'], [`${tapped - 2} min early`, 'The front desk saw the patient. Marked Arrived']];
const approved = (amount: string) => ({ amount, approvedBy: 'Casey Lane' });
const ALL_DONE: CheckIn = { photoId: true, card: 'same', signed: ['privacy', 'insurance'], copay: 'paid', finished: true, arrived: true };

export const SAMPLE_CHECK_INS: CheckInVisit[] = [
  {
    id: 'grace', mrn: '10255', first: 'Grace', last: 'Lindqvist', dob: '1965-11-23', phone: '(555) 555-0112', time: '08:00', type: 'Colonoscopy', location: TABLET_AT, procedure: true, past: true, estimate: approved('$120.00'), balance: '$20.00',
    checkIn: { ...ALL_DONE, from: 'link', balancePaid: true, finishedAt: 'the day before, 06:12 PM' }, history: [LINK, ['Day before', 'The patient finished every step at home, and paid the copay and the $20.00 balance'], ...here(20)],
  },
  {
    id: 'isaac', mrn: '10290', first: 'Isaac', last: 'Thornton', dob: '1967-09-28', phone: '(555) 555-0117', time: '08:30', type: 'EGD', location: TABLET_AT, procedure: true, past: true, estimate: approved('$75.00'),
    checkIn: { ...ALL_DONE, from: 'tablet', finishedAt: '08:05 AM' }, history: [LINK, ['25 min early', 'The patient checked in on the tablet. Marked Arrived']],
  },
  {
    id: 'theodore', mrn: '10360', first: 'Theodore', last: 'Banks', dob: '1963-09-01', phone: '(555) 555-0127', time: '10:00', type: 'Follow-up visit', location: 'GastroEMR West Clinic', past: true,
    checkIn: { ...ALL_DONE, from: 'link', copay: 'desk', finishedAt: '07:48 AM' }, history: [LINK, ['Morning of the visit', 'The patient finished at home. No estimate is approved for this visit, so the payment waits for the desk'], ...here(10)],
  },
  {
    id: 'henry', mrn: '10262', first: 'Henry', last: 'Castellano', dob: '1949-06-09', phone: '(555) 555-0113', time: '11:30', type: 'Hepatology consult', location: 'GastroEMR West Clinic', estimate: approved('$40.00'),
    checkIn: { ...ALL_DONE, from: 'link', card: 'new', finishedAt: '09:02 AM' }, history: [LINK, ['Morning of the visit', 'The patient photographed a new insurance card. The agent checked it with the plan then and there: active, copay $30.00'], ['Morning of the visit', 'The patient paid the $30.00 copay and finished at home'], ...here(15), ['13 min early', 'The new insurance card does not match the one on file']],
  },
  {
    id: 'lucille', mrn: '10297', first: 'Lucille', last: 'Abernathy', dob: '1944-02-11', phone: '(555) 555-0118', time: '13:00', type: 'Flexible sigmoidoscopy', location: TABLET_AT, procedure: true, estimate: approved('$60.00'), balance: '$25.00',
    checkIn: { ...ALL_DONE, from: 'link', arrived: false, finishedAt: 'the day before, 07:30 PM' }, history: [LINK, ['Day before', 'The patient finished every step at home and paid the copay. The $25.00 balance on the account was not paid']],
  },
  {
    id: 'george', mrn: '10332', first: 'George', last: 'Pemberton', dob: '1956-01-03', phone: '(555) 555-0123', time: '13:45', type: 'Colonoscopy', location: TABLET_AT, procedure: true, estimate: approved('$45.00'), balance: '$35.00', secondPlan: 'Northstar Insurance PPO', newPatient: true,
    checkIn: { unsent: 'The message had an empty field: [Clinic address].' },
    history: [['Day before', 'The agent did not send the check-in link: the message had an empty field, [Clinic address]. The front desk was told']],
  },
  {
    id: 'nadia', mrn: '10367', first: 'Nadia', last: 'Petrov', dob: '1977-12-20', phone: '(555) 555-0128', time: '14:30', type: 'EGD', location: TABLET_AT, procedure: true, estimate: approved('$75.00'),
    checkIn: { from: 'link', photoId: true, card: 'same', signed: ['privacy'], help: 'The patient did not sign the insurance and payment form.' },
    history: [LINK, ['Day before', 'The patient started at home and skipped the insurance and payment form'], ['Day before', 'The agent stopped and asked the front desk to help']],
  },
  // Not on today's schedule: her visit is on the coverage run's day. The estimate is the one from that run.
  {
    id: 'nina', mrn: '10409', first: 'Nina', last: 'Sorensen', later: 'Later: on the visit day', dob: '1976-02-08', phone: '(555) 555-0843', time: '15:30', type: 'New patient visit', location: 'GastroEMR Main Clinic', newPatient: true, estimate: approved('$40.00'),
    checkIn: {}, history: [LINK],
  },
];
