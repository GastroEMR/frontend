import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AloneItem } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import {
  LATE_FEE, LATE_WITHIN_HOURS, REVIEW_AFTER_HOURS, REVIEW_FROM_HOUR, REVIEW_TO_HOUR, SAMPLE_TEXT_THREADS, slotLabel, type RescheduleThread, type ReviewRequest, type TextThread,
} from '../data/text-agent-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const TEXT_THREADS: TextThread[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_TEXT_THREADS : [];

export const HAS_TEXT_AGENT = TEXT_THREADS.length > 0;

export type TextStatus =
  /** Rescheduling. */
  | 'approve' | 'waiting' | 'alone' | 'moved' | 'person' | 'call' | 'closed'
  /** Review requests. */
  | 'scheduled' | 'sent' | 'held' | 'reply' | 'failed';

export const TEXT_BADGE: Record<TextStatus, Parameters<typeof AgentPill>[0]> = {
  approve: { label: 'Needs approval', tone: 'warning' },
  waiting: { label: 'Waiting for patient', tone: 'info' },
  alone: { label: 'Moved by agent', tone: 'info' },
  moved: { label: 'Visit moved', tone: 'success' },
  person: { label: 'Needs a person', tone: 'critical' },
  call: { label: 'Staff call task', tone: 'info' },
  closed: { label: 'Done', tone: 'success' },
  scheduled: { label: 'Review request scheduled', tone: 'info' },
  sent: { label: 'Review request sent', tone: 'success' },
  held: { label: 'Not sent', tone: 'neutral' },
  reply: { label: 'Needs a person', tone: 'critical' },
  failed: { label: 'Could not send', tone: 'neutral' },
};

export const TEXT_VIEWS: { id: string; label: string; has?: TextStatus[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'approve', label: 'Needs approval', has: ['approve'] },
  { id: 'alone', label: 'Moved by agent', has: ['alone'] },
  { id: 'person', label: 'Needs a person', has: ['person', 'call', 'reply'] },
  { id: 'waiting', label: 'Waiting', has: ['waiting', 'scheduled'] },
  { id: 'done', label: 'Done', has: ['moved', 'closed', 'sent', 'held', 'failed'] },
];

/**
 * What staff have done. Keys are thread ids; every value is the time it happened. `alone`: the agent moved the visit
 * with no approval, while it ran fully autonomous. `looked`: a person has looked at that since.
 */
export type TextState = Record<'moved' | 'byPhone' | 'closed' | 'alone' | 'looked', Record<string, string | undefined>> & {
  /** Review requests are turned off for the whole practice: nothing scheduled goes out. */
  reviewsOff?: boolean;
  /** The late cancellation fee in dollars, once the practice changed it. `LATE_FEE` until then. */
  lateFee?: number;
};
export const EMPTY_TEXT_STATE: TextState = { moved: {}, byPhone: {}, closed: {}, alone: {}, looked: {} };

/** The agent called the patient and offered the times by phone: the patient had picked none by text. Never a staff call. */
export const aiCalled = (thread: TextThread) => thread.messages.some(({ from }) => from === 'call');

/** The late cancellation fee applies: the patient first said they cannot come less than 24 hours before the visit. */
export const isLate = ({ visitAt, messages }: RescheduleThread) =>
  dayjs(visitAt).diff(messages.find(({ from }) => from === 'patient')?.at, 'hour', true) < LATE_WITHIN_HOURS;

export function textStatus(thread: TextThread, state: TextState): TextStatus {
  const { id } = thread;
  if (thread.kind === 'review') {
    if (thread.held) return 'held';
    if (thread.failed) return 'failed';
    if (thread.replied) return state.closed[id] ? 'closed' : 'reply';
    if (thread.messages.length) return 'sent';
    return state.reviewsOff ? 'held' : 'scheduled';
  }
  if (state.closed[id]) return 'closed';
  if (thread.person) return 'person';
  if (thread.handledBy || state.moved[id]) return state.alone[id] && !state.looked[id] ? 'alone' : 'moved';
  if (state.byPhone[id]) return 'call';
  // The front desk get a call task only when no time was picked on the AI call either.
  if (thread.picked === undefined) return aiCalled(thread) ? 'call' : 'waiting';
  return 'approve';
}

