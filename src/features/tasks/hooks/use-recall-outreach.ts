import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { emptyFields } from '../../../lib/merge-fields';
import type { AloneItem, Team } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import {
  CLINIC_TEXT, FIRST_NAME, MISSED, MISSED_MAX_DAYS, SAMPLE_OUTREACH, SECOND_TEXT_DAY, TEXT_LIMIT, type CloseReason, type OutreachEvent, type OutreachPatient, type OutreachStatus,
} from '../data/recall-outreach-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const OUTREACH_PATIENTS: OutreachPatient[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_OUTREACH : [];

export const HAS_RECALL_OUTREACH = OUTREACH_PATIENTS.length > 0;

/** How the front desk closes a recall after the call: booked, or closed with a reason. */
export type CallResult = 'Booked' | CloseReason;

export interface OutreachState {
  /** The recall type staff narrowed the list to; empty = all. Fixed once the batch is approved. */
  type: string;
  /** Patients staff unticked. */
  off: Record<string, boolean>;
  /** The recall notice, as the practice worded it. Both texts use it. */
  text: string;
  /** Days between the two texts. The sample dates stay at `SECOND_TEXT_DAY`. */
  gapDays: number;
  /** Who approves the wording and the patients while the agent works with staff. */
  approver: Team;
  /** The agent has gone over the list since staff started this outreach. */
  prepared: boolean;
  /** Empty until a person approves the batch, or the agent starts it alone. */
  approvedAt: string;
  /** The agent started the batch with no approval, while it ran fully autonomous. */
  alone?: boolean;
  /** When a person looked at that. */
  looked?: string;
  /** The recalls table shows the first texts of this batch. */
  stamped?: boolean;
  /** The day the demo shows, as days after the approval. */
  day: number;
  halted: boolean;
  /** Calls staff logged, and the sample day they were on. */
  calls: Record<string, { result: CallResult; day: number }>;
  /** Left-out patients whose recall staff closed because the visit is booked. */
  closed: Record<string, boolean>;
  /** Staff took the nurse task. */
  taken: boolean;
}

export const EMPTY_OUTREACH_STATE: OutreachState = {
  type: '', off: {}, text: CLINIC_TEXT, gapDays: SECOND_TEXT_DAY, approver: 'Nurse', prepared: false, approvedAt: '', day: 0, halted: false, calls: {}, closed: {}, taken: false,
};

/** Why this patient gets a call from a person and no message; empty when the agent may text. */
export const callReason = ({ missed }: Pick<OutreachPatient, 'missed'>) =>
  (missed?.procedure ? 'Missed a procedure' : missed?.again ? 'Missed two visits in a row' : '');

/** The fax that goes to the PCP when the recall notice is texted; empty for a missed visit with no recall behind it. */
export const pcpFax = ({ recalls, pcp }: Pick<OutreachPatient, 'recalls' | 'pcp'>) =>
  (!recalls.length ? '' : pcp ? `Recall notice faxed to the PCP: ${pcp.name}, fax ${pcp.fax}` : 'No PCP on file. No fax sent');

/**
 * The batch: whoever has a recall of the chosen type or, for `MISSED`, a missed visit with no new time, with those
 * only. A patient with two recalls, or a recall and a missed visit, is one row, so gets one message.
 */
