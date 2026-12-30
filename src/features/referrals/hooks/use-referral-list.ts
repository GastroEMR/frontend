import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { CALL_WITHIN_HOURS, REACH_OUTS, type ReachOut } from '../../leads/data/screening-data';
import { callDue } from '../../leads/hooks/use-screening';
import type { AgentFax } from '../data/fax-agent-data';
import { SAMPLE_REFERRALS, type ListedReferral } from '../data/referral-list-data';
import type { BadgeTone } from '../types';
import { AGENT_FAXES, HAS_FAX_AGENT, patientStatus, referringProviderOf, type AgentState } from './use-fax-agent';

/** The list is made from the fax agent's sample faxes, so it is there exactly when they are. */
export const HAS_REFERRAL_LIST = HAS_FAX_AGENT;
/** Compared inline so a build on the real API drops the samples. */
const REFERRALS: ListedReferral[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_REFERRALS : [];

export type ReferralStatus = 'New' | 'Scheduled' | 'Closed: No reply';

/** What the front desk recorded on this screen, by referral id. Added to what the samples already hold. */
export interface ReferralListState {
  reachOuts: Record<string, ReachOut[] | undefined>;
  appointment: Record<string, string | undefined>;
  closed: Record<string, string | undefined>;
}
export const EMPTY_REFERRAL_LIST: ReferralListState = { reachOuts: {}, appointment: {}, closed: {} };

/**
 * The internal referrals the fax agent created: one per patient on a referral fax, once that patient is filed to a
 * chart. Other fax types never land here. Undo the filing and the referral is gone with it.
 */
export const referralsFromFaxes = (faxes: AgentFax[], agent: AgentState): ListedReferral[] => faxes
  .filter(({ type }) => type === 'New patient referral')
  .flatMap((fax) => fax.patients.filter((patient) => patientStatus(fax, patient, agent) === 'done').map((patient): ListedReferral => ({
    id: `${fax.id} ${patient.id}`, patient: patient.name, dob: patient.extracted.dob ?? '', phone: patient.extracted.phone ?? '',
    referringProvider: referringProviderOf(patient, agent), office: fax.from, reason: patient.extracted.reason ?? '', received: fax.received, reachOuts: [],
  })));

/** Every referral on the list, newest first, with what the front desk recorded here. */
export function listedReferrals(state: ReferralListState, agent: AgentState, faxes: AgentFax[] = AGENT_FAXES, samples: ListedReferral[] = REFERRALS): ListedReferral[] {
  return [...referralsFromFaxes(faxes, agent), ...samples]
    .map((row) => ({
      ...row, reachOuts: [...row.reachOuts, ...(state.reachOuts[row.id] ?? [])],
      appointment: state.appointment[row.id] ?? row.appointment, closed: state.closed[row.id] ?? row.closed,
    }))
    .sort((a, b) => b.received.localeCompare(a.received));
}

/** Scheduled once an appointment date is on it. Closed stays on the list and counts as not scheduled. */
export const referralStatus = ({ appointment, closed }: Pick<ListedReferral, 'appointment' | 'closed'>): ReferralStatus =>
  appointment ? 'Scheduled' : closed ? 'Closed: No reply' : 'New';

export const STATUS_TONE: Record<ReferralStatus, BadgeTone> = { New: 'info', Scheduled: 'success', 'Closed: No reply': 'neutral' };

/**
 * The call-by mark: every referral is called within 24 hours of the fax, and none is more urgent than another.
 * Nothing once a reach-out is made, the visit is scheduled or the referral is closed. "Call overdue" only says the
 * 24 hours passed: it does not move the referral ahead of others.
 */
export function callMark(row: Pick<ListedReferral, 'received' | 'appointment' | 'closed' | 'reachOuts'>, now = dayjs()): { label: string; tone: BadgeTone } | undefined {
  const due = row.closed ? undefined : callDue(row, row.reachOuts.length, now);
  if (!due) return undefined;
  return due === 'late' ? { label: 'Call overdue', tone: 'warning' } : { label: `Call within ${CALL_WITHIN_HOURS} hours`, tone: 'info' };
}

/** "No reply" is offered only after the 3rd reach-out, on a referral that is still open. */
export const canClose = (row: Pick<ListedReferral, 'appointment' | 'closed' | 'reachOuts'>) =>
  referralStatus(row) === 'New' && row.reachOuts.length >= REACH_OUTS.length;

export const REPORT_PERIODS = [
  { value: 'week', label: 'This week', days: 7 },
  { value: 'month', label: 'This month', days: 30 },
] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number]['value'];

export interface ProviderConversion { referringProvider: string; received: number; scheduled: number; /** Whole percent of received that are scheduled. */ rate: number }

/**
 * Conversion by referring provider: of the referrals received in the last `days` days, how many have an appointment.
 * A referral counts in the period it was received in, whenever it was scheduled. Most referrals first.
 */
export function conversionByProvider(rows: Pick<ListedReferral, 'referringProvider' | 'received' | 'appointment'>[], days: number, now = dayjs()): ProviderConversion[] {
  const since = now.subtract(days, 'day');
  const by = new Map<string, { received: number; scheduled: number }>();
  for (const row of rows) {
    if (dayjs(row.received).isBefore(since)) continue;
    const count = by.get(row.referringProvider) ?? { received: 0, scheduled: 0 };
    by.set(row.referringProvider, { received: count.received + 1, scheduled: count.scheduled + (row.appointment ? 1 : 0) });
  }
  return [...by].map(([referringProvider, { received, scheduled }]) => ({ referringProvider, received, scheduled, rate: Math.round((scheduled / received) * 100) }))
    .sort((a, b) => b.received - a.received || a.referringProvider.localeCompare(b.referringProvider));
}

// Kept while the app is open, so a reach-out recorded here is still there after a visit to the fax. A refresh starts over.
let kept = EMPTY_REFERRAL_LIST;

export function useReferralList() {
  const [state, setState] = useState(kept);
  const put = <K extends keyof ReferralListState>(key: K, id: string, value: ReferralListState[K][string]) => {
    kept = { ...kept, [key]: { ...kept[key], [id]: value } };
    setState(kept);
  };
  return {
    state,
    /** Records one call to the patient, now: who called, and what came of it. At most three, on an open referral. */
    reachOut: (row: ListedReferral, by: string, result: string) => {
      if (referralStatus(row) !== 'New' || row.reachOuts.length >= REACH_OUTS.length) return;
      put('reachOuts', row.id, [...(kept.reachOuts[row.id] ?? []), { at: dayjs().toISOString(), by, result }]);
    },
    /** The front desk scheduled the visit: the referral is Scheduled and counts as converted. */
    schedule: (row: ListedReferral, appointment: string) => put('appointment', row.id, appointment),
    /** Closes with "No reply". Only after the 3rd reach-out. */
    close: (row: ListedReferral) => { if (canClose(row)) put('closed', row.id, dayjs().toISOString()); },
  };
}

export type ReferralList = ReturnType<typeof useReferralList>;