/** The time the patient picked, as shown. */
export const pickedSlot = ({ offered, picked }: RescheduleThread) => (offered && picked !== undefined ? slotLabel(offered[picked]) : '');

/** When a scheduled review request goes out: 2 hours after checkout, moved to 9:00 AM when that falls outside the sending hours. */
export function reviewDue({ checkedOut }: ReviewRequest) {
  const due = dayjs(checkedOut).add(REVIEW_AFTER_HOURS, 'hour');
  if (due.hour() >= REVIEW_FROM_HOUR && due.hour() < REVIEW_TO_HOUR) return due.toISOString();
  return (due.hour() < REVIEW_FROM_HOUR ? due : due.add(1, 'day')).hour(REVIEW_FROM_HOUR).minute(0).second(0).millisecond(0).toISOString();
}

/** What approving a move does: said before it is done, then ticked off. The old visit is cancelled last, so the patient never has none. */
export const moveSteps = (thread: RescheduleThread): string[] => [
  'Checks that the new time is still open',
  // Before anything is moved: a charge that fails leaves the first visit as it is.
  ...(thread.fee?.card ? [`Charges the $${LATE_FEE} late cancellation fee to the card on file, through the payment company`] : []),
  `Books ${pickedSlot(thread)}`,
  `Cancels ${slotLabel(thread.visitAt)} with the reason "${aiCalled(thread) ? 'Patient asked on the AI call' : 'Patient asked by text'}"`,
  `Texts the confirmation to ${thread.phone}`,
];

// Kept while the app is open, so opening another page and coming back does not undo anything. A refresh starts over.
let kept = EMPTY_TEXT_STATE;

/** This close to the first visit the agent moves nothing alone: the patient may be on the way. */
const ALONE_UNTIL_HOURS = 2;

/**
 * The visits the agent may move with nobody approving: an office visit (a procedure never gets this far) to the time
 * the patient picked, and not this close to the first visit. A late cancellation fee has to be paid, or have a card
 * on file to charge. What it moved once it never moves again.
 */
export const threadsAlone = (threads: TextThread[], state: TextState, room: number, now = dayjs()) => threads
  .filter((thread) => textStatus(thread, state) === 'approve' && !state.alone[thread.id] && thread.kind === 'reschedule' && (!thread.fee || thread.fee.card || thread.fee.paid) && dayjs(thread.visitAt).diff(now, 'hour', true) >= ALONE_UNTIL_HOURS)
  .slice(0, room);

/** Fully autonomous (Settings > AI Agents): moves every visit that passes the rule, and says how many. */
export function moveAlone(): number {
  const now = dayjs().toISOString();
  const sure = threadsAlone(TEXT_THREADS, kept, aloneRoom('reschedule', kept.alone));
  sure.forEach(({ id }) => { kept = { ...kept, moved: { ...kept.moved, [id]: now }, alone: { ...kept.alone, [id]: now } }; });
  return sure.length;
}

/** A row per visit the agent moved alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: TextState = kept, threads: TextThread[] = TEXT_THREADS): AloneItem[] => threads.flatMap((thread) => {
  const at = state.alone[thread.id];
  return at ? [{ id: thread.id, what: 'Moved an office visit to the time the patient picked', step: 'Move the visit to the picked time', at, looked: textStatus(thread, state) !== 'alone' }] : [];
});

export function useTextAgent() {
  const [state, setState] = useState(kept);
  return {
    state,
    /** Records that something happened to a thread, now. */
    /** The practice-wide switch for review requests. */
    setReviews: (on: boolean) => { kept = { ...kept, reviewsOff: !on }; setState(kept); },
    /** The practice's late cancellation fee, in dollars, for changes from now on. */
    setLateFee: (lateFee: number) => { kept = { ...kept, lateFee }; setState(kept); },
    mark: (what: 'moved' | 'byPhone' | 'closed' | 'looked', id: string) => {
      kept = { ...kept, [what]: { ...kept[what], [id]: dayjs().toISOString() } };
      setState(kept);
    },
    /** Staff take back a move the agent made alone, and call the patient: the first visit is booked again. */
    undo: (id: string) => {
      kept = { ...kept, moved: { ...kept.moved, [id]: undefined }, byPhone: { ...kept.byPhone, [id]: dayjs().toISOString() } };
      setState(kept);
    },
  };
}

export type TextRun = ReturnType<typeof useTextAgent>;
