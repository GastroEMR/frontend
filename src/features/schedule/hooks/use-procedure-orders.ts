import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDate, formatDateTime } from '../../../lib/formatters';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AloneItem } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import {
  bookedSlotOf, CLEARANCE_DAYS, OPENINGS, PACKET, packetFor, PREP_STEPS, PROCEDURES, REPLY_DAYS, SAMPLE_ORDERS, type PacketItem, type ProcedureOrder, type ProcedureType, type Slot,
} from '../data/procedure-orders-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const ORDERS: ProcedureOrder[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_ORDERS : [];

export const HAS_PROCEDURE_ORDERS = ORDERS.length > 0;

export type OrderStatus = 'clearance' | 'person' | 'failed' | 'ready' | 'alone' | 'offered' | 'noreply' | 'prep' | 'answer' | 'booked';

/** Days after a booking before a nurse is asked to go through unread prep instructions. A sample: the clinic decides. */
export const PREP_DAYS = 1;

export const ORDER_BADGE: Record<OrderStatus, Parameters<typeof AgentPill>[0]> = {
  clearance: { label: 'Needs clearance', tone: 'warning' },
  person: { label: 'Needs a person', tone: 'critical' },
  failed: { label: 'Could not finish', tone: 'critical' },
  ready: { label: 'Ready to offer', tone: 'info' },
  alone: { label: 'Sent by agent', tone: 'info' },
  offered: { label: 'Waiting for patient', tone: 'neutral' },
  noreply: { label: 'No reply, call', tone: 'warning' },
  prep: { label: 'Prep not confirmed', tone: 'warning' },
  answer: { label: 'Answer for a clinician', tone: 'critical' },
  booked: { label: 'Booked', tone: 'success' },
};

/** What staff and the patient have done with one order. */
export interface OrderProgress {
  /** When each check was cleared here. */
  medical?: string;
  insurance?: string;
  /** The last day of an authorization staff found on file or had extended. */
  authUntil?: string;
  offeredAt?: string;
  /** The ids of the times in the message: only these can be booked. */
  offered?: string[];
  /** The text with the times did not reach the patient. */
  failed?: boolean;
  booked?: Slot;
  bookedAt?: string;
  prepRead?: boolean;
  /** The packet: what the patient ticked or answered, by item id (`Read`, `Yes`, `No`). */
  packet?: Record<string, string>;
  /** When a clinician read the flagged answers. */
  packetRead?: string;
  /** The timed prep steps the patient ticked, by id. */
  prepDone?: string[];
  /** The follow-up visit the order asks for: the time the patient took with the procedure, or `call` when they will arrange it later. */
  followUp?: string;
  /** When the clearance from another doctor came in. */
  clearanceAt?: string;
  /** Why a person has to take over. */
  stopped?: string;
  /** When the agent sent the times with no approval, while it ran fully autonomous. */
  alone?: string;
  /** When a person looked at that. */
  looked?: string;
  /** When the patient paid the pre-procedure fee on their page. */
  feePaid?: string;
  /** A question about insurance benefits the agent could not answer: it opened a task for billing. */
  billingAsked?: string;
  /** When billing answered the patient. */
  billingDone?: string;
}

export interface OrdersState {
  progress: Record<string, OrderProgress | undefined>;
  log: Record<string, [at: string, text: string][] | undefined>;
  /** Items opened before, so what the agent prepared loads once. The list itself is `LIST`. */
  opened: Record<string, boolean | undefined>;
  /** Times someone else took. */
  gone: string[];
}

export const LIST = 'list';

/** Three free times at most: this provider, enough days to prepare, and inside the authorization. */
export function proposeTimes({ type, provider, authorization }: ProcedureOrder, gone: string[], openings: Slot[] = OPENINGS): Slot[] {
  const first = dayjs().add(PROCEDURES[type].prepDays, 'day').format('YYYY-MM-DD');
  return openings.filter((slot) => {
    const date = dayjs(slot.start).format('YYYY-MM-DD');
    return slot.provider === provider && date >= first && !gone.includes(slot.id) && (!authorization || date <= authorization.until);
  }).slice(0, 3);
}

