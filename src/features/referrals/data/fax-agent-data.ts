/**
 * The Fax Intake Agent as a design: what it would have read, matched and
 * proposed for eleven sample faxes. No agent exists behind it, so it shows only
 * on the dummy data (`dummy-data/data/referrals.ts` puts the same eleven faxes
 * in the queue) and is dropped from every build that uses the real API.
 */
import { idOf } from '../../../dummy-data/fill';
import dayjs from '../../../lib/dayjs';

export const FAX_TYPES = [
  'New patient referral', 'Authorization', 'Patient records', 'Insurance letter', 'Lab or imaging report', 'Marketing', 'Unknown',
] as const;
export type FaxType = (typeof FAX_TYPES)[number];

/** The chart choice that means "none of these: make one". */
export const NEW_CHART = 'new';
/** The Documents tab of a sample chart, from a chart option's title ("Name, MRN 10290"). The dummy data names its patients the same way. */
export const chartDocumentsPath = (title: string) => `/patients/${idOf(`patient ${title.split(',')[0]}`)}/documents`;

/** The page as it came over the wire, drawn as text. */
export interface AgentPage {
  label: string;
  head: string;
  sub: string;
  lines: [label: string, value: string][];
  note: string;
  unreadable?: boolean;
}

export interface AgentChartOption {
  id: string;
  title: string;
  note: string;
  /** The fax contradicts this chart: it can be picked, never approved. */
  conflict?: boolean;
}

export interface AgentPatient {
  id: string;
  name: string;
  summary: string;
  /** `mark`: how sure the agent is of this one field, when it is less than sure. */
  fields: { label: string; value: string; mark?: string }[];
  readNote: string;
  /** The one field the agent is unsure of; approval waits until someone confirms it. */
  check?: { field: string; text: string };
  options: AgentChartOption[];
  conflictText: string;
  optionsNote?: string;
  /** What approval does, and the same once done. */
  effects: string[];
  results: string[];
  page: AgentPage;
  /** What Process document opens with, in the OCR's own keys. */
  extracted: Record<string, string>;
}

export interface AgentFax {
  id: string;
  /** What the queue calls it when no patient could be named. */
  subject: string;
  type: FaxType;
  from: string;
  number: string;
  received: string;
  pages: number;
  line: string;
  /** Someone was told at once, before any approval. */
  alert?: string;
  patients: AgentPatient[];
  /** Where the agent stopped, when it has no proposal to approve; `working` lasts until someone has watched it read. */
  stopped?: 'person' | 'working' | 'filtered';
  person?: { title: string; text: string };
  page?: AgentPage;
  /** Read by the agent, but with something missing: what Process document opens with. */
  extracted?: Record<string, string>;
  /** Approved by a colleague before the demo starts. */
  approvedBy?: string;
}

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();
const clock = (iso: string, minutes: number) => dayjs(iso).add(minutes, 'minute').format('hh:mm A');
const printed = (days = 0) => dayjs().add(days, 'day').format('MM/DD/YYYY');
const shown = (days: number) => dayjs().add(days, 'day').format('MM-DD-YYYY');

const BIRTH_DATES_DIFFER = "Birth dates differ, so this can't be approved here. Choose another chart, or use Process document.";
/**
 * A filed referral with no visit booked: the front desk calls, unless the patient already asked for a visit themselves.
 * Nothing goes to the patient by text: they never agreed to texts, and the number may be read from handwriting.
 */
const REMINDS = 'Opens a call task for the front desk if no visit is booked in 3 days. No text goes to the patient: they have not agreed to texts';
const reminderSet = () => `Call task for the front desk set for ${shown(3)}, if no visit is booked by then`;
/** How staff hear of a fax marked urgent. */
const alerted = (at: string) => `The front desk team got an app notification and an email at ${clock(at, 2)}`;
const statAt = ago(9);
const urgentAt = ago(16);

