import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentPill } from '../../referrals/components/referral-badges';
import {
  REVIEW_AFTER_HOURS, REVIEW_FROM_HOUR, REVIEW_TO_HOUR, SAMPLE_TEXT_THREADS, slotLabel, type RescheduleThread, type ReviewRequest, type TextThread,
} from '../data/text-agent-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const TEXT_THREADS: TextThread[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_TEXT_THREADS : [];

export const HAS_TEXT_AGENT = TEXT_THREADS.length > 0;

export type TextStatus =
  /** Rescheduling. */
  | 'approve' | 'waiting' | 'moved' | 'person' | 'call' | 'closed'
  /** Review requests. */
  | 'scheduled' | 'sent' | 'held' | 'reply' | 'failed';

export const TEXT_BADGE: Record<TextStatus, Parameters<typeof AgentPill>[0]> = {
  approve: { label: 'Needs approval', tone: 'warning' },
  waiting: { label: 'Waiting for patient', tone: 'info' },
  moved: { label: 'Visit moved', tone: 'success' },
  person: { label: 'Needs a person', tone: 'critical' },
  call: { label: 'Call back', tone: 'info' },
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
  { id: 'person', label: 'Needs a person', has: ['person', 'call', 'reply'] },
  { id: 'waiting', label: 'Waiting', has: ['waiting', 'scheduled'] },
  { id: 'done', label: 'Done', has: ['moved', 'closed', 'sent', 'held', 'failed'] },
];

/** What staff have done. Keys are thread ids; every value is the time it happened. */
export type TextState = Record<'moved' | 'byPhone' | 'closed', Record<string, string | undefined>> & {
  /** Review requests are turned off for the whole practice: nothing scheduled goes out. */
  reviewsOff?: boolean;
};
export const EMPTY_TEXT_STATE: TextState = { moved: {}, byPhone: {}, closed: {} };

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
  if (thread.handledBy || state.moved[id]) return 'moved';
  if (state.byPhone[id]) return 'call';
  return thread.picked === undefined ? 'waiting' : 'approve';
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
  `Books ${pickedSlot(thread)}`,
  `Cancels ${slotLabel(thread.visitAt)} with the reason "Patient asked by text"`,
  `Texts the confirmation to ${thread.phone}`,
];

// Kept while the app is open, so opening another page and coming back does not undo anything. A refresh starts over.
let kept = EMPTY_TEXT_STATE;

export function useTextAgent() {
  const [state, setState] = useState(kept);
  return {
    state,
    /** Records that something happened to a thread, now. */
    /** The practice-wide switch for review requests. */
    setReviews: (on: boolean) => { kept = { ...kept, reviewsOff: !on }; setState(kept); },
    mark: (what: 'moved' | 'byPhone' | 'closed', id: string) => {
      kept = { ...kept, [what]: { ...kept[what], [id]: dayjs().toISOString() } };
      setState(kept);
    },
  };
}

export type TextRun = ReturnType<typeof useTextAgent>;
