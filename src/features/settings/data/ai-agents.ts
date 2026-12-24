/**
 * Settings > AI Agents as a design: the eight agents, what each one does step by step, and who does the step.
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

export interface AiAgent {
  id: string;
  name: string;
  summary: string;
  worksIn: string;
  /** Shown in the meeting, built after the first three (`docs/ai-agents/README.md`). */
  nextPhase?: boolean;
  steps: AgentStep[];
  mode: AgentMode;
  /** Who gets the items the agent can't finish, and how soon someone has to act on them. */
  unfinishedTo: Team;
  waitLimit: WaitLimit;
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
    id: 'fax', name: 'Fax intake', summary: 'Reads each fax, finds the chart and files it', worksIn: 'Referrals > Document In',
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours', week: { unchanged: 58, corrected: 3, stopped: 5 },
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
      { name: 'File to an existing chart', by: 'staff', rule: 'Only when the name and birth date match exactly one chart' },
      { name: 'Create a new patient', by: 'staff', rule: 'Only for a referral with a name and birth date, when no chart looks similar' },
      { name: 'Referral with no birth date, or a fax too faint to read', by: 'person', rule: 'The agent never guesses who a patient is' },
      { name: 'Correct the type of a fax', by: 'person', rule: 'The agent then reads the fax again' },
      { name: 'Reject a referral', by: 'person', rule: 'The sender is told, and it cannot be undone' },
    ],
  },
  {
    id: 'insurance', name: 'Insurance and estimate', summary: 'Checks coverage and works out what the patient owes', worksIn: 'Schedule > Coverage run',
    mode: 'staff', unfinishedTo: 'Billing', waitLimit: '1 business day', week: { unchanged: 66, corrected: 0, stopped: 9 },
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
    id: 'voicemail', nextPhase: true, name: 'Voicemail intake', summary: 'Writes out each voicemail, sorts it and starts the follow-up', worksIn: 'Communication > Voicemail',
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '1 hour',
    steps: [
      { name: 'Write out the message and sort it', by: 'agent' },
      { name: 'Alert the clinician about an urgent message', by: 'agent' },
      { name: 'Create a task or a lead', by: 'agent' },
      { name: 'Text a scheduling link', by: 'staff', rule: 'Only when the caller\'s number is on the matching chart, never for an urgent message, and never to a number that opted out' },
      { name: 'Turn a lead into a patient', by: 'staff', rule: 'Only with a name and birth date, when no chart looks similar' },
      { name: 'Close an urgent message', by: 'person', rule: 'A clinician decides what happens next' },
    ],
  },
  {
    id: 'screening', nextPhase: true, name: 'Referral screening', summary: 'Asks new patients the first questions after they scan the QR code', worksIn: 'Lead',
    mode: 'staff', unfinishedTo: 'Nurse', waitLimit: '4 hours',
    steps: [
      { name: 'Save the answers and create a lead', by: 'agent' },
      { name: 'Show the emergency number on an emergency answer', by: 'agent' },
      { name: 'Turn the lead into a patient', by: 'staff', rule: 'Only with a name and birth date, when no chart looks similar' },
      { name: 'Confirm the request', by: 'staff', rule: 'Only when no answer raised a warning and the plan needs no referral check' },
      { name: 'Decide what a warning answer means', by: 'person', rule: 'A clinical decision' },
    ],
  },
  {
    id: 'check-in', nextPhase: true, name: 'Self check-in', summary: 'Lets patients check in on their phone or the tablet', worksIn: 'Schedule > Self check-in',
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours',
    steps: [
      { name: 'Send the check-in link', by: 'agent' },
      { name: 'Confirm who the patient is', by: 'agent' },
      { name: 'Mark the patient Arrived', by: 'agent' },
      { name: 'Replace the insurance on file', by: 'staff', rule: 'Only when the plan confirms the new policy is active' },
      { name: 'Help when the visit is not found or a form is not signed', by: 'person', rule: 'The front desk finishes it with the patient' },
      { name: 'Procedure and sedation consent', by: 'person', rule: 'A clinician has to answer the patient\'s questions' },
      { name: 'Complete the check-in', by: 'person', rule: 'The desk confirms the driver and discharge details' },
    ],
  },
  {
    id: 'procedures', nextPhase: true, name: 'Procedure scheduling', summary: 'Finds times for ordered procedures and books the patient\'s pick', worksIn: 'Schedule > To schedule',
    mode: 'staff', unfinishedTo: 'Front desk', waitLimit: '4 hours',
    steps: [
      { name: 'Find open times for an order', by: 'agent' },
      { name: 'Open a task when the patient does not reply', by: 'agent' },
      { name: 'Book the time the patient picks', by: 'agent' },
      { name: 'Send prep reminders', by: 'agent' },
      { name: 'Clear the insurance check', by: 'staff', rule: 'Only when coverage is active and any authorization is on file' },
      { name: 'Send the offered times', by: 'staff', rule: 'Only after the clinician clears the patient and the insurance check passes' },
      { name: 'Clear medication and sedation risks', by: 'person', rule: 'A clinical decision' },
    ],
  },
  {
    id: 'recall', name: 'Recall outreach', summary: 'Contacts patients who are due for a follow-up', worksIn: 'Task Management > Recalls',
    mode: 'staff', unfinishedTo: 'Nurse', waitLimit: '1 hour',
    steps: [
      { name: 'Build the list of overdue patients', by: 'agent' },
      { name: 'Send the second email, and a text to patients who agreed to texts', by: 'agent' },
      { name: 'Stop when a patient opts out or books', by: 'agent' },
      { name: 'Start each batch of messages', by: 'staff', rule: 'Only patients the contact rules do not leave out, up to the daily limit' },
      { name: 'Answer a reply about symptoms', by: 'person', rule: 'A clinical decision' },
    ],
  },
  {
    id: 'scribe', nextPhase: true, name: 'AI scribe', summary: 'Drafts the visit note from the conversation', worksIn: 'Schedule > Encounters > Visit note',
    mode: 'staff', unfinishedTo: 'Provider', waitLimit: '4 hours',
    steps: [
      { name: 'Write out the visit', by: 'agent' },
      { name: 'Draft the note', by: 'agent' },
      { name: 'Ask the patient for consent to record', by: 'person', rule: 'Nothing is recorded without it' },
      { name: 'Copy each section into the note', by: 'person', rule: 'The clinician accepts each section. The agent never writes into the note' },
      { name: 'Delete the recording and the draft', by: 'staff', rule: 'Only after the note is signed' },
      { name: 'Sign the note', by: 'person', rule: 'The clinician is responsible for what the note says' },
    ],
  },
];
