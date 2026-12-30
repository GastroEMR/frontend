import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { IncomingFax } from '../../../sdk/schemas';
import { NEW_CHART, SAMPLE_AGENT_FAXES, type AgentFax, type AgentPatient, type FaxType } from '../data/fax-agent-data';
import { DEFAULT_DAILY_LIMIT, SAMPLE_AI_AGENTS, SENDER_LIMIT, type AloneItem, type FaxSender } from '../../settings/data/ai-agents';
import type { BadgeTone } from '../types';
import { isDecided, type FaxView } from './use-referral-faxes';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const AGENT_FAXES: AgentFax[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_AGENT_FAXES : [];

export const HAS_FAX_AGENT = AGENT_FAXES.length > 0;

export type AgentStatus = 'review' | 'part' | 'done' | 'alone' | 'person' | 'working' | 'filtered' | 'dismissed' | 'byHand';

export const AGENT_BADGE: Record<AgentStatus, { label: string; tone: BadgeTone }> = {
  review: { label: 'Needs approval', tone: 'warning' },
  part: { label: 'Partly approved', tone: 'warning' },
  done: { label: 'Approved', tone: 'success' },
  alone: { label: 'Filed by agent', tone: 'info' },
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
  { id: 'alone', label: 'Filed by agent' },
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
  /** When a person looked at what the agent filed alone. Until then the fax stays on the "Filed by agent" list. */
  looked: Record<string, string>;
}

export const EMPTY_AGENT_STATE: AgentState = {
  edits: {}, confirmed: {}, choice: {}, decision: {}, decidedAt: {}, taken: {}, retyped: {}, restored: {}, read: {}, opened: {}, alone: {}, looked: {},
};

export const editKey = (patient: AgentPatient, label: string) => `${patient.id}.${label}`;
/** The field only a referral has. The Referral list reports by it, so a referral is never filed without one. */
const REFERRED_BY = 'Referring provider';

export const patientStatus = (fax: AgentFax, patient: AgentPatient, state: AgentState): 'review' | 'done' | 'dismissed' =>
  fax.approvedBy ? 'done' : (state.decision[patient.id] ?? 'review');

/** Records and lab reports both go to a chart, so correcting one to the other keeps the match and changes the folder and the task. */
const FILES_AS: Partial<Record<FaxType, [folder: string, task: string]>> = {
  'Patient records': ['Medical records', 'review outside records'], 'Lab report': ['Labs', 'review results'], 'Imaging report': ['Imaging', 'review results'],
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
  // Filed with nobody approving: it is not finished until a person has looked at each patient.
  if (all.every((status) => status === 'done')) return fax.patients.some(({ id }) => state.alone[id] && !state.looked[id]) ? 'alone' : 'done';
  if (all.every((status) => status === all[0])) return all[0];
  if (all.includes('review')) return all.includes('done') ? 'part' : 'review';
  // One patient filed and one dismissed: approval is per patient, so the fax is not finished.
  return 'part';
}

const chosen = (patient: AgentPatient, state: AgentState) => patient.options.find((option) => option.id === state.choice[patient.id]);

/** Who sent the patient, for the Referral list: as staff corrected it, as the agent read it, or as the page says. */
export const referringProviderOf = (patient: AgentPatient, state: AgentState): string =>
  (state.edits[editKey(patient, REFERRED_BY)] ?? patient.fields.find(({ label }) => label === REFERRED_BY)?.value ?? patient.page.lines.find(([label]) => label === 'Referred by')?.[1] ?? '').trim();

/** Why this can't be approved yet; empty once it can. */
export function lockReason(patient: AgentPatient, state: AgentState): string {
  const option = chosen(patient, state);
  const unchecked = patient.check && !state.confirmed[patient.id] ? patient.check.field.replace(/^Member/, 'member') : '';
  if (unchecked && !option) return `Confirm the ${unchecked} and choose a chart to continue.`;
  if (unchecked) return `Confirm the ${unchecked} to continue.`;
  if (!option) return 'Choose a chart to continue.';
  if (patient.fields.some(({ label }) => label === REFERRED_BY) && !referringProviderOf(patient, state)) return 'Enter the referring provider to continue.';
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

// What staff wrote down about a sender since the app opened, by fax number.
let notes: Record<string, string> = {};

/** Staff's note for whoever reads the next fax from this number. Empty takes the note away. */
export const setSenderNote = (number: string, text: string) => { notes = { ...notes, [number]: text }; };

/**
 * Each sender with its corrections of the last 30 days: the sample count, plus every fax whose type staff corrected
 * since the app opened. A sender first corrected now joins the list.
 */
export function sendersNow(state: AgentState = kept, faxes: AgentFax[] = AGENT_FAXES): FaxSender[] {
  const sample: FaxSender[] = SAMPLE_AI_AGENTS.find(({ id }) => id === 'fax')?.senders ?? [];
  const corrected = faxes.filter(({ id, type }) => state.retyped[id] && state.retyped[id] !== type);
  const fresh = corrected.filter((fax) => !sample.some(({ number }) => number === fax.number))
    .filter((fax, at, all) => all.findIndex(({ number }) => number === fax.number) === at)
    .map((fax) => ({ from: fax.from || 'Unknown sender', number: fax.number, corrected: 0, faxes: faxes.filter(({ number }) => number === fax.number).length }));
  return [...sample, ...fresh].map((sender: FaxSender) => ({
    ...sender, corrected: sender.corrected + corrected.filter(({ number }) => number === sender.number).length, note: notes[sender.number] ?? sender.note,
  }));
}

/** The sender of this fax, when anything is known about it. */
export const senderOf = (fax: Pick<AgentFax, 'number'>, state: AgentState = kept, faxes: AgentFax[] = AGENT_FAXES) =>
  sendersNow(state, faxes).find(({ number }) => number === fax.number);

/** The sender of this fax when staff corrected its faxes often enough that the agent no longer files them alone. */
export function watchedSender(fax: Pick<AgentFax, 'number'>, state: AgentState = kept, faxes: AgentFax[] = AGENT_FAXES) {
  const sender = senderOf(fax, state, faxes);
  return sender && sender.corrected >= SENDER_LIMIT ? sender : undefined;
}

/**
 * The chart the agent would pick with nobody approving, or nothing when a person has to choose. One chart on offer is
 * that chart. None on offer is a new one, only for a referral with a birth date: no other fax ever creates a chart.
 */
export function aloneChoice(fax: AgentFax, patient: AgentPatient): string | undefined {
  // A fax marked urgent (never a referral) alerts staff at once and always waits for a person.
  if (fax.alert || watchedSender(fax)) return undefined;
  const charts = patient.options.filter(({ id }) => id !== NEW_CHART);
  if (charts.length === 1) return charts[0].id;
  const isNewReferral = charts.length === 0 && patient.options.length === 1 && fax.type === 'New patient referral' && Boolean(patient.extracted.dob);
  return isNewReferral ? NEW_CHART : undefined;
}

/**
 * Fully autonomous (Settings > AI Agents): files every fax that passes the rule with no approval, and says how many.
 * The rule: each patient on the fax matches exactly one chart, or is a referral with a name and birth date that no
 * chart looks similar to, with nothing left for a person to confirm. A second possible chart, a chart that
 * contradicts the fax or an unsure field still waits for staff.
 */
const pick = (fax: AgentFax, patient: AgentPatient, state: AgentState) => {
  const choice = aloneChoice(fax, patient);
  return choice && !lockReason(patient, { ...state, choice: { ...state.choice, [patient.id]: choice } }) ? choice : undefined;
};

/** Faxes the agent finished with nobody approving. A person's later decision takes a fax off this count. */
export const aloneToday = (state: AgentState = kept, faxes: AgentFax[] = AGENT_FAXES) => faxes.filter((fax) => fax.patients.some(({ id }) => state.alone[id])).length;

/** The waiting faxes the agent may file alone now: those that pass the rule, oldest first, up to what is left of the day's limit. */
export function aloneBatch(faxes: AgentFax[], state: AgentState, limit: number): AgentFax[] {
  const sure = faxes.filter((fax) => agentStatus(fax, state) === 'review' && fax.patients.every((patient) => pick(fax, patient, state)));
  return [...sure].sort((a, b) => a.received.localeCompare(b.received)).slice(0, Math.max(0, limit - aloneToday(state, faxes)));
}

export function fileAlone(limit = DEFAULT_DAILY_LIMIT): number {
  const now = dayjs().toISOString();
  const sure = aloneBatch(AGENT_FAXES, kept, limit);
  for (const fax of sure) {
    for (const patient of fax.patients) {
      kept = {
        ...kept, choice: { ...kept.choice, [patient.id]: pick(fax, patient, kept)! }, decision: { ...kept.decision, [patient.id]: 'done' },
        decidedAt: { ...kept.decidedAt, [patient.id]: now }, alone: { ...kept.alone, [patient.id]: true },
      };
    }
  }
  return sure.length;
}

/** A row per fax the agent filed alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: AgentState = kept, faxes: AgentFax[] = AGENT_FAXES): AloneItem[] => faxes
  .filter((fax) => fax.patients.some(({ id }) => state.alone[id]))
  .map((fax) => ({
    id: fax.id, what: `Filed a fax from ${fax.from}: ${fax.type.toLowerCase()}`,
    step: fax.patients.some(({ id }) => state.choice[id] === NEW_CHART) ? 'Create a new patient' : 'File to an existing chart',
    at: state.decidedAt[fax.patients[0].id], looked: agentStatus(fax, state) !== 'alone',
  }));

/** Whether every patient on this fax is filed to a chart by now, by a person or by the agent. */
export const isFiled = (fax: AgentFax) => ['done', 'alone'].includes(agentStatus(fax, kept));

/** Faxes the agent filed alone that nobody has looked at yet: for the dashboard and Settings > AI Agents. */
export const unseenFaxes = (state: AgentState = kept, faxes: AgentFax[] = AGENT_FAXES) => faxes.filter((fax) => agentStatus(fax, state) === 'alone').length;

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

/** What the fax agent filed to one chart, newest first: the scribe shows it before the visit starts. */
export const filedFor = (mrn: string, filed = filedFaxes()) => filed.filter((row) => row.mrn === mrn).sort((a, b) => b.received.localeCompare(a.received));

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
    return own !== 'done' && own !== 'alone' && fax.patients.length > 0 && fax.patients.every(isDecided) ? 'byHand' : own;
  };

  return {
    state,
    put,
    find,
    status,
    inView: (fax: Pick<IncomingFax, 'srfax_fax_id' | 'patients'>, view: FaxView) => {
      const own = status(fax);
      if (view === 'approval') return own === 'review' || own === 'part' || own === 'dismissed';
      if (view === 'person' || view === 'filtered' || view === 'alone') return own === view;
      return own !== 'filtered';
    },
    decide: (patient: AgentPatient, decision: 'done' | 'dismissed' | undefined) => {
      // From here on a person decided, whatever the agent did alone before.
      put('alone', patient.id, false);
      put('decision', patient.id, decision);
      put('decidedAt', patient.id, dayjs().toISOString());
    },
    /** A person has seen what the agent filed alone and leaves it as it is. */
    look: (patient: AgentPatient) => put('looked', patient.id, dayjs().toISOString()),
  };
}

export type FaxAgent = ReturnType<typeof useFaxAgent>;