export function batchOf(patients: OutreachPatient[], state: OutreachState) {
  const people = patients
    .map((patient) => {
      const recalls = patient.recalls.filter(({ type }) => !state.type || type === state.type);
      const missed = !state.type || state.type === MISSED ? patient.missed : undefined;
      // An old missed visit is not chased. With a recall the patient is still contacted for that; without one they are left out, with the reason.
      const tooOld = Boolean(missed && missed.daysAgo > MISSED_MAX_DAYS);
      return {
        ...patient, recalls, missed: tooOld && recalls.length ? undefined : missed,
        leftOut: patient.leftOut ?? (tooOld && !recalls.length ? { why: `The missed visit is older than ${MISSED_MAX_DAYS} days` } : undefined),
      };
    })
    .filter(({ recalls, missed }) => recalls.length || missed);
  const allowed = people.filter(({ leftOut }) => !leftOut);
  const contacted = allowed.filter(({ id }) => !state.off[id]);
  const texted = contacted.filter((patient) => !callReason(patient));
  return {
    people,
    allowed,
    contacted,
    leftOut: people.filter(({ leftOut }) => leftOut),
    texted,
    /** Texted for a recall: the PCP gets the same notice by fax, when the chart has one. */
    faxed: texted.filter(({ recalls, pcp }) => recalls.length && pcp),
    noPcp: texted.filter(({ recalls, pcp }) => recalls.length && !pcp),
    called: contacted.filter(callReason),
    recallCount: people.reduce((sum, { recalls }) => sum + recalls.length, 0),
    missedCount: people.filter(({ missed }) => missed).length,
  };
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** What the batch holds, as the button and the header say it: recalls, missed visits, or both. */
export const batchSize = ({ recallCount, missedCount }: { recallCount: number; missedCount: number }) =>
  [recallCount || !missedCount ? plural(recallCount, 'recall') : '', missedCount ? plural(missedCount, 'missed visit') : ''].filter(Boolean).join(' and ');

const PRIVATE = /\b(colonoscop\w*|endoscop\w*|egd|polyps?|barrett\S*|ibd|crohn\S*|colitis|liver|elastograph\w*|biops\w*|cancer|tumou?r|surveillance|screening|procedure|bowel)\b/i;

/** The first word that would tell anyone who sees the text what the visit is for; empty when there is none. */
export const privateWord = (text: string) => PRIVATE.exec(text)?.[0] ?? '';

/** Why the recall notice can't go out yet; empty once it can. */
export function textLock({ text }: Pick<OutreachState, 'text'>): string {
  if (!text.trim()) return 'The recall notice needs its wording.';
  if (privateWord(text)) return 'Take out the word that says what the visit is for.';
  if (text.length > TEXT_LIMIT) return `Shorten the recall notice to ${TEXT_LIMIT} characters, so it is one text message.`;
  // The agent fills in the first name. Any other field would reach the patient as it stands.
  const empty = emptyFields(text.replaceAll(FIRST_NAME, ''));
  return empty.length ? `Take out ${empty.join(', ')}: the agent can only fill in ${FIRST_NAME}. A message never goes out with an empty field.` : '';
}

/** What a logged call leaves: the visit booked, or the recall closed with the reason. */
const logged = (result: CallResult): { status: OutreachStatus; title: string; text: string } => (result === 'Booked'
  ? { status: 'booked', title: 'Booked by phone.', text: 'The recall is closed. The agent sends nothing more.' }
  : { status: 'closed', title: 'Closed by the front desk.', text: `Reason: ${result}. The agent sends nothing more.` });

/** Where a patient stands on the day shown: what staff logged, else what the sample says had happened by then. */
export function progressOf(patient: OutreachPatient, state: OutreachState): { status: OutreachStatus; latest: string; title: string; text: string; step: OutreachEvent['step']; events: OutreachEvent[]; note: string } {
  const call = state.calls[patient.id];
  const done = call && call.day <= state.day ? call : undefined;
  // A logged call replaces whatever the sample would have shown after it.
  const day = done?.day ?? state.day;
  const fax = pcpFax(patient);
  // The fax to the PCP goes out with the first text.
  const events = patient.events
    .filter((event) => (event.from ?? event.day) <= day)
    .flatMap((event) => (event.step === 'First text' && fax ? [event, { day: event.day, text: fax }] : [event]));
  if (done) return { ...logged(done.result), latest: `Call logged: ${done.result}`, step: 'Call', events, note: `You logged the call: ${done.result}` };
  const step = events.filter((event) => event.step).at(-1)?.step;
  const stage = patient.stages.filter(({ from }) => from <= day).at(-1)!;
  if (state.halted && (stage.status === 'sent' || stage.status === 'waiting')) {
    return { status: 'halted', latest: 'Stopped by you', title: 'You stopped this batch.', text: 'No more texts go out. Restart the batch to continue.', step, events, note: 'You stopped the batch' };
  }
  return { ...stage, step, events, note: '' };
}

// Kept while the app is open, so visiting a chart and coming back does not undo an approval. A refresh starts over.
let kept = EMPTY_OUTREACH_STATE;

/**
 * Whether the agent may start this week's batch with nobody approving: the wording is the one the practice already
 * approved, and the batch fits in what is left of the daily limit. The demo never splits a batch, so one that is too big waits for staff.
 */
export const batchAlone = (state: OutreachState, room: number, patients: OutreachPatient[] = OUTREACH_PATIENTS) => {
  const size = batchOf(patients, state).contacted.length;
  return !state.approvedAt && state.text === CLINIC_TEXT && !textLock(state) && size > 0 && size <= room;
};

/** Fully autonomous (Settings > AI Agents): starts the waiting batch when it passes the rule, and says how many patients are in it. */
export function startAlone(): number {
  if (!batchAlone(kept, aloneRoom('recall', {}))) return 0;
  kept = { ...kept, prepared: true, approvedAt: dayjs().toISOString(), day: 0, alone: true };
  return batchOf(OUTREACH_PATIENTS, kept).contacted.length;
}

/** The batch the agent started alone, with the step whose rule let it: the review list in Settings > AI Agents. */
export const aloneRows = (state: OutreachState = kept, patients: OutreachPatient[] = OUTREACH_PATIENTS): AloneItem[] => (state.alone
  ? [{ id: 'batch', what: `Started the weekly batch for ${batchOf(patients, state).contacted.length} patients`, step: 'Approve the wording and the patients', at: state.approvedAt, looked: Boolean(state.looked) || state.halted }]
  : []);

export function useRecallOutreach() {
  const [state, setState] = useState(kept);
  const set = (part: Partial<OutreachState>) => {
    kept = { ...kept, ...part };
    setState(kept);
  };
  return {
    state,
    set,
    batch: batchOf(OUTREACH_PATIENTS, state),
    approve: () => set({ approvedAt: dayjs().toISOString(), day: 0 }),
  };
}

export type RecallOutreachRun = ReturnType<typeof useRecallOutreach>;
