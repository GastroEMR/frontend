/**
 * The Insurance and Estimate Agent as a design: one day of sample visits, what
 * the payer would have said about each, and what the agent would have made of
 * it. No agent exists behind it, so it shows only on the dummy data
 * (`dummy-data/data/schedule.ts` books the same visits) and is dropped from
 * every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';

/** `ended`: the insurance is inactive. The screens say "Inactive". */
export type CoverState = 'active' | 'ended' | 'waiting' | 'failed' | 'none';

export interface Benefits {
  deductible: number;
  /** Percent. */
  coinsurance: number;
  copay: number;
  /** Left before the yearly maximum; null = the plan has none (Medicare), which is not the same as 0. */
  yearlyMax: number | null;
}

/** One service. Two on a visit are alternatives, only one of them billed, unless the visit says `together`. */
export interface EstimateLine {
  name: string;
  code: string;
  price: number;
  /** The same thing in the patient's words, when there is a choice to explain. */
  plain?: string;
}

export interface CoverageNote {
  title: string;
  text: string;
  /** Good news, not a warning. */
  good?: boolean;
  /** Who gets the task, when there is one to create. */
  task?: string;
}

export interface CoverageVisit {
  id: string;
  mrn: string;
  name: string;
  /** Nina Sorensen, whose fax still waits: when in the days after it this sample is. Shown under the name. */
  later?: string;
  time: string;
  /** An appointment type and a provider of the dummy schedule, by name. */
  type: string;
  provider: string;
  payer: string;
  cover: CoverState;
  /** The list's one-line reason to open the visit. */
  check: string;
  /** What the payer answered; the third entry marks a value someone has to act on. */
  facts: [label: string, value: string, flagged?: boolean][];
  summary?: string;
  notes?: CoverageNote[];
  lines?: EstimateLine[];
  /** Every line is billed, in this order: the first uses up the deductible and the copay before the next. */
  together?: boolean;
  /** A preventive screening colonoscopy: no deductible is charged, whatever the plan has left. */
  screening?: boolean;
  /** Missing while the payer has not sent the figures: nothing is priced then. */
  benefits?: Benefits;
  /** The payer left the deductible, coinsurance and copay out; staff can type them in. */
  askFigures?: { yearlyMax: number };
  /** Why there is no amount, when typing figures would not help. */
  blocked?: string;
  /** Not covered by the plan: a flat price the patient pays us directly. */
  cash?: { name: string; price: number };
  /** Who else sends a bill for this visit. */
  others?: string;
  /** What the front desk needs to know besides the amount. */
  desk?: string;
  /** Nothing to estimate: what a person has to do instead. */
  stop?: { title: string; text: string; action: string; done: string };
  /** Approved before the demo started. */
  approvedBy?: string;
  /** What the plan answers when it is asked again, when that differs: the figures, and the facts they replace by label. */
  recheck?: { benefits: Benefits; facts: [label: string, value: string][] };
}

/**
 * The day on screen: the first weekday at least five days ahead, inside the
 * week the agent checks and on or after the start of the authorization the fax
 * agent files for Daniel Okafor.
 */
export const COVERAGE_OFFSET = [5, 6, 7].find((offset) => ![0, 6].includes(dayjs().add(offset, 'day').day())) ?? 5;
export const COVERAGE_DAY = dayjs().add(COVERAGE_OFFSET, 'day').startOf('day');

/** The visit's start as the app shows a time. */
export const clockOf = (visit: Pick<CoverageVisit, 'time'>) => dayjs(`${COVERAGE_DAY.format('YYYY-MM-DD')}T${visit.time}`).format(TIME_FORMAT);

/** The run was yesterday, so whatever staff approve in the demo comes after it at any hour. */
export const CHECKED_ON = dayjs().subtract(1, 'day').format(DATE_FORMAT);

