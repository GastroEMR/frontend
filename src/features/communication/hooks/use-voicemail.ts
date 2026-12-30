import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AloneItem } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import { AGAIN_AFTER, BACKUP, BACKUP_AFTER, CLINICIAN, SAMPLE_VOICEMAILS, type Voicemail } from '../data/voicemail-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const VOICEMAILS: Voicemail[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_VOICEMAILS : [];

export const HAS_VOICEMAIL = VOICEMAILS.length > 0;

export type VoicemailStatus = 'urgent' | 'accepted' | 'working' | 'review' | 'person' | 'taken' | 'callback' | 'failed' | 'lead' | 'alone' | 'sent' | 'done';

export const VOICEMAIL_BADGE: Record<VoicemailStatus, Parameters<typeof AgentPill>[0]> = {
  urgent: { label: 'Urgent, nobody calling', tone: 'critical' },
  accepted: { label: 'Urgent, calling back', tone: 'warning' },
  working: { label: 'Writing it out', tone: 'info' },
  review: { label: 'Needs approval', tone: 'warning' },
  person: { label: 'Needs a person', tone: 'critical' },
  taken: { label: 'With you', tone: 'warning' },
  callback: { label: 'Call back', tone: 'info' },
  failed: { label: 'Could not finish', tone: 'critical' },
  lead: { label: 'Lead created', tone: 'success' },
  alone: { label: 'Sent by agent', tone: 'info' },
  sent: { label: 'Text sent', tone: 'success' },
  done: { label: 'Done', tone: 'success' },
};

export type VoicemailView = 'all' | 'urgent' | 'review' | 'alone' | 'callback' | 'person' | 'done';
export const VOICEMAIL_VIEWS: { id: VoicemailView; label: string; has?: VoicemailStatus[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'urgent', label: 'Urgent', has: ['urgent', 'accepted'] },
  { id: 'review', label: 'Needs approval', has: ['review'] },
  { id: 'alone', label: 'Sent by agent', has: ['alone'] },
  { id: 'callback', label: 'Call back', has: ['callback', 'failed'] },
  { id: 'person', label: 'Needs a person', has: ['person', 'taken'] },
  { id: 'done', label: 'Done', has: ['lead', 'sent', 'done'] },
];

/** What staff have done. Keys are voicemail ids; every value is the time it happened. */
export type VoicemailState = Record<
  /** `read`: written out in front of staff. `byPhone`: staff chose a call over the text. `raised`: marked urgent by staff. `accepted`: a clinician took the call-back. `missed`: called, no answer. `alone`: the agent sent the text with no approval, while it ran fully autonomous. `looked`: a person has looked at that since. */
  'read' | 'opened' | 'raised' | 'accepted' | 'taken' | 'byPhone' | 'sent' | 'missed' | 'closed' | 'alone' | 'looked',
  Record<string, string | undefined>
>;

export const EMPTY_VOICEMAIL_STATE: VoicemailState = {
  read: {}, opened: {}, raised: {}, accepted: {}, taken: {}, byPhone: {}, sent: {}, missed: {}, closed: {}, alone: {}, looked: {},
};

export function voicemailStatus({ id, live, category, action, handledBy, failed }: Voicemail, state: VoicemailState): VoicemailStatus {
  if (live && !state.read[id]) return 'working';
  if (state.closed[id]) return 'done';
  if (category === 'urgent' || state.raised[id]) return state.accepted[id] ? 'accepted' : 'urgent';
  if (failed) return 'failed';
  if (handledBy || state.sent[id]) return state.alone[id] && !state.looked[id] ? 'alone' : 'sent';
  if (action === 'text' && !state.byPhone[id]) return 'review';
  if (action === 'lead') return 'lead';
  if (action === 'person') return state.taken[id] ? 'taken' : 'person';
  return 'callback';
}

const OPEN_FIRST: VoicemailStatus[] = ['urgent', 'accepted'];

/** Newest first, with an urgent message on top until someone has called back. */
export const inOrder = (voicemails: Voicemail[], state: VoicemailState) =>
  [...voicemails].sort((a, b) => {
    const [first, second] = [a, b].map((row) => Number(OPEN_FIRST.includes(voicemailStatus(row, state))));
    return second - first || b.received.localeCompare(a.received);
  });

/** The text to the caller: no reason for the visit, and always a way to opt out. */
export const textFor = ({ name }: Voicemail) =>
  `Hi ${name.split(' ')[0]}, this is GastroEMR Main Clinic. Use this link to ask for a visit or to move one: gastroemr.example/visit. Reply STOP to opt out.`;

/** What approving the text does: said before it is done, then ticked off. */
export const sendSteps = ({ phone, match, received }: Voicemail): string[] => [
  'Checks that the number can get texts and has not opted out',
  `Sends the text to ${phone}`,
  `Saves the message to the chart of ${match?.name} as Voicemail_${dayjs(received).format('YYYYMMDD')}`,
];

/** What a clinician decided on the call-back to an urgent caller. It goes to the chart as a phone note. */
export interface CallResult { what: string; note: string }

/** Why an urgent message cannot be closed yet. The system has no phone, so what was decided exists only if it is written down. */
export const closeLock = (note: string) => (note.trim() ? '' : 'Write what you decided on the call');

