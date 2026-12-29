import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { TIME_FORMAT } from '../../../lib/formatters';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AloneItem } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import { CARD_NEW, FORMS, HERE_FROM, INTAKE_FORMS, SAMPLE_CHECK_INS, TABLET_AT, type CheckIn, type CheckInVisit } from '../data/self-check-in-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const CHECK_INS: CheckInVisit[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_CHECK_INS : [];

export const HAS_SELF_CHECK_IN = CHECK_INS.length > 0;

export type SelfCheckInStatus = 'help' | 'unsent' | 'approve' | 'alone' | 'arrived' | 'here' | 'ready' | 'waiting' | 'done';

export const SELF_CHECK_IN_BADGE: Record<SelfCheckInStatus, Parameters<typeof AgentPill>[0]> = {
  help: { label: 'Needs front desk', tone: 'critical' },
  unsent: { label: 'Link not sent', tone: 'critical' },
  approve: { label: 'New card to approve', tone: 'warning' },
  alone: { label: 'Replaced by agent', tone: 'info' },
  arrived: { label: 'Arrived, nurse check needed', tone: 'success' },
  here: { label: 'Says they are here', tone: 'warning' },
  ready: { label: 'Done at home', tone: 'info' },
  waiting: { label: 'Link sent', tone: 'neutral' },
  done: { label: 'With the care team', tone: 'neutral' },
};

/**
 * What the patient did on the page, then what staff did about it. `alone`: when the agent replaced the insurance with
 * no approval, while it ran fully autonomous. `looked`: when a person looked at that.
 */
export type Progress = CheckIn & { helped?: boolean; cardDecision?: 'replaced' | 'kept'; alone?: string; looked?: string };

interface SelfCheckInState {
  progress: Record<string, Progress | undefined>;
  log: Record<string, [when: string, text: string][] | undefined>;
  /** Items opened before, so what the agent prepared loads once. The list itself is `LIST`. */
  opened: Record<string, boolean | undefined>;
  /** Someone the tablet could not match. Nobody knows who, so it hangs on no visit. */
  stranger?: string;
}

export const LIST = 'list';

/** How many wrong tries before the tablet sends the person to the desk. */
export const MAX_TRIES = 3;

export function statusOf(visit: CheckInVisit, progress: Progress = visit.checkIn): SelfCheckInStatus {
  if (visit.past) return 'done';
  if (progress.help && !progress.helped) return 'help';
  if (progress.card === 'new' && progress.finished && !progress.cardDecision) return 'approve';
  if (progress.alone && !progress.looked && progress.cardDecision === 'replaced') return 'alone';
  if (progress.arrived) return 'arrived';
  // A tap on the link proves nothing about where the patient is: a person has to see them.
  if (progress.here && progress.finished) return 'here';
  if (progress.finished) return 'ready';
  // Held back by the message check, until staff send it or the patient starts on the tablet.
  return progress.unsent && !progress.from ? 'unsent' : 'waiting';
}

/**
 * What check-in asks the patient to pay: the estimate staff approved for the visit. Nothing while no estimate is
 * approved, or once the patient shows a new card, because the estimate was made for the plan on file. Then the
 * payment waits for the desk, with no amount.
 */
export const amountDue = (visit: Pick<CheckInVisit, 'estimate'>, progress: Pick<Progress, 'card'>) => (progress.card === 'new' ? undefined : visit.estimate?.amount);

/**
 * Why the link does not offer "I am here" yet, or nothing. The visit is today (the link finds only today's visits), so
 * only the hour counts. A late patient can still tap it.
 */
export function hereLock(time: string, now = dayjs()) {
  const [hour, minute] = time.split(':').map(Number);
  const from = now.hour(hour).minute(minute).second(0).subtract(HERE_FROM, 'minute');
  return now.isBefore(from) ? `You can tap "I am here" from ${from.format(TIME_FORMAT)}, ${HERE_FROM} minutes before your visit.` : '';
}

export type ItemId = 'id' | 'card' | 'card2' | 'forms' | 'intake' | 'pay';
export interface CheckInItem { id: ItemId; name: string; state: string; done: boolean }

/**
 * The link's list: one row per thing to do, each with its own state, in any order. A patient can stop after one and
 * come back. Nothing to pay on the phone (no approved estimate, or a new card) counts as done: it waits for the desk.
 * A second plan on the chart adds its card, and a first visit adds the new patient forms.
 */
