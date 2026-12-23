import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { IncomingFax } from '../../../sdk/schemas';
import { NEW_CHART, SAMPLE_AGENT_FAXES, type AgentFax, type AgentPatient, type FaxType } from '../data/fax-agent-data';
import type { BadgeTone } from '../types';
import { isDecided, type FaxView } from './use-referral-faxes';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
const AGENT_FAXES: AgentFax[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_AGENT_FAXES : [];

export const HAS_FAX_AGENT = AGENT_FAXES.length > 0;

export type AgentStatus = 'review' | 'part' | 'done' | 'person' | 'working' | 'filtered' | 'dismissed' | 'byHand';

export const AGENT_BADGE: Record<AgentStatus, { label: string; tone: BadgeTone }> = {
  review: { label: 'Needs approval', tone: 'warning' },
  part: { label: 'Partly approved', tone: 'warning' },
  done: { label: 'Approved', tone: 'success' },
  person: { label: 'Needs a person', tone: 'critical' },
  working: { label: 'Reading', tone: 'info' },
  filtered: { label: 'Filtered out', tone: 'neutral' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
  byHand: { label: 'Processed by hand', tone: 'neutral' },
};

/** The quick views while the agent is on; its own three are picked out here, not by the server. */
export const AGENT_VIEWS: { id: FaxView; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'approval', label: 'Needs approval' },
  { id: 'person', label: 'Needs a person' },
  { id: 'filtered', label: 'Filtered out' },
];

/** What the desk has done with the agent's proposals. Keys are patient ids, or fax ids for the last three. */
export interface AgentState {
  edits: Record<string, string>;
  confirmed: Record<string, boolean>;
  choice: Record<string, string>;
  decision: Record<string, 'done' | 'dismissed' | undefined>;
  decidedAt: Record<string, string>;
  taken: Record<string, string>;
  retyped: Record<string, FaxType | undefined>;
  restored: Record<string, boolean>;
}

export const EMPTY_AGENT_STATE: AgentState = {
  edits: {}, confirmed: {}, choice: {}, decision: {}, decidedAt: {}, taken: {}, retyped: {}, restored: {},
};

export const editKey = (patient: AgentPatient, label: string) => `${patient.id}.${label}`;

export const patientStatus = (fax: AgentFax, patient: AgentPatient, state: AgentState): 'review' | 'done' | 'dismissed' =>
  fax.approvedBy ? 'done' : (state.decision[patient.id] ?? 'review');

export function agentStatus(fax: AgentFax, state: AgentState): Exclude<AgentStatus, 'byHand'> {
  if (state.retyped[fax.id]) return 'working';
  if (fax.stopped) return state.restored[fax.id] ? 'person' : fax.stopped;
  const all = fax.patients.map((patient) => patientStatus(fax, patient, state));
  if (all.every((status) => status === all[0])) return all[0];
  if (all.includes('review')) return all.includes('done') ? 'part' : 'review';
  return 'done';
}

const chosen = (patient: AgentPatient, state: AgentState) => patient.options.find((option) => option.id === state.choice[patient.id]);

/** Why this can't be approved yet; empty once it can. */
export function lockReason(patient: AgentPatient, state: AgentState): string {
  const option = chosen(patient, state);
  const unchecked = patient.check && !state.confirmed[patient.id] ? patient.check.field.replace(/^Member/, 'member') : '';
  if (unchecked && !option) return `Confirm the ${unchecked} and choose a chart to continue.`;
  if (unchecked) return `Confirm the ${unchecked} to continue.`;
  if (!option) return 'Choose a chart to continue.';
  return option.conflict ? 'Choose a chart that matches to continue.' : '';
}

/** The email as typed, or undefined when this fax has no email to ask for. */
export function agentEmail(patient: AgentPatient, state: AgentState): string | undefined {
  const field = patient.fields.find(({ label }) => label === 'Email');
  return field && (state.edits[editKey(patient, 'Email')] ?? field.value).trim();
}

/** Everything approval would do, said before it is done. */
export function effectsOf(patient: AgentPatient, state: AgentState): string[] {
  const email = agentEmail(patient, state);
  return [
    ...(state.choice[patient.id] === NEW_CHART ? [`Creates a chart for ${patient.name}`] : []),
    ...patient.effects,
    ...(email === undefined ? [] : [email ? 'Saves the email and sends the portal invite' : 'Notes "no email on the fax". No portal invite goes out']),
  ];
}

/** The same list once approved. */
export function resultsOf(patient: AgentPatient, state: AgentState): string[] {
  const email = agentEmail(patient, state);
  // Approved before the demo started, there is no choice on record: it went to its only match.
  const option = chosen(patient, state) ?? patient.options[0];
  return [
    option.id === NEW_CHART ? `Chart created for ${patient.name}` : `Matched to ${option.title}`,
    ...patient.results,
    ...(email === undefined ? [] : [email ? 'Email saved and portal invite sent' : 'Noted "no email on the fax". No portal invite sent']),
  ];
}

// Kept while the app is open, so visiting a chart and coming back does not undo an approval. A refresh starts over.
let kept = EMPTY_AGENT_STATE;

export function useFaxAgent() {
  const [state, setState] = useState(kept);

  const put = <K extends keyof AgentState>(key: K, id: string, value: AgentState[K][string]) => {
    kept = { ...kept, [key]: { ...kept[key], [id]: value } };
    setState(kept);
  };
  const find = (fax: Pick<IncomingFax, 'srfax_fax_id'>) => AGENT_FAXES.find(({ id }) => id === fax.srfax_fax_id);

  /** The agent's status for a fax in the queue; undefined when the agent never saw it. */
  const status = (fax: Pick<IncomingFax, 'srfax_fax_id' | 'patients'>): AgentStatus | undefined => {
    const found = find(fax);
    if (!found) return undefined;
    const own = agentStatus(found, state);
    // Process document or Reject got there first: the agent's proposal no longer counts.
    return own !== 'done' && fax.patients.length > 0 && fax.patients.every(isDecided) ? 'byHand' : own;
  };

  return {
    state,
    put,
    find,
    status,
    inView: (fax: Pick<IncomingFax, 'srfax_fax_id' | 'patients'>, view: FaxView) => {
      const own = status(fax);
      if (view === 'approval') return own === 'review' || own === 'part';
      if (view === 'person' || view === 'filtered') return own === view;
      return own !== 'filtered';
    },
    decide: (patient: AgentPatient, decision: 'done' | 'dismissed' | undefined) => {
      put('decision', patient.id, decision);
      put('decidedAt', patient.id, dayjs().toISOString());
    },
  };
}

export type FaxAgent = ReturnType<typeof useFaxAgent>;