/** Everything that happened to a message, oldest first. */
export function voicemailHistory(voicemail: Voicemail, state: VoicemailState, result?: CallResult): { at: string; text: string }[] {
  const { id, received, category, action, handledBy, live, failed } = voicemail;
  const after = (minutes: number, from = received) => dayjs(from).add(minutes, 'minute').toISOString();
  const written = live ? (state.read[id] ?? received) : after(1);
  const did = { alert: '', text: 'The agent drafted a text', task: 'The agent created a call-back task for the front desk', lead: 'The agent created a lead and a call-back task for the front desk', person: 'The agent sent it to the front desk' }[action];
  const alertedAt = category === 'urgent' ? after(1) : state.raised[id];
  const backupAt = alertedAt && after(BACKUP_AFTER, alertedAt);
  const againAt = alertedAt && after(AGAIN_AFTER, alertedAt);
  const takenBy = state.accepted[id] ?? dayjs().toISOString();
  const steps: [at: string | undefined, text: string][] = [
    [received, 'Voicemail received'],
    [written, 'The agent wrote it out and sorted it'],
    [written, did],
    [state.alone[id], 'The agent sent the text on its own and saved the message to the chart'],
    [state.looked[id], 'You looked at what the agent did'],
    [state.byPhone[id], state.alone[id] ? 'You asked for a call as well. Call-back task created' : 'You chose a call instead of the text. Call-back task created'],
    [category === 'urgent' ? undefined : state.raised[id], 'You marked it urgent'],
    [alertedAt, `${CLINICIAN} was alerted`],
    // Only once the time is up, and only if nobody had taken the call-back by then.
    [backupAt && backupAt <= takenBy ? backupAt : undefined, `Nobody had taken the call-back. ${BACKUP} was alerted`],
    [againAt && againAt <= takenBy ? againAt : undefined, 'Still nobody. Both were alerted again, and an administrator was told'],
    [state.accepted[id], 'You took the call-back. The alerts stopped'],
    [state.taken[id], 'You took it'],
    [state.missed[id], 'You called. No answer'],
    [handledBy ? after(6) : state.alone[id] ? undefined : state.sent[id], failed ? `${handledBy} approved the text` : `${handledBy ?? 'You'} approved the text. It was sent, and the message saved to the chart`],
    [failed ? after(7) : undefined, 'The text was not delivered. The agent created a call-back task for the front desk'],
    [state.closed[id], result ? `You reached the caller: ${result.what.toLowerCase()}. Phone note saved to the chart. Closed` : 'You reached the caller. Closed'],
  ];
  return steps.flatMap(([at, text]) => (at && text ? [{ at, text }] : [])).sort((a, b) => a.at.localeCompare(b.at));
}

// Kept while the app is open, so opening another page and coming back does not undo anything. A refresh starts over.
let kept = EMPTY_VOICEMAIL_STATE;
let keptResults: Record<string, CallResult | undefined> = {};

/**
 * The texts the agent may send with nobody approving: a caller matched to one chart. An urgent message never gets this
 * far, and neither does a number that opted out. What it sent once it never sends again.
 */
export const textsAlone = (voicemails: Voicemail[], state: VoicemailState, room: number) =>
  voicemails.filter((row) => voicemailStatus(row, state) === 'review' && row.match && !state.alone[row.id]).slice(0, room);

/** Fully autonomous (Settings > AI Agents): sends every text that passes the rule, and says how many. */
export function textAlone(): number {
  const now = dayjs().toISOString();
  const sure = textsAlone(VOICEMAILS, kept, aloneRoom('voicemail', kept.alone));
  sure.forEach(({ id }) => { kept = { ...kept, sent: { ...kept.sent, [id]: now }, alone: { ...kept.alone, [id]: now } }; });
  return sure.length;
}

/** A row per text the agent sent alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: VoicemailState = kept, voicemails: Voicemail[] = VOICEMAILS): AloneItem[] => voicemails.flatMap((row) => {
  const at = state.alone[row.id];
  return at ? [{ id: row.id, what: 'Texted a booking link to a caller', step: 'Text a booking link', at, looked: voicemailStatus(row, state) !== 'alone' }] : [];
});

export function useVoicemail() {
  const [state, setState] = useState(kept);
  const [results, setResults] = useState(keptResults);
  return {
    state,
    results,
    /** Closes an urgent message with what the clinician decided on the call. */
    close: (id: string, result: CallResult) => {
      keptResults = { ...keptResults, [id]: result };
      setResults(keptResults);
      kept = { ...kept, closed: { ...kept.closed, [id]: dayjs().toISOString() } };
      setState(kept);
    },
    /** Records that something happened to a message, now. */
    mark: (what: keyof VoicemailState, id: string) => {
      kept = { ...kept, [what]: { ...kept[what], [id]: dayjs().toISOString() } };
      // A message just written out may be one the agent may answer alone.
      textAlone();
      setState(kept);
    },
    /** A text cannot be taken back: staff call the patient the agent texted alone. */
    callToo: (id: string) => {
      kept = { ...kept, sent: { ...kept.sent, [id]: undefined }, byPhone: { ...kept.byPhone, [id]: dayjs().toISOString() } };
      setState(kept);
    },
  };
}

export type VoicemailRun = ReturnType<typeof useVoicemail>;
