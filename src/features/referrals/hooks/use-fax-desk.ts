import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import type { AgentFax, FaxType } from '../data/fax-agent-data';
import { DESK_STAFF, ME, SAMPLE_DESK, START_BUCKETS, START_FAX_TYPES, type DeskItem, type FaxTypeRule } from '../data/fax-desk-data';
import type { BadgeTone } from '../types';
import { HAS_FAX_AGENT } from './use-fax-agent';

/** The desk works on the agent's sample faxes, so it is there exactly when they are. */
export const HAS_FAX_DESK = HAS_FAX_AGENT;

export const DESK_VIEWS = [
  { id: 'mine', label: 'Assigned to me' },
  { id: 'dueToday', label: 'Due today' },
  { id: 'nobody', label: 'No owner' },
] as const;
export type DeskView = (typeof DESK_VIEWS)[number]['id'];
export const isDeskView = (view: string): view is DeskView => DESK_VIEWS.some(({ id }) => id === view);

export interface DeskState {
  items: Record<string, DeskItem>;
  /** Every bucket, the practice's own after the ones it started with. */
  buckets: string[];
  /** Fax types: what staff taught the agent about each type. */
  types: Record<FaxType, FaxTypeRule>;
}

export const START_DESK: DeskState = { items: SAMPLE_DESK, buckets: START_BUCKETS, types: START_FAX_TYPES };

/** Where a fax is: where staff moved it, or the bucket its type goes to. */
export const bucketOf = (fax: Pick<AgentFax, 'id' | 'type'>, state: DeskState) => state.items[fax.id]?.bucket ?? state.types[fax.type].bucket;

export const staffName = (id?: string) => DESK_STAFF.find((person) => person.id === id)?.name;

/** The next working days a fax can be set for, today first. Weekends are skipped: nobody is at the desk. */
export function workDays(today: string, count = 5): { value: string; label: string }[] {
  const days: { value: string; label: string }[] = [];
  for (let offset = 0; days.length < count; offset += 1) {
    const date = dayjs(today).add(offset, 'day');
    // Today is offered even on a weekend: a fax that came in today can be worked today.
    if (offset > 0 && [0, 6].includes(date.day())) continue;
    days.push({ value: date.format('YYYY-MM-DD'), label: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : date.format('ddd MM-DD') });
  }
  return days;
}

/** How a work-by day reads on the card: late, today, tomorrow, or its date. Nothing when no day is set. */
export function dueOf(workBy: string | undefined, today: string): { label: string; tone: BadgeTone } | undefined {
  if (!workBy) return undefined;
  const days = dayjs(workBy).diff(dayjs(today), 'day');
  if (days < 0) return { label: 'Overdue', tone: 'critical' };
  if (days === 0) return { label: 'Due today', tone: 'warning' };
  return { label: days === 1 ? 'Due tomorrow' : `Due ${dayjs(workBy).format('MM-DD')}`, tone: 'neutral' };
}

/** Why this day cannot be set, or nothing. A fax marked urgent is never put off: it is worked today. A referral is never marked urgent. */
export const workByLock = (workBy: string, today: string, urgent: boolean) =>
  urgent && workBy > today ? 'An urgent fax has to be worked today.' : '';

/** Whether a fax belongs to one of the desk's quick views. A fax worked to the end has left the desk. */
export function inDeskView(item: DeskItem | undefined, view: DeskView, today: string, finished: boolean): boolean {
  if (finished) return false;
  if (view === 'mine') return item?.to === ME;
  if (view === 'nobody') return !item?.to;
  // Late work is due today too: it does not drop off the list when its day passes.
  return Boolean(item?.workBy && item.workBy <= today);
}

/** Whether the queue shows this fax under the desk view and bucket picked. A fax the agent never saw has no place on the desk. */
export function deskShows(fax: Pick<AgentFax, 'id' | 'type'> | undefined, finished: boolean, state: DeskState, view: string, bucket: string, today: string): boolean {
  if (!isDeskView(view) && !bucket) return true;
  if (!fax || (bucket && bucketOf(fax, state) !== bucket)) return false;
  return !isDeskView(view) || inDeskView(state.items[fax.id], view, today, finished);
}

/** Why a bucket cannot be added, or nothing. */
export function bucketLock(name: string, buckets: string[]): string {
  const clean = name.trim();
  if (!clean) return 'Bucket Name is required.';
  if (clean.length > 30) return 'Bucket Name must be at most 30 characters.';
  return buckets.some((bucket) => bucket.toLowerCase() === clean.toLowerCase()) ? 'Bucket Name already exists.' : '';
}

/** How many open faxes each bucket holds. */
export const bucketCounts = (faxes: Pick<AgentFax, 'id' | 'type'>[], state: DeskState): Record<string, number> =>
  Object.fromEntries(state.buckets.map((bucket) => [bucket, faxes.filter((fax) => bucketOf(fax, state) === bucket).length]));

// Kept while the app is open, so opening a chart and coming back does not undo an assignment. A refresh starts over.
let kept = START_DESK;

export function useFaxDesk() {
  const [state, setState] = useState(kept);
  const set = (next: DeskState) => { kept = next; setState(next); };
  return {
    state,
    /** Changes one fax: its bucket, its owner or its day. An owner with no day gets today. */
    change: (faxId: string, change: DeskItem) => {
      const item = { ...state.items[faxId], ...change };
      if (item.to && !item.workBy) item.workBy = dayjs().format('YYYY-MM-DD');
      set({ ...state, items: { ...state.items, [faxId]: item } });
    },
    addBucket: (name: string) => set({ ...state, buckets: [...state.buckets, name.trim()] }),
    /** Fax types: changes the bucket or the team of one type. Faxes staff already moved stay where they are. */
    setType: (type: FaxType, change: Partial<FaxTypeRule>) => set({ ...state, types: { ...state.types, [type]: { ...state.types[type], ...change } } }),
  };
}

export type FaxDesk = ReturnType<typeof useFaxDesk>;