/** The authorization as it stands: the plan's own, or the one staff recorded. */
export const authOf = (order: ProcedureOrder, progress: OrderProgress): ProcedureOrder['authorization'] => (
  progress.authUntil ? { number: order.authorization?.number ?? 'A-7731906', until: progress.authUntil } : order.authorization
);

/**
 * Where the pre-procedure fee stands. The patient is told it with the times, and pays it after picking one.
 * Nothing before the times go out.
 */
export const feeStateOf = (progress: Pick<OrderProgress, 'offeredAt' | 'booked' | 'feePaid'>): 'told' | 'paid' | 'unpaid' | undefined => (
  progress.feePaid ? 'paid' : progress.booked ? 'unpaid' : progress.offeredAt ? 'told' : undefined
);

/**
 * The questions about insurance benefits the agent answers on the patient page, from what the insurance check holds.
 * Anything else goes to billing. A patient who pays themselves has no plan to ask about. Sample questions.
 */
export function benefitAnswers({ payer, authorization, insurance }: Pick<ProcedureOrder, 'payer' | 'authorization' | 'insurance'>): [question: string, answer: string][] {
  if (payer.startsWith('Self pay')) return [];
  return [
    ['Is my insurance active?', `Yes. ${payer} was active when we checked it for this procedure.`],
    ['Are you in network for my plan?', `Yes. We are in network for ${payer}.`],
    ['Does my plan need an authorization?', authorization ? `Yes, and we have it. It is valid until ${formatDate(authorization.until)}.` : insurance ? 'Yes. We are getting it from your plan.' : 'No. Your plan does not ask for one for this procedure.'],
    ['Will I know what I owe before the procedure?', 'Yes. Once your time is booked we send you an estimate by email or text. It is separate from the pre-procedure fee.'],
  ];
}

export const isCleared = (order: ProcedureOrder, progress: OrderProgress) => ({
  medical: !order.risks.length || Boolean(progress.medical),
  insurance: !order.insurance || Boolean(progress.insurance),
});

/** How far the patient is with the packet, and the answers a clinician has to read. */
export function packetOf({ packet = {} }: Pick<OrderProgress, 'packet'>, items: PacketItem[] = PACKET) {
  const done = items.filter(({ id }) => packet[id]).length;
  return { done, total: items.length, complete: done === items.length, flagged: items.filter(({ id, flag }) => flag && packet[id] === flag) };
}

/** The prep steps with the moment each one is due, counted back from the visit. */
export const prepStepsOf = (type: ProcedureType, start: string) => PREP_STEPS[type].map((step) => ({ ...step, at: dayjs(start).subtract(step.hoursBefore, 'hour').toISOString() }));

/** Prep reminders go out this many hours before the visit, and only between these hours of the day. */
export const REMINDER_HOURS = [72, 24, 12];
export const SEND_FROM = 8;
export const SEND_UNTIL = 20;

/**
 * When each prep reminder goes out. Counted back from the visit, 12 hours before a 1:00 PM procedure is 1:00 AM, so a
 * reminder that falls in the night is sent at 8:00 PM the evening before it. Never later: late is useless for a prep.
 */
export function reminderTimes(start: string) {
  return REMINDER_HOURS.map((hours) => {
    const at = dayjs(start).subtract(hours, 'hour');
    const evening = (day: typeof at) => day.hour(SEND_UNTIL).minute(0).second(0).millisecond(0);
    if (at.hour() < SEND_FROM) return evening(at.subtract(1, 'day')).toISOString();
    return (at.isAfter(evening(at)) ? evening(at) : at).toISOString();
  });
}

const isWeekend = (date: ReturnType<typeof dayjs>) => [0, 6].includes(date.day());

/** The follow-up visit offered with the procedure: 10:00 AM on the first working day that many days later. */
export function followUpTime(start: string, days: number): string {
  let date = dayjs(start).add(days, 'day');
  while (isWeekend(date)) date = date.add(1, 'day');
  return date.hour(10).minute(0).second(0).millisecond(0).toISOString();
}