const labs = (id: string, name: string, dob: string, mrn: string, test: string, first: number): AgentPatient => {
  const [year, month, day] = dob.split('-');
  const pages = `pages ${first} and ${first + 1}`;
  return {
    id, name,
    summary: `Lab results for a patient you already have. ${pages[0].toUpperCase()}${pages.slice(1)} of the fax belong to this patient.`,
    fields: [
      { label: 'Patient', value: name }, { label: 'Date of birth', value: `${month}-${day}-${year}` }, { label: 'Test', value: test },
    ],
    readNote: 'All fields clear',
    options: [
      { id: mrn, title: `${name}, MRN ${mrn}`, note: 'Name and birth date match' },
    ],
    conflictText: BIRTH_DATES_DIFFER,
    effects: [`Files ${pages} under Labs in the chart`, 'Opens a task for the provider: review results'],
    results: [`${pages[0].toUpperCase()}${pages.slice(1)} filed under Labs`, 'Task opened for the provider: review results'],
    page: {
      label: `Page ${first} of 4`, head: 'DEMO IMAGING GROUP', sub: 'Laboratory report',
      lines: [['Collected', printed(-2)], ['Patient', name], ['DOB', `${month}/${day}/${year}`], ['Test', test], ['Status', 'Final'], ['Ordered by', 'Dr. Olivia Bennett']],
      note: `Full values on page ${first + 1}.`,
    },
    extracted: { firstName: name.split(' ')[0], lastName: name.split(' ')[1], dob, reason: test },
  };
};