export function itemsOf(visit: Pick<CheckInVisit, 'estimate' | 'secondPlan' | 'newPatient'>, progress: Progress, newCard = progress.card === 'new'): CheckInItem[] {
  const signed = progress.signed?.length ?? 0;
  const filled = progress.intake?.length ?? 0;
  // The patient may say the insurance changed before the new card is photographed.
  const due = amountDue(visit, { card: newCard ? 'new' : undefined });
  const paid = progress.copay === 'paid' ? `${due} paid` : progress.copay === 'desk' ? 'Pays at the front desk' : '';
  return [
    { id: 'id', name: 'Photo ID', done: Boolean(progress.photoId), state: progress.photoId ? 'Photographed' : 'Not done yet' },
    { id: 'card', name: 'Insurance card', done: Boolean(progress.card), state: progress.card ? (progress.card === 'new' ? 'New card photographed' : 'Photographed') : 'Not done yet' },
    ...(visit.secondPlan ? [{ id: 'card2' as const, name: 'Second insurance card', done: Boolean(progress.card2), state: progress.card2 ? 'Photographed' : `${visit.secondPlan}. Not done yet` }] : []),
    { id: 'forms', name: 'Forms to sign', done: signed >= FORMS.length, state: `${signed} of ${FORMS.length} signed` },
    ...(visit.newPatient ? [{ id: 'intake' as const, name: 'New patient forms', done: filled >= INTAKE_FORMS.length, state: `${filled} of ${INTAKE_FORMS.length} filled in` }] : []),
    { id: 'pay', name: 'Payment', done: !due || Boolean(paid), state: due ? paid || `${due} due` : 'At the front desk' },
  ];
}

export interface Identity { last: string; dob: string; phone4: string }

/**
 * Exactly one of today's open visits has all three details, or nobody. Who or why never leaves this function: the page
 * gives every failure the same answer. The tablet looks at its own place only; the link works for any.
 */
export function findVisit({ last, dob, phone4 }: Identity, from: 'link' | 'tablet', visits: CheckInVisit[] = CHECK_INS): CheckInVisit | undefined {
  const found = visits.filter((visit) => !visit.past
    && (from === 'link' || visit.location === TABLET_AT)
    && visit.last.toLowerCase() === last.trim().toLowerCase()
    && visit.dob === dob
    && visit.phone.endsWith(phone4));
  return phone4.length === 4 && found.length === 1 ? found[0] : undefined;
}

// Kept while the app is open, so a check-in on the patient page is on the staff list afterwards. A refresh starts over.
let kept: SelfCheckInState = { progress: {}, log: {}, opened: {} };

const progressIn = ({ progress }: SelfCheckInState, visit: CheckInVisit): Progress => progress[visit.id] ?? visit.checkIn;
/** Adds a change to a visit, and the line its history shows for it. */
const recorded = (state: SelfCheckInState, visit: CheckInVisit, change: Progress, text: string): SelfCheckInState => ({
  ...state,
  progress: { ...state.progress, [visit.id]: { ...progressIn(state, visit), ...change } },
  log: { ...state.log, [visit.id]: [...(state.log[visit.id] ?? []), [dayjs().format(TIME_FORMAT), text]] },
});

/**
 * The new cards the agent may put on file with nobody approving: the plan says the new policy is active, as it does for
 * every sample card. What it replaced once it never replaces again.
 */
export const cardsAlone = (visits: CheckInVisit[], progressOf: (visit: CheckInVisit) => Progress, room: number) =>
  visits.filter((visit) => statusOf(visit, progressOf(visit)) === 'approve' && !progressOf(visit).alone).slice(0, room);

/** Fully autonomous (Settings > AI Agents): replaces the insurance from every new card that passes the rule, and says how many. */
export function replaceAlone(): number {
  const done = Object.fromEntries(CHECK_INS.map((visit) => [visit.id, progressIn(kept, visit).alone]));
  const sure = cardsAlone(CHECK_INS, (visit) => progressIn(kept, visit), aloneRoom('check-in', done));
  sure.forEach((visit) => {
    kept = recorded(kept, visit, { cardDecision: 'replaced', alone: dayjs().toISOString() }, `The agent replaced the insurance with ${CARD_NEW.plan} on its own. The plan confirmed the new policy is active`);
  });
  return sure.length;
}

/** A row per card the agent put on file alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (progressOf = (visit: CheckInVisit) => progressIn(kept, visit), visits: CheckInVisit[] = CHECK_INS): AloneItem[] => visits.flatMap((visit) => {
  const { alone } = progressOf(visit);
  return alone ? [{ id: visit.id, what: 'Replaced the insurance on file from a new card', step: 'Replace the insurance on file', at: alone, looked: statusOf(visit, progressOf(visit)) !== 'alone' }] : [];
});

export function useSelfCheckIn() {
  const [state, setState] = useState(kept);
  const set = (change: Partial<SelfCheckInState>) => {
    kept = { ...kept, ...change };
    setState(kept);
  };
  return {
    state,
    progressOf: (visit: CheckInVisit) => progressIn(state, visit),
    /** Records what changed on a visit and the line its history shows for it. */
    record: (visit: CheckInVisit, change: Progress, text: string) => {
      kept = recorded(kept, visit, change, text);
      // The patient may have just photographed a new card.
      replaceAlone();
      setState(kept);
    },
    open: (id: string) => set({ opened: { ...kept.opened, [id]: true } }),
    setStranger: (helped?: boolean) => set({ stranger: helped ? undefined : dayjs().format(TIME_FORMAT) }),
  };
}

export type SelfCheckInRun = ReturnType<typeof useSelfCheckIn>;
