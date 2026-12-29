import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentPill } from '../../referrals/components/referral-badges';
import { HOLD_FOR, SAMPLE_VOICE_CALLS, slotLabel, type VoiceCall } from '../data/voice-calls-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const VOICE_CALLS: VoiceCall[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_VOICE_CALLS : [];

export const HAS_VOICE_AGENT = VOICE_CALLS.length > 0;

export type CallStatus = 'hold' | 'booked' | 'released' | 'task' | 'closed' | 'transferred' | 'urgent';

export const CALL_BADGE: Record<CallStatus, Parameters<typeof AgentPill>[0]> = {
  hold: { label: 'Time held, needs approval', tone: 'warning' },
  booked: { label: 'Booked', tone: 'success' },
  released: { label: 'Call back', tone: 'info' },
  task: { label: 'Call back', tone: 'info' },
  closed: { label: 'Done', tone: 'success' },
  transferred: { label: 'Transferred', tone: 'success' },
  urgent: { label: 'Urgent, transferred', tone: 'critical' },
};

export type CallView = 'all' | 'hold' | 'callback' | 'urgent' | 'done';
export const CALL_VIEWS: { id: CallView; label: string; has?: CallStatus[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'hold', label: 'Needs approval', has: ['hold'] },
  { id: 'callback', label: 'Call back', has: ['released', 'task'] },
  { id: 'urgent', label: 'Urgent', has: ['urgent'] },
  { id: 'done', label: 'Done', has: ['booked', 'closed', 'transferred'] },
];

/** What staff have done. Keys are call ids; every value is the time it happened. */
export type CallState = Record<'booked' | 'released' | 'closed', Record<string, string | undefined>>;
export const EMPTY_CALL_STATE: CallState = { booked: {}, released: {}, closed: {} };

export function callStatus({ id, outcome, handledBy, expired }: VoiceCall, state: CallState): CallStatus {
  if (outcome === 'urgent') return 'urgent';
  if (outcome === 'transfer') return 'transferred';
  if (state.closed[id]) return 'closed';
  if (outcome === 'task') return 'task';
  if (handledBy || state.booked[id]) return 'booked';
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
    [handledBy ? dayjs(ended).add(12, 'minute').toISOString() : state.booked[id], `${handledBy ?? 'You'} confirmed the time. The visit is booked and the caller was texted`],
    [expired ? dayjs(ended).add(1, 'day').toISOString() : undefined, `Not confirmed within ${HOLD_FOR}. The agent released the time and opened a call-back task`],
    [state.released[id], 'You released the time. Call-back task created'],
    [state.closed[id], 'You reached the caller. Closed'],
  ];
  return steps.flatMap(([at, text]) => (at ? [{ at, text }] : [])).sort((a, b) => a.at.localeCompare(b.at));
}

// Kept while the app is open, so opening another page and coming back does not undo anything. A refresh starts over.
let kept = EMPTY_CALL_STATE;

export function useVoiceCalls() {
  const [state, setState] = useState(kept);
  return {
    state,
    /** Records that something happened to a call, now. */
    mark: (what: keyof CallState, id: string) => {
      kept = { ...kept, [what]: { ...kept[what], [id]: dayjs().toISOString() } };
      setState(kept);
    },
  };
}

export type VoiceRun = ReturnType<typeof useVoiceCalls>;
