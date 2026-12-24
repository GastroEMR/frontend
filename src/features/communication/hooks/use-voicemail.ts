import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentPill } from '../../referrals/components/referral-badges';
import { BACKUP, BACKUP_AFTER, CLINICIAN, SAMPLE_VOICEMAILS, type Voicemail } from '../data/voicemail-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const VOICEMAILS: Voicemail[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_VOICEMAILS : [];

export const HAS_VOICEMAIL = VOICEMAILS.length > 0;

export type VoicemailStatus = 'urgent' | 'accepted' | 'working' | 'review' | 'person' | 'taken' | 'callback' | 'failed' | 'lead' | 'sent' | 'done';

export const VOICEMAIL_BADGE: Record<VoicemailStatus, Parameters<typeof AgentPill>[0]> = {
  urgent: { label: 'Urgent, not accepted', tone: 'critical' },
  accepted: { label: 'Urgent, accepted', tone: 'warning' },
  working: { label: 'Writing it out', tone: 'info' },
  review: { label: 'Needs approval', tone: 'warning' },
  person: { label: 'Needs a person', tone: 'critical' },
  taken: { label: 'With you', tone: 'warning' },
  callback: { label: 'Call back', tone: 'info' },
  failed: { label: 'Could not finish', tone: 'critical' },
  lead: { label: 'Lead created', tone: 'success' },
  sent: { label: 'Text sent', tone: 'success' },
  done: { label: 'Done', tone: 'success' },
};

export type VoicemailView = 'all' | 'urgent' | 'review' | 'callback' | 'person' | 'done';
export const VOICEMAIL_VIEWS: { id: VoicemailView; label: string; has?: VoicemailStatus[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'urgent', label: 'Urgent', has: ['urgent', 'accepted'] },
  { id: 'review', label: 'Needs approval', has: ['review'] },
  { id: 'callback', label: 'Call back', has: ['callback', 'failed'] },
  { id: 'person', label: 'Needs a person', has: ['person', 'taken'] },
  { id: 'done', label: 'Done', has: ['lead', 'sent', 'done'] },
];

/** What staff have done. Keys are voicemail ids; every value is the time it happened. */
export type VoicemailState = Record<
  /** `read`: written out in front of staff. `byPhone`: staff chose a call over the text. `raised`: marked urgent by staff. `missed`: called, no answer. */
  'read' | 'opened' | 'raised' | 'accepted' | 'taken' | 'byPhone' | 'sent' | 'missed' | 'closed',
  Record<string, string | undefined>
>;

export const EMPTY_VOICEMAIL_STATE: VoicemailState = {
  read: {}, opened: {}, raised: {}, accepted: {}, taken: {}, byPhone: {}, sent: {}, missed: {}, closed: {},
};

export function voicemailStatus({ id, live, category, action, handledBy, failed }: Voicemail, state: VoicemailState): VoicemailStatus {
  if (live && !state.read[id]) return 'working';
  if (state.closed[id]) return 'done';
  if (category === 'urgent' || state.raised[id]) return state.accepted[id] ? 'accepted' : 'urgent';
  if (failed) return 'failed';
  if (handledBy || state.sent[id]) return 'sent';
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
  `Hi ${name.split(' ')[0]}, this is GastroEMR Main Clinic. Use this link to book or change your visit: gastroemr.example/visit. Reply STOP to opt out.`;

/** What approving the text does: said before it is done, then ticked off. */
export const sendSteps = ({ phone, match, received }: Voicemail): string[] => [
  'Checks that the number can get texts and has not opted out',
  `Sends the text to ${phone}`,
  `Saves the message to the chart of ${match?.name} as Voicemail_${dayjs(received).format('YYYYMMDD')}`,
];

/** Everything that happened to a message, oldest first. */
export function voicemailHistory(voicemail: Voicemail, state: VoicemailState): { at: string; text: string }[] {
  const { id, received, category, action, handledBy, live, failed } = voicemail;
  const after = (minutes: number, from = received) => dayjs(from).add(minutes, 'minute').toISOString();
  const written = live ? (state.read[id] ?? received) : after(1);
  const did = { alert: '', text: 'The agent drafted a text', task: 'The agent created a call-back task for the front desk', lead: 'The agent created a lead', person: 'The agent sent it to the front desk' }[action];
  const alertedAt = category === 'urgent' ? after(1) : state.raised[id];
  const backupAt = alertedAt && after(BACKUP_AFTER, alertedAt);
  const steps: [at: string | undefined, text: string][] = [
    [received, 'Voicemail received'],
    [written, 'The agent wrote it out and sorted it'],
    [written, did],
    [state.byPhone[id], 'You chose a call instead of the text. Call-back task created'],
    [category === 'urgent' ? undefined : state.raised[id], 'You marked it urgent'],
    [alertedAt, `${CLINICIAN} was alerted`],
    // Only once the time is up, and only if nobody had accepted by then.
    [backupAt && backupAt <= (state.accepted[id] ?? dayjs().toISOString()) ? backupAt : undefined, `Nobody had accepted. ${BACKUP} was alerted`],
    [state.accepted[id], 'You accepted the call'],
    [state.taken[id], 'You took it'],
    [state.missed[id], 'You called. No answer'],
    [handledBy ? after(6) : state.sent[id], failed ? `${handledBy} approved the text` : `${handledBy ?? 'You'} approved the text. It was sent, and the message saved to the chart`],
    [failed ? after(7) : undefined, 'The text was not delivered. The agent created a call-back task for the front desk'],
    [state.closed[id], 'You reached the caller. Closed'],
  ];
  return steps.flatMap(([at, text]) => (at && text ? [{ at, text }] : [])).sort((a, b) => a.at.localeCompare(b.at));
}

// Kept while the app is open, so opening another page and coming back does not undo anything. A refresh starts over.
let kept = EMPTY_VOICEMAIL_STATE;

export function useVoicemail() {
  const [state, setState] = useState(kept);
  return {
    state,
    /** Records that something happened to a message, now. */
    mark: (what: keyof VoicemailState, id: string) => {
      kept = { ...kept, [what]: { ...kept[what], [id]: dayjs().toISOString() } };
      setState(kept);
    },
  };
}

export type VoicemailRun = ReturnType<typeof useVoicemail>;
