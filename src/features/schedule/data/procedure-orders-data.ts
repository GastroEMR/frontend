/**
 * The Procedure Scheduling Agent as a design: open procedure orders and the free times it can offer. The product has no
 * procedure order yet and no agent exists behind this, so it shows only on the dummy data
 * (`dummy-data/data/schedule.ts` books what the patient picks) and is dropped from every build that uses the real API.
 */
import dayjs from '../../../lib/dayjs';
import { COVERAGE_OFFSET } from './coverage-run-data';

export const CLINIC_PHONE = '(555) 555-0100';
/** Where procedures are done. A provider is at one place a day, and clinic hours are never offered. */
export const PROCEDURE_PLACE = 'GastroEMR Endoscopy Center';
/** The second place: Dr. Bennett's hospital days. Not a location of the dummy clinic, so the dummy schedule adds it (`dummy-data/data/schedule.ts`). */
export const HOSPITAL_PLACE = 'Springfield General Hospital, Endoscopy Unit';
/** Sample wording for what the patient signs, and when. The clinic supplies the final forms. */
export const PAPERWORK = [
  'The day before, we send a check-in link. The privacy and insurance forms are signed there.',
  'The procedure and sedation consent is signed on the day, after your doctor has gone through it with you.',
];
/** Days without an answer before the front desk calls. A sample: the clinic decides. */
export const REPLY_DAYS = 2;

export type ProcedureType = 'Colonoscopy' | 'EGD';
/** Sample lead times and lengths. The clinic's clinical lead sets the days. */
export const PROCEDURES: Record<ProcedureType, { prepDays: number; minutes: number; plain: string }> = {
  Colonoscopy: { prepDays: 7, minutes: 60, plain: 'colonoscopy' },
  EGD: { prepDays: 3, minutes: 45, plain: 'upper endoscopy' },
};

/** Sample wording. The clinic supplies the final instructions. */
export const PREP = [
  'Follow the preparation sheet we send you, step by step.',
  'Arrange an adult to drive you home and stay with you.',
  'Call us before you change or stop any medicine.',
];

export interface Slot { id: string; start: string; provider: string; place: string; room: string }

/** Days the sample clinic is closed besides weekends. */
const HOLIDAYS = ['01-01', '07-04', '12-25'];
const weekday = (offset: number) => {
  const date = dayjs().add(offset, 'day');
  return ![0, 6].includes(date.day()) && !HOLIDAYS.includes(date.format('MM-DD'));
};
/** Working days ahead, less the coverage run's day, which is full. */
const DAYS = Array.from({ length: 24 }, (_, i) => i + 1).filter((offset) => weekday(offset) && offset !== COVERAGE_OFFSET);
/** One free time per provider on each day, clear of the dummy schedule's own visits. */
export const OPENINGS: Slot[] = DAYS.flatMap((offset, i) => [
  { provider: 'Marcus Reed, MD', time: i % 2 ? '15:00' : '13:30', place: PROCEDURE_PLACE, room: 'Procedure room 1' },
  // Every other working day she is at the hospital.
  { provider: 'Olivia Bennett, MD', time: '13:00', ...(i % 2 ? { place: HOSPITAL_PLACE, room: 'Suite B' } : { place: PROCEDURE_PLACE, room: 'Procedure room 2' }) },
].map(({ provider, time, place, room }) => {
  const start = dayjs(`${dayjs().add(offset, 'day').format('YYYY-MM-DD')}T${time}`).toISOString();
  return { id: `${provider} ${start}`, start, provider, place, room };
}));

export interface ProcedureOrder {
  id: string;
  mrn: string;
  name: string;
  dob: string;
  phone: string;
  type: ProcedureType;
  reason: string;
  /** Ordered it, and does it. */
  provider: string;
  orderedDaysAgo: number;
  sedation: string;
  /** What the agent found in the chart that a clinician has to decide on. Empty = the ordering clinician cleared it. */
  risks: string[];
  payer: string;
  /** What is still open on the insurance side. */
  insurance?: string;
  /** The authorization, when the plan wants one, with its last day. */
  authorization?: { number: string; until: string };
  /** How far it was before the demo started. */
  start?: { offeredDaysAgo?: number; failed?: boolean; bookedDaysAgo?: number };
  /** The task the agent opened before the demo started. It is in Task Management too (`dummy-data/data/tasks.ts`). */
  task?: string;
}

