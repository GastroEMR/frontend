import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import {
  CLINIC_EMAILS, SAMPLE_OUTREACH, type Email, type EmailKey, type OutreachEvent, type OutreachPatient, type OutreachStage, type OutreachStatus,
} from '../data/recall-outreach-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const OUTREACH_PATIENTS: OutreachPatient[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_OUTREACH : [];

export const HAS_RECALL_OUTREACH = OUTREACH_PATIENTS.length > 0;

export const CALL_RESULTS = ['Booked', 'Left a voicemail', 'Asked us to stop'] as const;
export type CallResult = (typeof CALL_RESULTS)[number];

export interface OutreachState {
  /** The recall type staff narrowed the list to; empty = all. Fixed once the batch is approved. */
  type: string;
  /** Patients staff unticked. */
  off: Record<string, boolean>;
  emails: Record<EmailKey, Email>;
  /** The agent has gone over the list since staff started this outreach. */
  prepared: boolean;
  /** Empty until a person approves the batch. */
  approvedAt: string;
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
  type: '', off: {}, emails: CLINIC_EMAILS, prepared: false, approvedAt: '', day: 0, halted: false, calls: {}, closed: {}, taken: false,
};

/** The batch: whoever has a recall of the chosen type, with those recalls only. A patient with two recalls is one row, so gets one message. */
export function batchOf(patients: OutreachPatient[], state: OutreachState) {
  const people = patients
    .map((patient) => ({ ...patient, recalls: patient.recalls.filter(({ type }) => !state.type || type === state.type) }))
    .filter(({ recalls }) => recalls.length);
  const allowed = people.filter(({ leftOut }) => !leftOut);
  const contacted = allowed.filter(({ id }) => !state.off[id]);
  return {
    people,
    allowed,
    contacted,
    leftOut: people.filter(({ leftOut }) => leftOut),
    emailed: contacted.filter(({ noEmail }) => !noEmail),
    called: contacted.filter(({ noEmail }) => noEmail),
    recallCount: people.reduce((sum, { recalls }) => sum + recalls.length, 0),
  };
}

const PRIVATE = /\b(colonoscop\w*|endoscop\w*|egd|polyps?|barrett\S*|ibd|crohn\S*|colitis|liver|elastograph\w*|biops\w*|cancer|tumou?r|surveillance|screening|procedure|bowel)\b/i;

/** The first word that would tell anyone who sees the email what the visit is for; empty when there is none. */
export const privateWord = ({ subject, body }: Email) => PRIVATE.exec(`${subject} ${body}`)?.[0] ?? '';

/** Why the messages can't go out yet; empty once they can. */
export function emailLock({ emails }: Pick<OutreachState, 'emails'>): string {
  const both = Object.values(emails);
  if (both.some(({ subject, body }) => !subject.trim() || !body.trim())) return 'Both emails need a subject and a message.';
  return both.some(privateWord) ? 'Take out the word that says what the visit is for.' : '';
}

const LOGGED: Record<CallResult, Omit<OutreachStage, 'from' | 'latest'>> = {
  Booked: { status: 'booked', title: 'Booked by phone.', text: 'The recall is closed. The agent sends nothing more.' },
  'Left a voicemail': { status: 'noanswer', title: 'You left a voicemail.', text: 'The call task stays open. Try again on another day.' },
  'Asked us to stop': { status: 'out', title: 'The patient asked for no more reminders.', text: 'All reminders are off for this patient.' },
};

/** Where a patient stands on the day shown: what staff logged, else what the sample says had happened by then. */
export function progressOf(patient: OutreachPatient, state: OutreachState): { status: OutreachStatus; latest: string; title: string; text: string; step: OutreachEvent['step']; events: OutreachEvent[]; note: string } {
  const call = state.calls[patient.id];
  const logged = call && call.day <= state.day ? call : undefined;
  // A logged call replaces whatever the sample would have shown after it.
  const day = logged?.day ?? state.day;
  const events = patient.events.filter((event) => (event.from ?? event.day) <= day);
  if (logged) return { ...LOGGED[logged.result], latest: `Call logged: ${logged.result}`, step: 'Call', events, note: `You logged the call: ${logged.result}` };
  const step = events.filter((event) => event.step).at(-1)?.step;
  const stage = patient.stages.filter(({ from }) => from <= day).at(-1)!;
  if (state.halted && (stage.status === 'sent' || stage.status === 'waiting')) {
    return { status: 'halted', latest: 'Stopped by you', title: 'You stopped this batch.', text: 'No more emails go out. Restart the batch to continue.', step, events, note: 'You stopped the batch' };
  }
  return { ...stage, step, events, note: '' };
}

// Kept while the app is open, so visiting a chart and coming back does not undo an approval. A refresh starts over.
let kept = EMPTY_OUTREACH_STATE;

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
