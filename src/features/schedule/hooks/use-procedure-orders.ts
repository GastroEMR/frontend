import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import type { AgentPill } from '../../referrals/components/referral-badges';
import { bookedSlotOf, OPENINGS, PROCEDURES, REPLY_DAYS, SAMPLE_ORDERS, type ProcedureOrder, type Slot } from '../data/procedure-orders-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const ORDERS: ProcedureOrder[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_ORDERS : [];

export const HAS_PROCEDURE_ORDERS = ORDERS.length > 0;

export type OrderStatus = 'clearance' | 'person' | 'failed' | 'ready' | 'offered' | 'noreply' | 'prep' | 'booked';

/** Days after a booking before a nurse is asked to go through unread prep instructions. A sample: the clinic decides. */
export const PREP_DAYS = 1;

export const ORDER_BADGE: Record<OrderStatus, Parameters<typeof AgentPill>[0]> = {
  clearance: { label: 'Needs clearance', tone: 'warning' },
  person: { label: 'Needs a person', tone: 'critical' },
  failed: { label: 'Could not finish', tone: 'critical' },
  ready: { label: 'Ready to offer', tone: 'info' },
  offered: { label: 'Waiting for patient', tone: 'neutral' },
  noreply: { label: 'No reply, call', tone: 'warning' },
  prep: { label: 'Prep not read', tone: 'warning' },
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
  /** Why a person has to take over. */
  stopped?: string;
}

interface OrdersState {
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

export const isCleared = (order: ProcedureOrder, progress: OrderProgress) => ({
  medical: !order.risks.length || Boolean(progress.medical),
  insurance: !order.insurance || Boolean(progress.insurance),
});

export function orderStatus(order: ProcedureOrder, progress: OrderProgress, times: Slot[]): OrderStatus {
  if (progress.booked) return !progress.prepRead && dayjs().diff(progress.bookedAt, 'day') >= PREP_DAYS ? 'prep' : 'booked';
  if (progress.stopped) return 'person';
  const { medical, insurance } = isCleared(order, progress);
  if (!medical || !insurance) return 'clearance';
  if (!times.length) return 'person';
  if (progress.failed) return 'failed';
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
  if (booked) return { offeredAt: ago(days ?? 0), offered: [booked.id], booked, bookedAt: ago(bookedDaysAgo ?? 0) };
  return days === undefined ? {} : { offeredAt: ago(days), offered: proposeTimes(order, SEED_GONE).map(({ id }) => id), failed };
};

/** Everything that happened to an order, oldest first. */
export function orderHistory(order: ProcedureOrder, log: [string, string][] = []): [when: string, text: string][] {
  const day = (iso: string) => dayjs(iso).format(DATE_FORMAT);
  const { offeredDaysAgo: offered, failed, bookedDaysAgo: booked } = order.start ?? {};
  return [
    [day(ago(order.orderedDaysAgo)), `${order.provider} ordered it`],
    [day(ago(order.orderedDaysAgo)), 'The agent checked the chart, the insurance and the open times'],
    ...(offered === undefined ? [] : [[day(ago(offered)), 'Taylor Quinn approved the times and the agent sent them']] as [string, string][]),
    ...(failed ? [[day(ago(offered ?? 0)), 'The text was not delivered. The agent opened a task for the front desk']] as [string, string][] : []),
    ...(booked === undefined && offered !== undefined && offered >= REPLY_DAYS ? [[day(ago(offered - REPLY_DAYS)), 'No reply. The agent asked the front desk to call']] as [string, string][] : []),
    ...(booked === undefined ? [] : [[day(ago(booked)), 'The patient picked a time. The agent booked it'], [day(ago(booked - PREP_DAYS)), 'The prep instructions are not read. The agent opened a task for the nurse']] as [string, string][]),
    ...log,
  ];
}

// Kept while the app is open, so a time picked on the patient page is on the staff list afterwards. A refresh starts over.
let kept: OrdersState = { progress: {}, log: {}, opened: {}, gone: SEED_GONE };

export function useProcedureOrders() {
  const [state, setState] = useState(kept);
  const set = (change: Partial<OrdersState>) => {
    kept = { ...kept, ...change };
    setState(kept);
  };
  const progressOf = (order: ProcedureOrder): OrderProgress => state.progress[order.id] ?? startOf(order);
  /** The times to show: what was offered and is still free, or what the agent would offer now. */
  const timesOf = (order: ProcedureOrder): Slot[] => {
    const { offered } = progressOf(order);
    return offered ? OPENINGS.filter(({ id }) => offered.includes(id) && !state.gone.includes(id)) : proposeTimes({ ...order, authorization: authOf(order, progressOf(order)) }, state.gone);
  };
  return {
    state,
    progressOf,
    timesOf,
    statusOf: (order: ProcedureOrder) => orderStatus(order, progressOf(order), timesOf(order)),
    /** Records what changed on an order and the line its history shows for it. */
    record: (order: ProcedureOrder, change: OrderProgress, text: string) => set({
      progress: { ...kept.progress, [order.id]: { ...(kept.progress[order.id] ?? startOf(order)), ...change } },
      log: { ...kept.log, [order.id]: [...(kept.log[order.id] ?? []), [formatDateTime(dayjs().toISOString()), text]] },
      gone: change.booked ? [...kept.gone, change.booked.id] : kept.gone,
    }),
    open: (id: string) => set({ opened: { ...kept.opened, [id]: true } }),
    take: (id: string) => set({ gone: [...kept.gone, id] }),
  };
}

export type OrdersRun = ReturnType<typeof useProcedureOrders>;