/** The time a sample order was booked for before the demo started: the first one its provider has after the days to prepare. */
export const bookedSlotOf = ({ start, type, provider }: ProcedureOrder): Slot | undefined => {
  if (start?.bookedDaysAgo === undefined) return undefined;
  const first = dayjs().add(PROCEDURES[type].prepDays, 'day').format('YYYY-MM-DD');
  return OPENINGS.find((slot) => slot.provider === provider && dayjs(slot.start).format('YYYY-MM-DD') >= first);
};

const dayAt = (offset: number) => dayjs().add(offset, 'day').format('YYYY-MM-DD');
/** The second day a colonoscopy could be done: an authorization that ends then leaves two times. */
const SECOND_DAY = DAYS.filter((offset) => offset >= PROCEDURES.Colonoscopy.prepDays)[1];

/** Patients, plans and phones are the chart's own (`dummy-data/data/people.ts`); none is on the coverage run's day. */
export const SAMPLE_ORDERS: ProcedureOrder[] = [
  {
    id: 'henry', mrn: '10262', name: 'Henry Castellano', dob: '1949-06-09', phone: '(555) 555-0113', type: 'Colonoscopy', reason: 'Follow-up after polyps', provider: 'Marcus Reed, MD', orderedDaysAgo: 1,
    sedation: 'Deep sedation', risks: ['Takes a blood thinner (apixaban)', 'Sleep apnea on the problem list'], payer: 'Prairie State Medicaid',
  },
  {
    id: 'nadia', mrn: '10367', name: 'Nadia Petrov', dob: '1977-12-20', phone: '(555) 555-0128', type: 'Colonoscopy', reason: 'Blood in the stool', provider: 'Olivia Bennett, MD', orderedDaysAgo: 4,
    sedation: 'Moderate sedation', risks: [], payer: 'Prairie State Medicaid', insurance: 'The plan wants an authorization, and none is on file',
  },
  {
    id: 'yuki', mrn: '10395', name: 'Yuki Tanaka', dob: '1990-10-25', phone: '(555) 555-0132', type: 'Colonoscopy', reason: 'Change in bowel habits', provider: 'Marcus Reed, MD', orderedDaysAgo: 1,
    sedation: 'Moderate sedation', risks: [], payer: 'Medicare',
  },
  {
    id: 'edward', mrn: '10402', name: 'Edward Callahan', dob: '1947-04-13', phone: '(555) 555-0133', type: 'Colonoscopy', reason: 'Follow-up after polyps', provider: 'Marcus Reed, MD', orderedDaysAgo: 3,
    sedation: 'Moderate sedation', risks: [], payer: 'Prairie State Medicaid', authorization: { number: 'A-7710352', until: dayAt(SECOND_DAY) },
    start: { offeredDaysAgo: 0, failed: true }, task: 'Procedure times were not delivered: check the mobile number',
  },
  {
    id: 'george', mrn: '10332', name: 'George Pemberton', dob: '1956-01-03', phone: '(555) 555-0123', type: 'EGD', reason: 'Trouble swallowing', provider: 'Olivia Bennett, MD', orderedDaysAgo: 9,
    sedation: 'Moderate sedation', risks: [], payer: 'Prairie State Medicaid', authorization: { number: 'A-7698114', until: dayAt(2) },
    task: 'Ask the plan to extend the authorization for an EGD',
  },
  {
    id: 'aisha', mrn: '10339', name: 'Aisha Rahman', dob: '1969-06-26', phone: '(555) 555-0124', type: 'EGD', reason: 'Upper belly pain', provider: 'Marcus Reed, MD', orderedDaysAgo: 2,
    sedation: 'Moderate sedation', risks: [], payer: 'Self pay, estimate accepted', start: { offeredDaysAgo: 1 },
  },
  {
    id: 'isaac', mrn: '10290', name: 'Isaac Thornton', dob: '1967-09-28', phone: '(555) 555-0117', type: 'Colonoscopy', reason: 'Screening', provider: 'Olivia Bennett, MD', orderedDaysAgo: 6,
    sedation: 'Moderate sedation', risks: [], payer: 'Medicare', start: { offeredDaysAgo: 3 }, task: 'Call about procedure times: no reply to the text',
  },
  {
    id: 'lucille', mrn: '10297', name: 'Lucille Abernathy', dob: '1944-02-11', phone: '(555) 555-0118', type: 'EGD', reason: 'Heartburn not helped by medicine', provider: 'Olivia Bennett, MD', orderedDaysAgo: 6,
    sedation: 'Moderate sedation', risks: [], payer: 'Prairie State Medicaid', start: { offeredDaysAgo: 4, bookedDaysAgo: 2 }, task: 'Go through the EGD prep by phone: instructions not read',
  },
];
