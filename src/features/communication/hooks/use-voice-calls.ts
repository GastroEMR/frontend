import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AloneItem } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import { HOLD_FOR, SAMPLE_VOICE_CALLS, slotLabel, type VoiceCall } from '../data/voice-calls-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const VOICE_CALLS: VoiceCall[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_VOICE_CALLS : [];

export const HAS_VOICE_AGENT = VOICE_CALLS.length > 0;

export type CallStatus = 'hold' | 'alone' | 'booked' | 'released' | 'task' | 'closed' | 'transferred' | 'urgent';

export const CALL_BADGE: Record<CallStatus, Parameters<typeof AgentPill>[0]> = {
  hold: { label: 'Needs approval', tone: 'warning' },
  alone: { label: 'Booked by agent', tone: 'info' },
  booked: { label: 'Booked', tone: 'success' },
  released: { label: 'Call back', tone: 'info' },
  task: { label: 'Call back', tone: 'info' },
  closed: { label: 'Done', tone: 'success' },
  transferred: { label: 'Transferred', tone: 'success' },
  urgent: { label: 'Urgent, transferred', tone: 'critical' },
};

export type CallView = 'all' | 'hold' | 'alone' | 'callback' | 'urgent' | 'done';
export const CALL_VIEWS: { id: CallView; label: string; has?: CallStatus[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'hold', label: 'Needs approval', has: ['hold'] },
  { id: 'alone', label: 'Booked by agent', has: ['alone'] },
  { id: 'callback', label: 'Call back', has: ['released', 'task'] },
  { id: 'urgent', label: 'Urgent', has: ['urgent'] },
  { id: 'done', label: 'Done', has: ['booked', 'closed', 'transferred'] },
];

/**
 * What staff have done. Keys are call ids; every value is the time it happened. `alone`: the agent booked it with no
 * approval, while it ran fully autonomous. `looked`: a person has looked at that since.
 */
export type CallState = Record<'booked' | 'released' | 'closed' | 'alone' | 'looked', Record<string, string | undefined>>;
export const EMPTY_CALL_STATE: CallState = { booked: {}, released: {}, closed: {}, alone: {}, looked: {} };

export function callStatus({ id, outcome, handledBy, expired }: VoiceCall, state: CallState): CallStatus {
  if (outcome === 'urgent') return 'urgent';
  if (outcome === 'transfer') return 'transferred';
  if (state.closed[id]) return 'closed';
  if (outcome === 'task') return 'task';
  if (handledBy || state.booked[id]) return state.alone[id] && !state.looked[id] ? 'alone' : 'booked';
  return expired || state.released[id] ? 'released' : 'hold';
}

/** The time the caller picked, as shown. */
export const pickedSlot = ({ offered, picked }: VoiceCall) => (offered && picked !== undefined ? slotLabel(offered[picked]) : '');

/** The confirmation text: the time and the place, never the reason for the visit, and always a way to opt out. */
export const confirmText = (call: VoiceCall) =>
  `Hi ${call.name.split(' ')[0]}, your visit at GastroEMR Main Clinic is confirmed for ${pickedSlot(call)}. Reply STOP to opt out.`;

/** What confirming does: said before it is done, then ticked off. */
export const confirmSteps = (call: VoiceCall): string[] => [
  'Checks that the time is still open',
  ...(call.lead ? ['You check whether the plan needs a referral on file'] : []),
  call.lead ? `Converts the lead to a patient, after you check no chart looks similar, then books ${pickedSlot(call)}` : `Books ${pickedSlot(call)} on the chart of ${call.match?.name}`,
  `Texts the confirmation to ${call.phone}`,
];

/** Everything that happened to a call, oldest first. */
export function callHistory(call: VoiceCall, state: CallState): { at: string; text: string }[] {
  const { id, received, seconds, outcome, to, lead, handledBy, expired } = call;
  const ended = dayjs(received).add(seconds, 'second').toISOString();
  const did: Record<VoiceCall['outcome'], string> = {
    hold: `The agent held ${pickedSlot(call)} for ${HOLD_FOR}`,
    task: 'The agent opened a call-back task for the front desk',
    transfer: `The agent transferred the call to ${to}`,
    urgent: `The agent transferred the call to ${to}. Answered`,
  };
  const steps: [at: string | undefined, text: string][] = [
    [received, 'The agent answered the call'],
    [lead ? ended : undefined, 'No chart matched. The agent created a lead'],
    [ended, did[outcome]],
    [state.alone[id], 'The agent booked the visit on its own and texted the caller'],
    [handledBy ? dayjs(ended).add(12, 'minute').toISOString() : state.alone[id] ? undefined : state.booked[id], `${handledBy ?? 'You'} confirmed the time. The visit is booked and the caller was texted`],
    [state.looked[id], 'You looked at what the agent did'],
    [expired ? dayjs(ended).add(1, 'day').toISOString() : undefined, `Not confirmed within ${HOLD_FOR}. The agent released the time and opened a call-back task`],
    [state.released[id], `You ${state.alone[id] ? 'cancelled the visit' : 'released the time'}. Call-back task created`],
    [state.closed[id], 'You reached the caller. Closed'],
  ];
  return steps.flatMap(([at, text]) => (at ? [{ at, text }] : [])).sort((a, b) => a.at.localeCompare(b.at));
}

// Kept while the app is open, so opening another page and coming back does not undo anything. A refresh starts over.
let kept = EMPTY_CALL_STATE;

/**
 * The held times the agent may book with nobody approving: an existing patient whose name and birth date match one
 * chart. A caller with no chart always waits for a person. What it booked once it never books again, so a visit staff
 * cancelled stays cancelled.
 */
export const callsAlone = (calls: VoiceCall[], state: CallState, room: number) =>
  calls.filter((call) => callStatus(call, state) === 'hold' && call.match && !call.lead && !state.alone[call.id]).slice(0, room);

/** Fully autonomous (Settings > AI Agents): books every held time that passes the rule, and says how many. */
export function bookAlone(): number {
  const now = dayjs().toISOString();
  const sure = callsAlone(VOICE_CALLS, kept, aloneRoom('voice', kept.alone));
  sure.forEach(({ id }) => { kept = { ...kept, booked: { ...kept.booked, [id]: now }, alone: { ...kept.alone, [id]: now } }; });
  return sure.length;
}

/** A row per visit the agent booked alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: CallState = kept, calls: VoiceCall[] = VOICE_CALLS): AloneItem[] => calls.flatMap((call) => {
  const at = state.alone[call.id];
  return at ? [{ id: call.id, what: 'Booked an office visit at the time the caller picked', step: 'Confirm the held time and book the visit', at, looked: callStatus(call, state) !== 'alone' }] : [];
});

export function useVoiceCalls() {
  const [state, setState] = useState(kept);
  return {
    state,
    /** Records that something happened to a call, now. */
    mark: (what: keyof CallState, id: string) => {
      kept = { ...kept, [what]: { ...kept[what], [id]: dayjs().toISOString() } };
      setState(kept);
    },
    /** Staff take back a visit the agent booked alone, and call the patient. */
    undo: (id: string) => {
      kept = { ...kept, booked: { ...kept.booked, [id]: undefined }, released: { ...kept.released, [id]: dayjs().toISOString() } };
      setState(kept);
    },
  };
}

export type VoiceRun = ReturnType<typeof useVoiceCalls>;
