/**
 * Settings > AI Agents as a design: the ten agents, what each one does step by step, and who does the step.
 * No agent exists behind it, so the screen is on the dummy data only and is dropped from every build that uses the
 * real API.
 */
import dayjs from '../../../lib/dayjs';

/** Who does a step while the agent runs with staff. */
export type StepBy = 'agent' | 'staff' | 'person';
export type AgentMode = 'off' | 'staff' | 'autonomous';

export interface AgentStep {
  name: string;
  by: StepBy;
  /**
   * A staff step: what has to be true for the agent to do it alone; anything else stops and goes to a person.
   * A person step: why no setting hands it to the agent.
   */
  rule?: string;
}

export const TEAMS = ['Front desk', 'Billing', 'Nurse', 'Provider'] as const;
export type Team = (typeof TEAMS)[number];

/** How long an unfinished item may wait before the practice administrator is told. */
export const WAIT_LIMITS = ['1 hour', '4 hours', '1 business day'] as const;
export type WaitLimit = (typeof WAIT_LIMITS)[number];

/** How many items an agent may finish with nobody approving in one day. Above it, it goes on proposing and staff approve. */
export const DAILY_LIMITS = [10, 25, 50] as const;
/** Our suggested defaults for work done alone: who looks is the team that gets the unfinished items. */
export const DEFAULT_LOOK_WITHIN: WaitLimit = '1 business day';
export const DEFAULT_DAILY_LIMIT = 25;
/** A sign-in that ends within this many days is shown as ending soon, before it breaks. */
export const WARN_DAYS = 14;
/** Corrections to one sender's faxes in 30 days after which its faxes always wait for staff. */
export const SENDER_LIMIT = 3;

/**
 * An outside company a connection sends patient data to. No agent may use one with real patients before its
 * agreement (BAA) is signed. A connection with no vendor here is part of the EHR itself.
 */
export interface Vendor { name: string; sees: string; signed?: string; by?: string }

export const SAMPLE_VENDORS: Vendor[] = [
  { name: 'Fax service', sees: 'Every incoming fax', signed: '10-14-2026', by: 'Practice administrator' },
  { name: 'Document reader', sees: 'The pages of every fax', signed: '10-14-2026', by: 'Practice administrator' },
  { name: 'Eligibility service', sees: 'Name, birth date and member ID', signed: '09-02-2026', by: 'Billing manager' },
  { name: 'Phone system', sees: 'Calls, voicemail recordings and caller numbers', signed: '10-20-2026', by: 'Practice administrator' },
  { name: 'Text messages', sees: 'Phone numbers and the text of each message', signed: '10-20-2026', by: 'Practice administrator' },
  { name: 'Card payments (test mode)', sees: 'Name and amount. Card numbers never reach the EHR', signed: '11-05-2026', by: 'Billing manager' },
  { name: 'Email service', sees: 'Email addresses and the text of each message', signed: '10-20-2026', by: 'Practice administrator' },
  // Not signed: the scribe stays simulated and records nothing until it is.
  { name: 'Speech service', sees: 'The recorded visit' },
  // Not signed: the voice agent stays simulated and answers no real call until it is.
  { name: 'Voice assistant service', sees: 'What callers say on the calls it answers' },
];

/** A service the agent cannot work without. Checked on a timer, so a stop is seen before staff miss the work. */
export interface AgentConnection {
  name: string;
  /** What stops while it is down, as the agent's own screen says it. */
  stops: string;
  /** Minutes since it last worked (sample). */
  lastOk: number;
  /** Its sign-in ends in this many days. */
  endsIn?: number;
  /** Told when nothing arrives for this long in opening hours: quiet is not the same as working. */
  quietAfter?: WaitLimit;
}

/** One thing an agent finished with nobody approving. `step` names the step whose rule let it. No patient names. */
export interface AloneItem { id: string; what: string; step: string; at: string; looked?: boolean }

export interface FaxSender { from: string; number: string; corrected: number; faxes: number; note?: string }

