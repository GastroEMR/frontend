import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { IncomingFax } from '../../../sdk/schemas';
import { NEW_CHART, SAMPLE_AGENT_FAXES, type AgentFax, type AgentPatient, type FaxType } from '../data/fax-agent-data';
import type { BadgeTone } from '../types';
import { isDecided, type FaxView } from './use-referral-faxes';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const AGENT_FAXES: AgentFax[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_AGENT_FAXES : [];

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

/** What the desk has done with the agent's proposals. Keys are patient ids, or fax ids from `taken` on. */
export interface AgentState {
  edits: Record<string, string>;
  confirmed: Record<string, boolean>;
  choice: Record<string, string>;
  decision: Record<string, 'done' | 'dismissed' | undefined>;
  decidedAt: Record<string, string>;
  taken: Record<string, string>;
  retyped: Record<string, FaxType | undefined>;
  restored: Record<string, boolean>;
  /** When the agent finished reading a fax in front of staff; empty while it reads one again. */
  read: Record<string, string>;
  /** Faxes opened before, so what the agent prepared loads once. */
  opened: Record<string, boolean>;
  /** Patients the agent filed with no approval, while it ran fully autonomous. */
  alone: Record<string, boolean>;
}

export const EMPTY_AGENT_STATE: AgentState = {
  edits: {}, confirmed: {}, choice: {}, decision: {}, decidedAt: {}, taken: {}, retyped: {}, restored: {}, read: {}, opened: {}, alone: {},
};

export const editKey = (patient: AgentPatient, label: string) => `${patient.id}.${label}`;

export const patientStatus = (fax: AgentFax, patient: AgentPatient, state: AgentState): 'review' | 'done' | 'dismissed' =>
  fax.approvedBy ? 'done' : (state.decision[patient.id] ?? 'review');

/** Records and lab reports both go to a chart, so correcting one to the other keeps the match and changes the folder and the task. */
const FILES_AS: Partial<Record<FaxType, [folder: string, task: string]>> = {
  'Patient records': ['Medical records', 'review outside records'], 'Lab or imaging report': ['Labs', 'review results'],
};

/** The fax as the agent reads it once staff corrected its type; the same fax when that type needs something it does not have. */
export function retypedFax(fax: AgentFax, type?: FaxType): AgentFax {
  const from = FILES_AS[fax.type];
  const to = type && FILES_AS[type];
  if (!type || !from || !to || type === fax.type) return fax;
  const swap = (line: string) => line.replace(`under ${from[0]}`, `under ${to[0]}`).replace(from[1], to[1]);
  return { ...fax, type, patients: fax.patients.map((patient) => ({ ...patient, effects: patient.effects.map(swap), results: patient.results.map(swap) })) };
}

export function agentStatus(fax: AgentFax, state: AgentState): Exclude<AgentStatus, 'byHand'> {
  // Read again as a type it is not, there is nothing to propose.
  if (state.retyped[fax.id] && !state.read[fax.id]) return 'working';
  if (state.retyped[fax.id] && state.retyped[fax.id] !== fax.type) return 'person';
  if (fax.stopped === 'working' && !state.read[fax.id]) return 'working';
  if (fax.stopped && fax.stopped !== 'working') return state.restored[fax.id] ? 'person' : fax.stopped;
  const all = fax.patients.map((patient) => patientStatus(fax, patient, state));
  if (all.every((status) => status === all[0])) return all[0];
  if (all.includes('review')) return all.includes('done') ? 'part' : 'review';
  // One patient filed and one dismissed: approval is per patient, so the fax is not finished.
  return 'part';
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

/** What the agent does with a fax that just came in, or with one it reads again as another type. */
export const readingSteps = (fax: AgentFax, again?: FaxType): string[] => [
  ...Array.from({ length: fax.pages }, (_, i) => `Reading page ${i + 1} of ${fax.pages}`),
  again ? `Looking for what this type needs: ${again}` : 'Working out what kind of fax it is',
  "Looking for the patient's chart",
  'Preparing the draft',
];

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

/** The approval as the agent carries it out: the chosen chart first, then what was promised. */
export function filingSteps(patient: AgentPatient, state: AgentState): string[] {
  const option = chosen(patient, state);
  return [...(option && option.id !== NEW_CHART ? [`Opens the chart of ${option.title}`] : []), ...effectsOf(patient, state)];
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

/**
 * Fully autonomous (Settings > AI Agents): files every fax that passes the rule with no approval, and says how many.
 * The rule: each patient on the fax matches exactly one chart, with nothing left for a person to confirm. A new chart,
 * a second possible chart or an unsure field still waits for staff.
 */
export function fileAlone(): number {
  const now = dayjs().toISOString();
  const sure = AGENT_FAXES.filter((fax) => agentStatus(fax, kept) === 'review' && fax.patients.every((patient) => {
    const charts = patient.options.filter(({ id }) => id !== NEW_CHART);
    return charts.length === 1 && !lockReason(patient, { ...kept, choice: { ...kept.choice, [patient.id]: charts[0].id } });
  }));
  for (const patient of sure.flatMap((fax) => fax.patients)) {
    const chart = patient.options.find(({ id }) => id !== NEW_CHART)!;
    kept = {
      ...kept, choice: { ...kept.choice, [patient.id]: chart.id }, decision: { ...kept.decision, [patient.id]: 'done' },
      decidedAt: { ...kept.decidedAt, [patient.id]: now }, alone: { ...kept.alone, [patient.id]: true },
    };
  }
  return sure.length;
}

/** The chart a filed fax went to, by MRN. Nothing for a chart the approval created: the dummy data has no such patient. */
export function filedTo(fax: AgentFax, patient: AgentPatient, state: AgentState): string | undefined {
  if (patientStatus(fax, patient, state) !== 'done') return undefined;
  const option = chosen(patient, state) ?? patient.options[0];
  return option.id === NEW_CHART ? undefined : option.id;
}

/** For the dummy chart (`dummy-data/data/chart.ts`): what is filed right now, so the pages are in Documents too. */
export const filedFaxes = () => AGENT_FAXES.flatMap((fax) => fax.patients.flatMap((patient) => {
  const mrn = filedTo(fax, patient, kept);
  return mrn ? [{ mrn, id: `${fax.id} ${patient.id}`, type: retypedFax(fax, kept.retyped[fax.id]).type, from: fax.from, by: fax.approvedBy ?? (kept.alone[patient.id] ? 'nobody: the agent ran fully autonomous' : 'you'), received: fax.received }] : [];
}));

export function useFaxAgent() {
  const [state, setState] = useState(kept);

  const put = <K extends keyof AgentState>(key: K, id: string, value: AgentState[K][string]) => {
    kept = { ...kept, [key]: { ...kept[key], [id]: value } };
    setState(kept);
  };
  const find = (fax: Pick<IncomingFax, 'srfax_fax_id'>) => {
    const found = AGENT_FAXES.find(({ id }) => id === fax.srfax_fax_id);
    return found && retypedFax(found, state.retyped[found.id]);
  };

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
      if (view === 'approval') return own === 'review' || own === 'part' || own === 'dismissed';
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