const shown = (offset: number) => dayjs().add(offset, 'day').format(DATE_FORMAT);
const NOT_NEEDED: CoverageVisit['facts'] = [['Primary care referral', 'Not required'], ['Authorization', 'Not required']];
const FOLLOW_UP: EstimateLine = { name: 'Follow-up visit', code: '99213', price: 98 };

export const SAMPLE_COVERAGE: CoverageVisit[] = [
  {
    id: 'daniel', mrn: '10248', name: 'Daniel Okafor', time: '08:00', type: 'Colonoscopy', provider: 'Olivia Bennett, MD',
    payer: 'Summit Mutual PPO', cover: 'active', check: 'Two possible amounts',
    summary: 'Coverage is active and the authorization is on file. The price depends on whether a tissue sample is taken, so the patient sees both amounts.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Summit Mutual PPO'], ['Member ID', 'SMT4471902'], ['Network', 'In network'], ['Deductible left', '$350 of $1,500'],
      ['Coinsurance', '20%'], ['Copay', '$50 per visit'], ['Yearly maximum left', '$3,200 of $6,000'], ['Primary care referral', 'Not required'], ['Authorization', 'Required, on file'],
    ],
    notes: [{ good: true, title: 'Authorization A-5527190 is on file', text: `It came in by fax. Valid ${shown(5)} to ${shown(95)}, which covers this visit.` }],
    benefits: { deductible: 350, coinsurance: 20, copay: 50, yearlyMax: 3200 },
    lines: [
      { name: 'Colonoscopy, exam only', code: '45378', price: 420, plain: 'Exam only' },
      { name: 'Colonoscopy with tissue sample', code: '45380', price: 510, plain: 'If the doctor takes a tissue sample' },
    ],
    others: 'The facility and the anesthesia team send their own bills. So does the lab, if a sample is taken.',
    desk: 'Authorization on file. Facility, anesthesia and pathology bill separately.',
  },
  {
    id: 'eleanor', mrn: '10241', name: 'Eleanor Whitfield', time: '08:30', type: 'EGD', provider: 'Marcus Reed, MD',
    payer: 'Blue Horizon Health PPO', cover: 'active', check: 'Nothing', approvedBy: 'Casey Lane',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Blue Horizon Health PPO'], ['Member ID', 'BHH3307714'], ['Network', 'In network'], ['Deductible left', '$120 of $1,000'],
      ['Coinsurance', '20%'], ['Copay', '$40 per visit'], ['Yearly maximum left', '$2,750 of $5,000'], ...NOT_NEEDED,
    ],
    benefits: { deductible: 120, coinsurance: 20, copay: 40, yearlyMax: 2750 },
    // Another claim reached the plan since the morning run, so the deductible is now met.
    recheck: { benefits: { deductible: 0, coinsurance: 20, copay: 40, yearlyMax: 2630 }, facts: [['Deductible left', '$0 of $1,000'], ['Yearly maximum left', '$2,630 of $5,000']] },
    lines: [
      { name: 'Upper endoscopy, exam only', code: '43235', price: 280, plain: 'Exam only' },
      { name: 'Upper endoscopy with tissue sample', code: '43239', price: 330, plain: 'If the doctor takes a tissue sample' },
    ],
    others: 'The facility and the anesthesia team send their own bills. So does the lab, if a sample is taken.',
    desk: 'Facility, anesthesia and pathology bill separately.',
  },
  {
    id: 'beatrice', mrn: '10311', name: 'Beatrice Kowalski', time: '09:00', type: 'New patient visit', provider: 'Olivia Bennett, MD',
    payer: 'Blue Horizon Health HMO', cover: 'active', check: 'Primary care referral',
    summary: 'Coverage is active. This plan needs a referral entered by the primary care doctor, and none is on file.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Blue Horizon Health HMO'], ['Member ID', 'BHH6120945'], ['Network', 'In network'], ['Deductible left', '$0'],
      ['Coinsurance', '0%'], ['Copay', '$45 per visit'], ['Yearly maximum left', '$2,900 of $4,500'], ['Primary care referral', 'Required, not on file', true], ['Authorization', 'Not required'],
    ],
    notes: [{ title: 'Primary care referral is missing', text: "A doctor's recommendation does not count. The primary care office must enter the referral with the plan.", task: 'the front desk' }],
    benefits: { deductible: 0, coinsurance: 0, copay: 45, yearlyMax: 2900 },
    lines: [{ name: 'New patient visit', code: '99204', price: 190 }],
    desk: 'Primary care referral not on file.',
  },
  {
    id: 'maya', mrn: '10269', name: 'Maya Deshmukh', time: '09:30', type: 'Follow-up visit', provider: 'Priya Nair, MD',
    payer: 'Northstar Insurance PPO', cover: 'active', check: 'Payer left out figures',
    summary: 'Coverage is active, but the payer did not send the deductible, coinsurance or copay. The agent has not guessed, so there is no amount yet.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Northstar Insurance PPO'], ['Member ID', 'NSI7730416'], ['Network', 'In network'], ['Deductible left', 'Not sent', true],
      ['Coinsurance', 'Not sent', true], ['Copay', 'Not sent', true], ['Yearly maximum left', '$1,850 of $5,000'], ...NOT_NEEDED,
    ],
    notes: [{ title: 'Someone needs to ask the payer', text: 'Call the provider line on the insurance card, or look in the payer portal.', task: 'billing' }],
    askFigures: { yearlyMax: 1850 },
    lines: [{ name: 'Follow-up visit', code: '99214', price: 140 }],
    desk: 'Deductible, coinsurance and copay were entered by staff.',
  },
  {
    id: 'victor', mrn: '10318', name: 'Victor Santana', time: '10:00', type: 'Follow-up visit', provider: 'Marcus Reed, MD',
    payer: 'Summit Mutual PPO', cover: 'ended', check: 'Inactive, patient not reached',
    facts: [['Coverage', `Inactive since ${shown(-23)}`, true], ['Plan', 'Summit Mutual PPO'], ['Member ID', 'SMT2093358'], ['Other insurance on file', 'None'], ['Calls to the patient', '2, no answer. Voicemail left', true]],
    stop: {
      title: `The insurance is inactive since ${shown(-23)}. The agent did not reach the patient.`,
      text: 'The agent called the patient twice for the new insurance details and left a voicemail. Nobody answered, so there is no estimate yet. The front desk collect the insurance card and update the details. The agent then runs the coverage check again.',
      action: 'Create task: collect the insurance card', done: 'Task created for the front desk',
    },
    desk: 'The insurance is inactive and the patient was not reached. Collect the insurance card and update the details.',
  },
  {
    id: 'clara', mrn: '10353', name: 'Clara Johansson', time: '10:30', type: 'Infusion', provider: 'Samuel Ortiz, NP',
    payer: 'Summit Mutual PPO', cover: 'active', check: 'No contract price',
    summary: 'Coverage is active, but our price list has no Summit Mutual price for the infusion drug. The agent does not borrow a price from another payer, so there is no amount.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Summit Mutual PPO'], ['Member ID', 'SMT8814026'], ['Network', 'In network'], ['Deductible left', '$0'],
      ['Coinsurance', '10%'], ['Copay', '$0'], ['Yearly maximum left', '$1,400 of $6,000'], ['Primary care referral', 'Not required'], ['Authorization', 'Required, on file'],
    ],
    notes: [{ title: 'No contract price for J1745', text: 'Billing adds the Summit Mutual price to the price list. The agent then prices the visit again.', task: 'billing' }],
    blocked: 'Billing has to add the price first.',
  },
  {
    id: 'walter', mrn: '10276', name: 'Walter Novak', time: '11:00', type: 'EGD', provider: 'Olivia Bennett, MD',
    payer: 'Blue Horizon Health PPO', cover: 'waiting', check: 'Nothing yet',
    facts: [['Coverage', 'Not known yet'], ['Plan on file', 'Blue Horizon Health PPO'], ['Member ID', 'BHH5510728']],
    stop: {
      title: 'The payer has not answered yet.',
      text: 'This does not mean the patient is not covered. The agent asks again every two hours and prepares the estimate when the reply arrives.',
      action: 'Ask again now', done: 'Asked again, and still no answer. Billing has a task to call the payer today if nothing arrives',
    },
    desk: 'The payer has not answered. This does not mean the patient is not covered.',
  },
  {
    id: 'samuel', mrn: '10374', name: 'Samuel Whitaker', time: '11:30', type: 'Follow-up visit', provider: 'Priya Nair, MD',
    payer: 'Northstar Insurance PPO', cover: 'failed', check: 'Name or birth date',
    facts: [['Coverage', 'Could not check', true], ['Plan on file', 'Northstar Insurance PPO'], ['Member ID', 'NSI5128830']],
    stop: {
      title: 'The payer could not find this patient.',
      text: 'This does not mean the patient is not covered. The name, birth date or member ID may not match the card. Compare them with the card, then check again.',
      action: 'Create task: compare with the card', done: 'Task created for the front desk',
    },
    desk: 'The payer could not find this patient. Compare the name, birth date and member ID with the card.',
  },
  {
    id: 'hannah', mrn: '10325', name: 'Hannah Fitzgerald', time: '12:00', type: 'Colonoscopy', provider: 'Olivia Bennett, MD',
    payer: 'Northstar Insurance PPO', cover: 'active', check: 'Authorization missing', screening: true,
    summary: 'Coverage is active, but this plan needs an authorization for the procedure and none is on file. It is a preventive screening colonoscopy, so no deductible is charged.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Northstar Insurance PPO'], ['Member ID', 'NSI6614208'], ['Network', 'In network'], ['Deductible left', '$200 of $1,000'],
      ['Coinsurance', '10%'], ['Copay', 'None'], ['Yearly maximum left', '$3,100 of $5,000'], ['Primary care referral', 'Not required'], ['Authorization', 'Required, not on file', true],
    ],
    notes: [{ title: 'Authorization is missing', text: 'The plan may refuse to pay without it. Get it before the visit. The amount below assumes the plan approves.', task: 'prior authorization' }],
    benefits: { deductible: 200, coinsurance: 10, copay: 0, yearlyMax: 3100 },
    lines: [
      { name: 'Colonoscopy, exam only', code: '45378', price: 420, plain: 'Exam only' },
      { name: 'Colonoscopy with tissue sample', code: '45380', price: 510, plain: 'If the doctor takes a tissue sample' },
    ],
    others: 'The facility and the anesthesia team send their own bills. So does the lab, if a sample is taken.',
    desk: 'Authorization not on file. Facility, anesthesia and pathology bill separately.',
  },
  {
    id: 'theodore', mrn: '10360', name: 'Theodore Banks', time: '12:30', type: 'Infusion', provider: 'Samuel Ortiz, NP',
    payer: 'Blue Horizon Health PPO', cover: 'active', check: 'Was inactive, checked again',
    summary: 'The insurance on file was inactive. The agent called the patient, got the new insurance details and ran the coverage check again: the new plan is active. Two services are billed for this visit. The first uses up the deductible and the copay, so the second has only coinsurance.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Blue Horizon Health PPO'], ['Member ID', 'BHH4183360'], ['Insurance before', `Summit Mutual PPO, inactive since ${shown(-40)}`], ['Network', 'In network'], ['Deductible left', '$100 of $1,000'],
      ['Coinsurance', '20%'], ['Copay', '$30 per visit'], ['Yearly maximum left', '$2,300 of $5,000'], ...NOT_NEEDED,
    ],
    notes: [{ good: true, title: 'The agent reached the patient and checked again', text: `Summit Mutual PPO was inactive. The agent called the patient on ${CHECKED_ON}, took the new plan and member ID, and ran the coverage check again. The old insurance is kept in the history. The front desk compares the card at check-in.` }],
    benefits: { deductible: 100, coinsurance: 20, copay: 30, yearlyMax: 2300 },
    together: true,
    lines: [
      { name: 'Infusion, first hour', code: '96365', price: 150, plain: 'Giving the infusion' },
      { name: 'Iron sucrose, 200 mg', code: 'J1756', price: 80, plain: 'The iron medicine' },
    ],
    desk: 'Covers the infusion and the medicine.',
  },
  {
    id: 'omar', mrn: '10304', name: 'Omar Haddad', time: '13:00', type: 'Follow-up visit', provider: 'Marcus Reed, MD',
    payer: 'Northstar Insurance PPO', cover: 'active', check: 'Yearly maximum',
    summary: 'The payer says this patient has reached the yearly maximum, so the plan should pay the full price.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Northstar Insurance PPO'], ['Member ID', 'NSI4402917'], ['Network', 'In network'], ['Deductible left', '$0'],
      ['Coinsurance', '20%'], ['Copay', '$30 per visit'], ['Yearly maximum left', '$0 of $5,000', true], ...NOT_NEEDED,
    ],
    notes: [
      { title: 'Yearly maximum reported as met', text: 'This figure can be out of date. Confirm it with the plan before telling the patient they owe nothing.', task: 'billing' },
      { title: "Workers' compensation may be the payer", text: 'The referral says the complaint began after an injury at work. If that is so, the health plan is not billed. Billing should ask the patient before this goes out.', task: 'billing' },
    ],
    benefits: { deductible: 0, coinsurance: 20, copay: 30, yearlyMax: 0 },
    lines: [FOLLOW_UP],
    desk: 'The payer reports the yearly maximum as met.',
  },
  {
    id: 'grace', mrn: '10255', name: 'Grace Lindqvist', time: '13:30', type: 'Follow-up visit', provider: 'Priya Nair, MD',
    payer: 'Medicare', cover: 'active', check: 'Second insurance',
    summary: 'Medicare is active and lists part of the deductible as unpaid. The patient also has a second plan that may pay it.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Medicare Part B'], ['Second insurance', 'On file, not checked', true], ['Network', 'Accepts Medicare'], ['Deductible left', '$257'],
      ['Coinsurance', '20%'], ['Copay', 'None'], ['Yearly maximum left', 'No yearly maximum'], ...NOT_NEEDED,
    ],
    notes: [
      { title: 'A second plan may pay this', text: 'The amount below is from Medicare alone. Billing should check the second plan before it goes out.', task: 'billing' },
      { title: 'A follow-up period may change the price', text: 'Her colonoscopy was 6 days ago. A visit inside the follow-up period of a procedure is often not billed on its own. Billing should confirm before this goes out.', task: 'billing' },
    ],
    benefits: { deductible: 257, coinsurance: 20, copay: 0, yearlyMax: null },
    lines: [FOLLOW_UP],
    desk: 'A second plan may pay this. Check before collecting.',
  },
  {
    id: 'leonard', mrn: '10346', name: 'Leonard Fischer', time: '14:00', type: 'Flexible sigmoidoscopy', provider: 'Olivia Bennett, MD',
    payer: 'Blue Horizon Health PPO', cover: 'active', check: '3 warnings',
    summary: 'Coverage is active, but we are not in this plan\'s network. The estimate uses the plan\'s out-of-network figures and our standard price.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Blue Horizon Health of Ohio', true], ['Member ID', 'BHH9047731'], ['Network', 'Out of network', true], ['Deductible left', '$600 of $3,000'],
      ['Coinsurance', '40%'], ['Copay', 'None'], ['Yearly maximum left', '$7,400 of $10,000'], ['Primary care referral', 'Not required'], ['Authorization', 'Payer did not say', true],
    ],
    notes: [
      { title: 'Not known if authorization is needed', text: 'The payer did not say. That is not a no. Ask before the visit.', task: 'prior authorization' },
      { title: 'Out of network', text: 'Tell the patient the cost may be higher than with a practice in the network.' },
      { title: 'Payer name does not match', text: 'The policy says Blue Horizon Health. The payer answered as Blue Horizon Health of Ohio. Staff correct the policy.', task: 'the front desk' },
    ],
    benefits: { deductible: 600, coinsurance: 40, copay: 0, yearlyMax: 7400 },
    lines: [{ name: 'Flexible sigmoidoscopy', code: '45330', price: 310 }],
    others: 'The facility sends its own bill.',
    desk: 'Out of network. Not known if authorization is needed.',
  },
  {
    id: 'rosa', mrn: '10381', name: 'Rosa Delgado', time: '14:30', type: 'Follow-up visit', provider: 'Marcus Reed, MD',
    payer: 'Blue Horizon Health PPO', cover: 'active', check: 'Unsigned notice',
    summary: 'Coverage is active. Nutrition counseling is booked with the visit and this plan does not cover it, so the patient pays a flat price.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Blue Horizon Health PPO'], ['Member ID', 'BHH7756203'], ['Network', 'In network'], ['Deductible left', '$0'],
      ['Coinsurance', '0%'], ['Copay', '$25 per visit'], ['Yearly maximum left', '$3,600 of $5,000'], ...NOT_NEEDED,
    ],
    notes: [{ title: 'Notice for the item not covered is not signed', text: 'The patient has to sign that they agree to pay for it. Get the signature before the visit.', task: 'the front desk' }],
    benefits: { deductible: 0, coinsurance: 0, copay: 25, yearlyMax: 3600 },
    lines: [FOLLOW_UP],
    cash: { name: 'Nutrition counseling', price: 60 },
    desk: 'Notice for nutrition counseling not signed.',
  },
  {
    id: 'sofia', mrn: '10283', name: 'Sofia Marchetti', time: '15:00', type: 'New patient visit', provider: 'Priya Nair, MD',
    payer: 'None on file', cover: 'none', check: 'Needs insurance details',
    facts: [['Coverage', 'Not checked'], ['Insurance on file', 'None', true]],
    stop: {
      title: 'There is no insurance on file.',
      text: 'The agent could not check this visit. It is listed here so nobody misses it. Ask the patient for a card, or confirm that they are paying themselves.',
      action: 'Create task: ask for insurance', done: 'Task created for the front desk',
    },
    desk: 'No insurance on file. Ask for a card, or confirm that the patient is paying themselves.',
  },
  // The referral fax `AGENT-NEW` names this plan and member ID, "not yet verified". This is where it gets verified.
  {
    id: 'nina', mrn: '10409', name: 'Nina Sorensen', later: 'Later: once the fax is filed', time: '15:30', type: 'New patient visit', provider: 'Olivia Bennett, MD',
    payer: 'Blue Shield PPO', cover: 'active', check: 'Nothing',
    summary: 'Coverage is active and every amount is known. The plan and member ID came from the referral fax, and the plan confirmed both.',
    facts: [
      ['Coverage', 'Active'], ['Plan', 'Blue Shield PPO'], ['Member ID', 'BSP60317744'], ['Network', 'In network'], ['Deductible left', '$0'],
      ['Coinsurance', '0%'], ['Copay', '$40 per visit'], ['Yearly maximum left', '$3,000 of $5,000'], ...NOT_NEEDED,
    ],
    benefits: { deductible: 0, coinsurance: 0, copay: 40, yearlyMax: 3000 },
    lines: [{ name: 'New patient visit', code: '99204', price: 190 }],
    desk: 'First visit. Referred for a screening colonoscopy.',
  },
];