export interface AiAgent {
  id: string;
  name: string;
  summary: string;
  worksIn: string;
  /** Shown in the meeting, built after the first three (`docs/ai-agents/README.md`). */
  nextPhase?: boolean;
  steps: AgentStep[];
  mode: AgentMode;
  /** The mark its own screen puts on work it finished with nobody approving, until a person has looked at it. */
  aloneLabel?: string;
  /** Who gets the items the agent can't finish, and how soon someone has to act on them. */
  unfinishedTo: Team;
  waitLimit: WaitLimit;
  connections: AgentConnection[];
  /** Fully autonomous: who looks at work done alone, how soon, and the most it may do alone in a day. Defaults in `reviewOf`. */
  reviewTo?: Team;
  lookWithin?: WaitLimit;
  dailyLimit?: number;
  /** What it would have finished alone today (sample), for an agent whose own screen still shows the approval step. */
  aloneSample?: Omit<AloneItem, 'at' | 'looked'>[];
  /** Senders whose faxes staff corrected in the last 30 days (sample). `note`: what staff wrote down for whoever reads its next fax. */
  senders?: FaxSender[];
  /** The last seven days, for an agent that is on. `unchanged`, `corrected` and `stopped` add up to all it handled. */
  week?: { unchanged: number; corrected: number; stopped: number };
  /** The latest actions, newest first. No patient names: this page is for whoever runs the practice. */
  activity?: { at: string; text: string }[];
}

const ago = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();
/** The coverage run checks the day before (`features/schedule/data/coverage-run-data.ts`). */
const yesterday = (hour: number, minute: number) => dayjs().subtract(1, 'day').hour(hour).minute(minute).toISOString();