/**
 * An outside clearance for a booked order: due a few working days before the visit. Late means the due day has come
 * and it is still open. Then staff get a task. The agent never moves or cancels the visit.
 */
export function clearanceOf(order: Pick<ProcedureOrder, 'clearance'>, progress: Pick<OrderProgress, 'booked' | 'clearanceAt'>, now = dayjs()) {
  if (!order.clearance || !progress.booked) return undefined;
  let due = dayjs(progress.booked.start).startOf('day');
  for (let left = CLEARANCE_DAYS; left > 0;) { due = due.subtract(1, 'day'); if (!isWeekend(due)) left -= 1; }
  return { from: order.clearance.from, due: due.toISOString(), received: progress.clearanceAt, late: !progress.clearanceAt && !now.isBefore(due) };
}

export function orderStatus(order: ProcedureOrder, progress: OrderProgress, times: Slot[]): OrderStatus {
  // A flagged answer comes first: the agent never answers it, and the visit may depend on it.
  if (progress.booked && packetOf(progress, packetFor(order.type)).flagged.length && !progress.packetRead) return 'answer';
  if (progress.booked) return !progress.prepRead && dayjs().diff(progress.bookedAt, 'day') >= PREP_DAYS ? 'prep' : 'booked';
  if (progress.stopped) return 'person';
  const { medical, insurance } = isCleared(order, progress);
  if (!medical || !insurance) return 'clearance';
  if (!times.length) return 'person';
  if (progress.failed) return 'failed';
  if (progress.offeredAt && progress.alone && !progress.looked) return 'alone';
  if (progress.offeredAt) return dayjs().diff(progress.offeredAt, 'day') >= REPLY_DAYS ? 'noreply' : 'offered';
  return 'ready';
}

/** Times booked before the demo started. */
const SEED_GONE = ORDERS.flatMap((order) => bookedSlotOf(order)?.id ?? []);

const ago = (days: number) => dayjs().subtract(days, 'day').hour(9).minute(10).toISOString();

/** Where an order stood before the demo started. */
const startOf = (order: ProcedureOrder): OrderProgress => {
  const { offeredDaysAgo: days, failed, bookedDaysAgo } = order.start ?? {};
  const booked = bookedSlotOf(order);
  if (booked) return { offeredAt: ago(days ?? 0), offered: [booked.id], booked, bookedAt: ago(bookedDaysAgo ?? 0), feePaid: ago(bookedDaysAgo ?? 0) };
  return days === undefined ? {} : { offeredAt: ago(days), offered: proposeTimes(order, SEED_GONE).map(({ id }) => id), failed };
};

/** Everything that happened to an order, oldest first. */
export function orderHistory(order: ProcedureOrder, log: [string, string][] = []): [when: string, text: string][] {
  const day = (iso: string) => dayjs(iso).format(DATE_FORMAT);
  const { offeredDaysAgo: offered, failed, bookedDaysAgo: booked } = order.start ?? {};
  return [
    [day(ago(order.orderedDaysAgo)), `${order.provider} ordered it`],
    [day(ago(order.orderedDaysAgo)), 'The agent checked the chart, the insurance and the open times'],
    ...(offered === undefined ? [] : [[day(ago(offered)), 'Taylor Quinn approved the times. The agent sent them and told the patient the pre-procedure fee']] as [string, string][]),
    ...(failed ? [[day(ago(offered ?? 0)), 'The text was not delivered. The agent opened a task for the front desk']] as [string, string][] : []),
    ...(booked === undefined && offered !== undefined && offered >= REPLY_DAYS ? [[day(ago(offered - REPLY_DAYS)), 'No reply. The agent asked the front desk to call']] as [string, string][] : []),
    ...(booked === undefined ? [] : [[day(ago(booked)), 'The patient picked a time. The agent booked it'], [day(ago(booked)), 'The patient paid the pre-procedure fee'], [day(ago(booked - PREP_DAYS)), 'The patient has not confirmed the prep instructions. The agent opened a task for the nurse']] as [string, string][]),
    ...log,
  ];
}