export const SAMPLE_AGENT_FAXES: AgentFax[] = [
  {
    id: 'AGENT-READING', subject: 'New fax, being read', type: 'Patient records', from: 'Valley Internal Medicine', number: '(555) 555-0516',
    received: ago(2), pages: 4, line: 'Records for an existing patient', stopped: 'working',
    page: { label: 'Page 1 of 4', head: 'VALLEY INTERNAL MEDICINE', sub: 'Fax cover sheet', lines: [['Date', printed()], ['To', 'Gastroenterology'], ['Pages', '4 including cover']], note: 'Records enclosed.' },
    patients: [{
      id: 'grace', name: 'Grace Lindqvist',
      summary: 'Outside records for a patient you already have: a past colonoscopy and its pathology report.',
      fields: [
        { label: 'Patient', value: 'Grace Lindqvist' }, { label: 'Date of birth', value: '11-23-1965' }, { label: 'Records', value: 'Colonoscopy' },
      ],
      readNote: 'All fields clear',
      options: [
        { id: '10255', title: 'Grace Lindqvist, MRN 10255', note: 'Name and birth date match' },
      ],
      conflictText: BIRTH_DATES_DIFFER,
      effects: ['Files 4 pages under Medical records in the chart', 'Opens a task for the provider: review outside records'],
      results: ['4 pages filed under Medical records', 'Task opened for the provider: review outside records'],
      page: {
        label: 'Page 2 of 4', head: 'VALLEY INTERNAL MEDICINE', sub: 'Colonoscopy report, copy',
        lines: [['Patient', 'Grace Lindqvist'], ['DOB', '11/23/1965'], ['Procedure', 'Colonoscopy'], ['Pathology', 'See pages 3 and 4'], ['Sent by', 'Dr. Ines Caldwell']],
        note: 'Sent at the request of the patient.',
      },
      extracted: { firstName: 'Grace', lastName: 'Lindqvist', dob: '1965-11-23', reason: 'Outside records' },
    }],
  },
  {
    id: 'AGENT-STAT', subject: 'New patient referral', type: 'New patient referral', from: 'Lakeside Family Medicine', number: '(555) 555-0510',
    received: statAt, pages: 3, line: 'New referral, no chart yet',
    alert: `Marked STAT by the sender. ${alerted(statAt)}, before any approval. A STAT fax that arrives while the office is closed waits for opening.`,
    patients: [{
      id: 'nora', name: 'Nora Whitfield',
      summary: 'New patient referral for a diagnostic colonoscopy after a positive FIT test. No chart matches this name and birth date.',
      fields: [
        { label: 'First name', value: 'Nora' }, { label: 'Last name', value: 'Whitfield' }, { label: 'Date of birth', value: '04-18-1968' },
        { label: 'Mobile phone', value: '(555) 555-0148', mark: 'Handwritten. Read with 81% confidence' }, { label: 'Email', value: '' }, { label: 'Insurance', value: 'Blue Horizon Health' },
        { label: 'Member ID', value: 'BHH82B4190', mark: 'Low confidence, 62%' },
      ],
      readNote: '1 to check, 1 missing',
      check: { field: 'Member ID', text: 'The sixth character could be a B or an 8. Compare it with the fax.' },
      options: [
        { id: NEW_CHART, title: 'Create a new chart', note: 'Nora Whitfield, 04-18-1968' },
        { id: '10241', title: 'Eleanor Whitfield, MRN 10241', note: 'Same last name. Birth date differs: 03-14-1958', conflict: true },
      ],
      conflictText: BIRTH_DATES_DIFFER,
      effects: ['Files 3 pages under Referrals in the chart', 'Adds Blue Horizon Health, not yet verified', 'Opens a STAT task for the front desk: book consult, check if the plan needs a referral', REMINDS],
      results: [
        `3 pages filed under Referrals as Referral_Lakeside_Whitfield_${dayjs().format('YYYYMMDD')}.pdf`, 'Blue Horizon Health added, not yet verified',
        'STAT task opened for the front desk: book consult, check if the plan needs a referral', reminderSet(),
      ],
      page: {
        label: 'Page 1 of 3', head: 'LAKESIDE FAMILY MEDICINE', sub: 'Referral to Gastroenterology    ** STAT **',
        lines: [
          ['Date', printed()], ['Patient', 'Nora Whitfield'], ['DOB', '04/18/1968'], ['Phone', '555-555-0148'], ['Insurance', 'Blue Horizon Health'],
          ['Member ID', 'BHH82B4190'], ['Reason', 'Positive FIT. Colonoscopy.'], ['Referred by', 'Dr. Helen Marsh'],
        ],
        note: `FIT positive ${printed(-5)}. Two weeks of intermittent rectal bleeding. Please see as soon as possible. Office notes and labs attached.`,
      },
      extracted: { firstName: 'Nora', lastName: 'Whitfield', dob: '1968-04-18', phone: '(555) 555-0148', insurer: 'Blue Horizon Health', memberId: 'BHH82B4190', reason: 'Positive FIT test, colonoscopy' },
    }],
  },
  {
    id: 'AGENT-UNREADABLE', subject: 'Urgent, name not readable', type: 'Unknown', from: '', number: '(555) 555-0513',
    received: urgentAt, pages: 1, line: 'Too faint to read, nothing filed',
    alert: `The cover sheet says URGENT. ${alerted(urgentAt)}.`,
    patients: [], stopped: 'person', extracted: {},
    person: { title: "Urgent, but the agent can't tell who the patient is.", text: 'The cover sheet says URGENT. The name and birth date are too faint to read. The agent has not guessed and has filed nothing.' },
    page: {
      label: 'Page 1 of 1', head: '** URGENT **', sub: 'R f rr l  G str  nt r l gy', unreadable: true,
      lines: [['P t  nt', '--- -- ----'], ['D B', '-- / -- / ----'], ['R  s n', '---- --- -----']], note: '--- ---- -- ------ --- ---- -- ---',
    },
  },
  {
    id: 'AGENT-NO-DOB', subject: 'New patient referral', type: 'New patient referral', from: 'Valley Internal Medicine', number: '(555) 555-0516',
    received: ago(24), pages: 2, line: 'Referral with no birth date', patients: [], stopped: 'person',
    extracted: { firstName: 'Thomas', lastName: 'Becker', phone: '(555) 555-0162', reason: 'Screening colonoscopy' },
    person: { title: 'This referral has no birth date.', text: 'The agent never guesses a birth date. Without one it cannot match a chart or create one safely. Everything else was read: use Process document to finish it by hand.' },
    page: {
      label: 'Page 1 of 2', head: 'VALLEY INTERNAL MEDICINE', sub: 'Referral to Gastroenterology',
      lines: [['Date', printed()], ['Patient', 'Thomas Becker'], ['DOB', '(left blank)'], ['Phone', '555-555-0162'], ['Reason', 'Screening colonoscopy'], ['Referred by', 'Dr. Ines Caldwell']],
      note: 'Routine. No symptoms reported.',
    },
  },
  {
    id: 'AGENT-AUTH', subject: 'Notice of authorization', type: 'Authorization', from: 'Summit Mutual', number: '(555) 555-0515',
    received: ago(38), pages: 1, line: 'Insurance approval',
    patients: [{
      id: 'daniel', name: 'Daniel Okafor',
      summary: 'The insurer approved a colonoscopy for a patient you already have. The fax gives no birth date, so check the chart with care.',
      fields: [
        { label: 'Patient', value: 'Daniel Okafor' }, { label: 'Insurance', value: 'Summit Mutual' }, { label: 'Member ID', value: 'SMT4471902' },
        { label: 'Procedure', value: 'Colonoscopy, 45380' }, { label: 'Authorization number', value: 'A-5527190' },
        { label: 'Valid from', value: shown(5) }, { label: 'Valid to', value: shown(95) },
      ],
      readNote: 'Birth date not on the fax',
      options: [
        { id: '10248', title: 'Daniel Okafor, MRN 10248', note: 'Name and member ID match' },
        { id: '10612', title: 'Daniel Okafor, MRN 10612', note: 'Same name. Member ID differs: NSI2208816', conflict: true },
      ],
      conflictText: "Member IDs differ, so this can't be approved here. Choose another chart, or use Process document.",
      optionsNote: 'An authorization never creates a new chart.',
      effects: ['Files 1 page under Insurance in the chart', 'Opens a prior authorization task: check the dates and add the number to the booking'],
      results: ['1 page filed under Insurance', 'Prior authorization task opened: check the dates and add the number to the booking'],
      page: {
        label: 'Page 1 of 1', head: 'SUMMIT MUTUAL', sub: 'Notice of authorization',
        lines: [
          ['Date', printed()], ['Member', 'Daniel Okafor'], ['Member ID', 'SMT4471902'], ['Service', '45380 Colonoscopy w/ biopsy'],
          ['Auth no.', 'A-5527190'], ['Effective', `${printed(5)} - ${printed(95)}`], ['Status', 'APPROVED'],
        ],
        note: 'This notice is not a guarantee of payment.',
      },
      extracted: { firstName: 'Daniel', lastName: 'Okafor', insurer: 'Summit Mutual', memberId: 'SMT4471902', reason: 'Colonoscopy authorization A-5527190' },
    }],
  },
  {
    id: 'AGENT-LABS', subject: 'Laboratory reports', type: 'Lab or imaging report', from: 'Demo Imaging Group', number: '(555) 555-0512',
    received: ago(47), pages: 4, line: 'Labs for 2 existing patients',
    patients: [
      labs('lucille', 'Lucille Abernathy', '1944-02-11', '10297', 'Comprehensive metabolic panel', 1),
      labs('omar', 'Omar Haddad', '1982-07-19', '10304', 'H. pylori stool antigen', 3),
    ],
  },
  {
    id: 'AGENT-NEW', subject: 'New patient referral', type: 'New patient referral', from: 'Lakeside Family Medicine', number: '(555) 555-0510',
    received: ago(64), pages: 2, line: 'New referral, no chart yet',
    patients: [{
      id: 'nina', name: 'Nina Sorensen',
      summary: 'New patient referral for a screening colonoscopy. Typed, with a birth date. No chart has this last name with this birth date or phone.',
      fields: [
        { label: 'First name', value: 'Nina' }, { label: 'Last name', value: 'Sorensen' }, { label: 'Date of birth', value: '02-08-1976' },
        { label: 'Mobile phone', value: '(555) 555-0843' }, { label: 'Email', value: '' }, { label: 'Insurance', value: 'Blue Shield PPO' },
        { label: 'Member ID', value: 'BSP60317744' },
      ],
      readNote: 'All fields clear, 1 missing',
      options: [
        { id: NEW_CHART, title: 'Create a new chart', note: 'Nina Sorensen, 02-08-1976' },
      ],
      conflictText: BIRTH_DATES_DIFFER,
      optionsNote: 'No chart looks similar, so there is none to choose instead.',
      effects: ['Files 2 pages under Referrals in the chart', 'Adds Blue Shield PPO, not yet verified', 'Opens a task for the front desk: book consult', 'No call task in 3 days: this patient already sent a request from the QR card'],
      results: [
        `2 pages filed under Referrals as Referral_Lakeside_Sorensen_${dayjs().format('YYYYMMDD')}.pdf`, 'Blue Shield PPO added, not yet verified',
        'Task opened for the front desk: book consult', 'No call task in 3 days: this patient already sent a request from the QR card',
      ],
      page: {
        label: 'Page 1 of 2', head: 'LAKESIDE FAMILY MEDICINE', sub: 'Referral to Gastroenterology',
        lines: [
          ['Date', printed()], ['Patient', 'Nina Sorensen'], ['DOB', '02/08/1976'], ['Phone', '555-555-0843'], ['Insurance', 'Blue Shield PPO'],
          ['Member ID', 'BSP60317744'], ['Reason', 'Screening colonoscopy'], ['Referred by', 'Dr. Helen Marsh'],
        ],
        note: 'Average risk. No symptoms. Patient was given your card. Last office note attached.',
      },
      extracted: { firstName: 'Nina', lastName: 'Sorensen', dob: '1976-02-08', phone: '(555) 555-0843', insurer: 'Blue Shield PPO', memberId: 'BSP60317744', reason: 'Screening colonoscopy' },
    }],
  },
  {
    id: 'AGENT-DONE', subject: 'New patient referral', type: 'New patient referral', from: 'Hillcrest Primary Care', number: '(555) 555-0511',
    received: ago(82), pages: 3, line: 'Filed to existing chart', approvedBy: 'Taylor Quinn',
    patients: [{
      id: 'isaac', name: 'Isaac Thornton', summary: '', fields: [], readNote: '', conflictText: '', effects: [],
      options: [{ id: '10290', title: 'Isaac Thornton, MRN 10290', note: 'Name and birth date match' }],
      results: ['3 pages filed under Referrals', 'Task opened for the front desk: book consult', reminderSet()],
      page: {
        label: 'Page 1 of 3', head: 'HILLCREST PRIMARY CARE', sub: 'Referral to Gastroenterology',
        lines: [['Date', printed()], ['Patient', 'Isaac Thornton'], ['DOB', '09/28/1967'], ['Reason', 'Screening colonoscopy'], ['Referred by', 'Dr. Ana Whitlock']],
        note: 'Average risk. No symptoms. Routine scheduling is fine.',
      },
      extracted: { firstName: 'Isaac', lastName: 'Thornton', dob: '1967-09-28', reason: 'Screening colonoscopy' },
    }],
  },
  {
    // Offices send the same referral again when they hear nothing. The first one is `AGENT-DONE`.
    id: 'AGENT-SAME', subject: 'New patient referral', type: 'New patient referral', from: 'Hillcrest Primary Care', number: '(555) 555-0511',
    received: ago(31), pages: 3, line: 'Same fax as one filed today, nothing filed', patients: [], stopped: 'person',
    extracted: { firstName: 'Isaac', lastName: 'Thornton', dob: '1967-09-28', reason: 'Screening colonoscopy' },
    person: {
      title: 'This looks like the same fax as one already filed.',
      text: `The same sender, patient, reason and number of pages as the referral Taylor Quinn filed at ${clock(ago(82), 0)}. The agent filed nothing and opened no second task. If it is the same, reject it as a duplicate from the menu. If something is new, use Process document.`,
    },
    page: {
      label: 'Page 1 of 3', head: 'HILLCREST PRIMARY CARE', sub: 'Referral to Gastroenterology',
      lines: [['Date', printed()], ['Patient', 'Isaac Thornton'], ['DOB', '09/28/1967'], ['Reason', 'Screening colonoscopy'], ['Referred by', 'Dr. Ana Whitlock']],
      note: 'Average risk. No symptoms. Routine scheduling is fine. SECOND REQUEST.',
    },
  },
  {
    // Sent to the wrong number. It is not advertising: it holds another practice's patient, so it is never filed or filtered out.
    id: 'AGENT-MISSENT', subject: 'Not for this practice', type: 'Unknown', from: 'Northgate Imaging Group', number: '(555) 555-0519',
    received: ago(47), pages: 2, line: 'Addressed to another practice, nothing filed', patients: [], stopped: 'person', extracted: {},
    person: {
      title: 'This fax is not for this practice.',
      text: 'It is addressed to Riverside Cardiology and names a patient you do not have. The agent filed nothing, created no chart and opened a task for the front desk: tell the sender it reached the wrong number, then reject the fax.',
    },
    page: {
      label: 'Page 1 of 2', head: 'NORTHGATE IMAGING GROUP', sub: 'To: Riverside Cardiology',
      lines: [['Date', printed()], ['Patient', 'Marta Lindholm'], ['DOB', '03/14/1958'], ['Study', 'Echocardiogram'], ['Ordered by', 'Dr. Paul Verhoeven']],
      note: 'Report attached for your patient.',
    },
  },
  {
    id: 'AGENT-FILTERED', subject: 'Office supply offer', type: 'Marketing', from: '', number: '(555) 555-0517',
    received: ago(115), pages: 1, line: 'Advertising, no patient named', patients: [], stopped: 'filtered',
    person: { title: 'You moved this back to the main list.', text: 'The agent read it as advertising. Someone needs to look at it.' },
    page: { label: 'Page 1 of 1', head: 'YEAR-END TONER SALE', sub: 'Office supplies by fax', lines: [['Offer', 'Toner, 2 for 1'], ['Ends', printed(8)]], note: 'Fax back this page to order.' },
  },
];