export const SAMPLE_AI_AGENTS: AiAgent[] = [
  {
    id: 'fax', name: 'Fax intake', summary: 'Reads each fax, finds the chart and files it', worksIn: 'Referrals > Document In', aloneLabel: 'Filed by agent',
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours', connections: [{ name: 'Fax service', stops: 'No new fax is fetched.', lastOk: 6, quietAfter: '1 business day' }, { name: 'Document reader', stops: 'New faxes arrive unread, for staff to process by hand.', lastOk: 6 }], week: { unchanged: 58, corrected: 3, stopped: 5 },
    senders: [{ from: 'Summit Mutual', number: '(555) 555-0515', corrected: 3, faxes: 9 }, { from: 'Valley Internal Medicine', number: '(555) 555-0516', corrected: 1, faxes: 14, note: 'The birth date is often at the bottom of page 2.' }],
    activity: [
      { at: ago(16), text: 'Alerted the front desk about an urgent fax' },
      { at: ago(24), text: 'Sent a referral with no birth date to the front desk' },
      { at: ago(68), text: 'Filed a referral to a chart, approved by Taylor Quinn' },
      { at: ago(114), text: 'Moved advertising to Filtered out' },
    ],
    steps: [
      { name: 'Read the fax, sort it and look for the chart', by: 'agent' },
      { name: 'Alert staff about an urgent fax', by: 'agent' },
      { name: 'Move advertising to Filtered out', by: 'agent' },
      { name: 'Open the follow-up task after filing', by: 'agent' },
      { name: 'Show a request the same patient sent from the QR card', by: 'agent' },
      { name: 'File to an existing chart', by: 'staff', rule: 'Only when the name and birth date match exactly one chart' },
      { name: 'Create a new patient', by: 'staff', rule: 'Only for a referral with a name and birth date, when no chart looks similar' },
      { name: 'Open a call task for the front desk when a filed referral has no visit after 3 days', by: 'agent' },
      { name: 'Stop at a fax sent twice or sent to the wrong practice, and file nothing', by: 'agent' },
      { name: 'Referral with no birth date, or a fax too faint to read', by: 'person', rule: 'The agent never guesses who a patient is' },
      { name: 'Correct the type of a fax', by: 'person', rule: 'The agent then reads the fax again' },
      { name: 'Reject a referral', by: 'person', rule: 'The sender is told, and it cannot be undone' },
    ],
  },
  {
    id: 'insurance', name: 'Insurance and estimate', summary: 'Checks coverage and works out what the patient owes', worksIn: 'Schedule > Coverage run', aloneLabel: 'Sent by agent',
    mode: 'staff', unfinishedTo: 'Billing', waitLimit: '1 business day', connections: [{ name: 'Eligibility service', stops: 'No coverage is checked and no estimate is prepared.', lastOk: 12 }, { name: 'Patient portal messages', stops: 'Approved estimates wait to be sent.', lastOk: 40 }], week: { unchanged: 66, corrected: 0, stopped: 9 },
    activity: [
      { at: yesterday(8, 41), text: 'Sent an estimate to a patient, approved by Casey Lane' },
      { at: yesterday(6, 2), text: 'Opened a task for coverage that has ended' },
      { at: yesterday(6, 0), text: 'Asked the plans about 14 visits. 1 more has no insurance on file' },
    ],
    steps: [
      { name: 'Check coverage before the visit', by: 'agent' },
      { name: 'Work out the estimate', by: 'agent' },
      { name: 'Open a task when coverage has ended', by: 'agent' },
      { name: 'Send the estimate to the patient', by: 'staff', rule: 'Only when the plan answered, every amount is known and no warning is open' },
      { name: 'Replace the policy from a new card', by: 'staff', rule: 'Only when the plan confirms the new policy is active' },
      { name: 'Change the policy with no new card', by: 'person', rule: 'The patient has to be asked' },
    ],
  },
  {
    id: 'voicemail', nextPhase: true, name: 'Voicemail intake', summary: 'Writes out each voicemail, sorts it and starts the follow-up', worksIn: 'Communication > Voicemail', aloneLabel: 'Sent by agent',
    aloneSample: [{ id: 'vm-1', what: 'Texted a scheduling link to a caller', step: 'Text a scheduling link' }, { id: 'vm-2', what: 'Texted a scheduling link to a caller', step: 'Text a scheduling link' }],
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '1 hour', connections: [{ name: 'Phone system', stops: 'No new voicemail arrives here. Listen on the phone system until it is back.', lastOk: 25, endsIn: 5, quietAfter: '1 business day' }, { name: 'Text messages', stops: 'Scheduling links are not sent. Call-back tasks are still created.', lastOk: 25 }],
    steps: [
      { name: 'Write out the message and sort it', by: 'agent' },
      { name: 'Alert the clinician about an urgent message', by: 'agent' },
      { name: 'Create a task or a lead', by: 'agent' },
      { name: 'Text a scheduling link', by: 'staff', rule: 'Only when the caller\'s number is on the matching chart, never for an urgent message, and never to a number that opted out' },
      { name: 'Turn a lead into a patient', by: 'staff', rule: 'Only with a name and birth date, when no chart looks similar' },
      { name: 'Take the call-back for an urgent message', by: 'person', rule: 'A clinician. It stops the alerts, and the call is made outside the system' },
      { name: 'Close an urgent message', by: 'person', rule: 'A clinician, with what was decided on the call written down' },
    ],
  },
  {
    id: 'screening', nextPhase: true, name: 'Referral screening', summary: 'Asks new patients the first questions after they scan the QR code', worksIn: 'Lead', aloneLabel: 'Confirmed by agent',
    aloneSample: [{ id: 'sc-1', what: 'Confirmed a request for an office visit at the time the patient picked', step: 'Confirm the request or the picked time' }],
    mode: 'staff', unfinishedTo: 'Nurse', waitLimit: '4 hours', connections: [{ name: 'Public request page', stops: 'Patients cannot send a request from the QR card.', lastOk: 3 }, { name: 'Text messages', stops: 'Confirmations are not sent.', lastOk: 25 }],
    steps: [
      { name: 'Save the answers and create a lead', by: 'agent' },
      { name: 'Show the emergency number on an emergency answer', by: 'agent' },
      { name: 'Show the referral fax for the same person', by: 'agent' },
      { name: 'Offer open times for an office visit when no answer raised a warning, and hold the one picked once a texted code shows the phone is the patient\'s', by: 'agent' },
      { name: 'Alert the named clinician about an emergency answer, then the backup', by: 'agent' },
      { name: 'Turn the lead into a patient', by: 'staff', rule: 'Only with a name and birth date, when no chart looks similar' },
      { name: 'Confirm the request or the picked time', by: 'staff', rule: 'Only when the time is still open, no answer raised a warning and the plan needs no referral check' },
      { name: 'Decide what a warning answer means', by: 'person', rule: 'A clinical decision' },
      { name: 'Call back an emergency lead and close it', by: 'person', rule: 'A clinician, from their own phone, with what was decided on the call written down' },
    ],
  },
  {
    id: 'check-in', nextPhase: true, name: 'Self check-in', summary: 'Lets patients check in on their phone or the tablet', worksIn: 'Schedule > Self check-in', aloneLabel: 'Replaced by agent',
    aloneSample: [{ id: 'ci-1', what: 'Replaced the insurance on file from a new card', step: 'Replace the insurance on file' }],
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours', connections: [{ name: 'Card reader at the tablet', stops: 'The tablet offers only "Pay at the front desk". The link still takes payments.', lastOk: 5 }, { name: 'Text messages', stops: 'Check-in links are not sent. The tablet still works.', lastOk: 25 }, { name: 'Card payments (test mode)', stops: 'Patients pay at the desk.', lastOk: 55 }],
    steps: [
      { name: 'Send the check-in link', by: 'agent' },
      { name: 'Hold back a message with an empty field and tell the front desk', by: 'agent' },
      { name: 'Confirm who the patient is', by: 'agent' },
      { name: 'Ask for the amount of the approved estimate, or send the payment to the desk when there is none', by: 'agent' },
      { name: 'Mark the patient Arrived on the tablet in the lobby', by: 'agent' },
      { name: 'Replace the insurance on file', by: 'staff', rule: 'Only when the plan confirms the new policy is active' },
      { name: 'Mark Arrived a patient who tapped "I am here" on their phone', by: 'person', rule: 'The link works from anywhere, so someone has to see the patient' },
      { name: 'Help when the visit is not found or a form is not signed', by: 'person', rule: 'The front desk finishes it with the patient' },
      { name: 'Procedure and sedation consent', by: 'person', rule: 'A clinician has to answer the patient\'s questions' },
      { name: 'Complete the check-in', by: 'person', rule: 'The desk confirms the driver and discharge details' },
    ],
  },
  {
    id: 'procedures', nextPhase: true, name: 'Procedure scheduling', summary: 'Finds times for ordered procedures and books the patient\'s pick', worksIn: 'Schedule > To schedule', aloneLabel: 'Sent by agent',
    aloneSample: [{ id: 'pr-1', what: 'Sent three offered times for a colonoscopy order', step: 'Send the offered times' }, { id: 'pr-2', what: 'Cleared the insurance check of an EGD order', step: 'Clear the insurance check' }],
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours', connections: [{ name: 'Text messages', stops: 'Offered times are not sent. Staff call the patient.', lastOk: 25 }, { name: 'Eligibility service', stops: 'The insurance check waits for staff.', lastOk: 12 }],
    steps: [
      { name: 'Find open times for an order', by: 'agent' },
      { name: 'Open a task when the patient does not reply', by: 'agent' },
      { name: 'Book the time the patient picks', by: 'agent' },
      { name: 'Send prep reminders', by: 'agent' },
      { name: 'Take the patient through the packet line by line, and send a flagged answer to a clinician', by: 'agent' },
      { name: 'Clear the insurance check', by: 'staff', rule: 'Only when coverage is active and any authorization is on file' },
      { name: 'Send the offered times', by: 'staff', rule: 'Only after the clinician clears the patient and the insurance check passes' },
      { name: 'Clear medication and sedation risks', by: 'person', rule: 'A clinical decision' },
    ],
  },
  {
    id: 'recall', name: 'Recall outreach', summary: 'Contacts patients who are due for a follow-up or missed a visit', worksIn: 'Task Management > Recalls', aloneLabel: 'Started by agent',
    aloneSample: [{ id: 'rc-1', what: 'Started the weekly batch: first emails and call tasks', step: 'Start each batch of messages' }],
    mode: 'staff', unfinishedTo: 'Nurse', waitLimit: '1 hour', connections: [{ name: 'Email service', stops: 'No batch is sent. Call tasks are still created.', lastOk: 18 }, { name: 'Text messages', stops: 'The text step is skipped.', lastOk: 25 }],
    steps: [
      { name: 'Build the list of overdue patients', by: 'agent' },
      { name: 'Add missed visits that still have no new time', by: 'agent' },
      { name: 'Create a call task for a missed procedure, with no message', by: 'agent' },
      { name: 'Send the second email, and a text to patients who agreed to texts', by: 'agent' },
      { name: 'Stop when a patient opts out or books', by: 'agent' },
      { name: 'Start each batch of messages', by: 'staff', rule: 'Only patients the contact rules do not leave out, up to the daily limit' },
      { name: 'Answer a reply about symptoms', by: 'person', rule: 'A clinical decision' },
    ],
  },
  {
    id: 'scribe', nextPhase: true, name: 'AI scribe', summary: 'Drafts the visit note from the conversation', worksIn: 'Schedule > Encounters > Visit note',
    mode: 'staff', unfinishedTo: 'Provider', waitLimit: '4 hours', connections: [{ name: 'Speech service', stops: 'Nothing is recorded or drafted. The provider writes the note.', lastOk: 90 }],
    steps: [
      { name: 'Ask the patient for consent to record', by: 'person', rule: 'Nothing is recorded without it' },
      { name: 'Write out the visit', by: 'agent' },
      { name: 'Draft the note', by: 'agent' },
      { name: 'Copy each section into the note', by: 'person', rule: 'The clinician accepts each section. The agent never writes into the note' },
      { name: 'Delete the recording and the draft', by: 'staff', rule: 'When the note is signed, after 7 days unsigned, and at once when the patient withdraws consent' },
      { name: 'Sign the note', by: 'person', rule: 'The clinician is responsible for what the note says' },
    ],
  },
  {
    id: 'voice', name: 'Voice agent', summary: 'Answers the phone, offers the next open times and holds the one the caller picks', worksIn: 'Communication > Calls', aloneLabel: 'Booked by agent',
    aloneSample: [{ id: 'vc-1', what: 'Booked a follow-up visit at the time the caller picked', step: 'Confirm the held time and book the visit' }],
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '1 hour', connections: [{ name: 'Phone system', stops: 'Calls ring at the front desk as before. Nothing is answered by the agent.', lastOk: 25, endsIn: 5, quietAfter: '1 business day' }, { name: 'Voice assistant service', stops: 'Calls ring at the front desk as before.', lastOk: 4 }, { name: 'Text messages', stops: 'Confirmations are not sent. Staff call the patient.', lastOk: 25 }],
    steps: [
      { name: 'Say that an automated assistant answers and that the call is recorded', by: 'agent' },
      { name: 'Transfer the call to a clinician at once on urgent words, and ask nothing more', by: 'agent' },
      { name: 'Transfer to a person whenever the caller asks, and for anything that is not booking an office visit', by: 'agent' },
      { name: 'Ask for name and birth date and look for the chart', by: 'agent' },
      { name: 'Offer the next three open times for an office visit and hold the one picked', by: 'agent' },
      { name: 'Create a lead for a caller with no chart', by: 'agent' },
      { name: 'Open a call-back task when no time fits or the caller wants a procedure', by: 'agent' },
      { name: 'Confirm the held time and book the visit', by: 'staff', rule: 'Only for an existing patient whose name and birth date match one chart, when the time is still open and the plan needs no referral check' },
      { name: 'Turn a lead into a patient', by: 'staff', rule: 'Only with a name and birth date, when no chart looks similar' },
      { name: 'Take an urgent call', by: 'person', rule: 'A clinician. The agent never judges how serious it is and gives no advice' },
      { name: 'Schedule a procedure', by: 'person', rule: 'It needs clearance, prep and a driver. The agent books office visits only' },
    ],
  },
  {
    id: 'reschedule', name: 'Rescheduling agent', summary: 'Texts three open times to a patient who cannot come, and moves the visit to the one picked', worksIn: 'Communication > Texts', aloneLabel: 'Moved by agent',
    aloneSample: [{ id: 'rs-1', what: 'Moved a follow-up visit to the time the patient picked', step: 'Move the visit to the picked time' }],
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours', connections: [{ name: 'Text messages', stops: 'Replies to reminders are not read and no times are offered. Patients call the office.', lastOk: 25, quietAfter: '1 business day' }],
    steps: [
      { name: 'Read the reply to a reminder', by: 'agent' },
      { name: 'Text the next three open times with the same provider and visit type', by: 'agent' },
      { name: 'Hold the time the patient picks, and keep the first visit booked', by: 'agent' },
      { name: 'Open a call task when nobody picks within 4 hours', by: 'agent' },
      { name: 'Send the safety message and alert the nurse when a reply mentions symptoms', by: 'agent' },
      { name: 'Stop on STOP, and send nothing more to that number', by: 'agent' },
      { name: 'Move the visit to the picked time', by: 'staff', rule: 'Only an office visit, to a time with the same provider that is still open, and never within 2 hours of the first visit' },
      { name: 'Move or cancel a procedure', by: 'person', rule: 'The prep, the driver and the insurance check all change with the date' },
      { name: 'Call a patient whose reply mentions symptoms', by: 'person', rule: 'A clinical decision' },
    ],
  },
];