// Kept while the app is open, so a time picked on the patient page is on the staff list afterwards. A refresh starts over.
let kept: OrdersState = { progress: {}, log: {}, opened: {}, gone: SEED_GONE };

const progressIn = ({ progress }: OrdersState, order: ProcedureOrder): OrderProgress => progress[order.id] ?? startOf(order);
/** The times to show: what was offered and is still free, or what the agent would offer now. */
const timesIn = (state: OrdersState, order: ProcedureOrder): Slot[] => {
  const { offered } = progressIn(state, order);
  return offered ? OPENINGS.filter(({ id }) => offered.includes(id) && !state.gone.includes(id)) : proposeTimes({ ...order, authorization: authOf(order, progressIn(state, order)) }, state.gone);
};
const statusIn = (state: OrdersState, order: ProcedureOrder) => orderStatus(order, progressIn(state, order), timesIn(state, order));
/** Adds a change to an order, and the line its history shows for it. */
const recorded = (state: OrdersState, order: ProcedureOrder, change: OrderProgress, text: string): OrdersState => ({
  ...state,
  progress: { ...state.progress, [order.id]: { ...progressIn(state, order), ...change } },
  log: { ...state.log, [order.id]: [...(state.log[order.id] ?? []), [formatDateTime(dayjs().toISOString()), text]] },
  gone: change.booked ? [...state.gone, change.booked.id] : state.gone,
});

/**
 * The orders whose times the agent may send with nobody approving: the clinician check and the insurance check are
 * clear and there are times to offer, which is what `ready` means. What it sent once it never sends again.
 */
export const ordersAlone = (state: OrdersState, room: number, orders: ProcedureOrder[] = ORDERS) =>
  orders.filter((order) => statusIn(state, order) === 'ready' && !progressIn(state, order).alone).slice(0, room);

/** Fully autonomous (Settings > AI Agents): sends the times of every order that passes the rule, and says how many. */
export function offerAlone(): number {
  const now = dayjs().toISOString();
  const sure = ordersAlone(kept, aloneRoom('procedures', Object.fromEntries(ORDERS.map((order) => [order.id, progressIn(kept, order).alone]))));
  sure.forEach((order) => {
    kept = recorded(kept, order, { offered: timesIn(kept, order).map(({ id }) => id), offeredAt: now, alone: now, failed: false }, 'The agent sent the times on its own and told the patient the pre-procedure fee. The clinician check and the insurance check were clear');
  });
  return sure.length;
}

/** A row per order whose times the agent sent alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: OrdersState = kept, orders: ProcedureOrder[] = ORDERS): AloneItem[] => orders.flatMap((order) => {
  const { alone } = progressIn(state, order);
  return alone ? [{ id: order.id, what: `Sent the offered times for an order: ${order.type}`, step: 'Send the offered times', at: alone, looked: statusIn(state, order) !== 'alone' }] : [];
});

export function useProcedureOrders() {
  const [state, setState] = useState(kept);
  const set = (change: Partial<OrdersState>) => {
    kept = { ...kept, ...change };
    setState(kept);
  };
  return {
    state,
    progressOf: (order: ProcedureOrder) => progressIn(state, order),
    timesOf: (order: ProcedureOrder) => timesIn(state, order),
    statusOf: (order: ProcedureOrder) => statusIn(state, order),
    /** Records what changed on an order and the line its history shows for it. */
    record: (order: ProcedureOrder, change: OrderProgress, text: string) => {
      kept = recorded(kept, order, change, text);
      // A person may have just cleared the last check.
      offerAlone();
      setState(kept);
    },
    open: (id: string) => set({ opened: { ...kept.opened, [id]: true } }),
    take: (id: string) => set({ gone: [...kept.gone, id] }),
  };
}

export type OrdersRun = ReturnType<typeof useProcedureOrders>;
