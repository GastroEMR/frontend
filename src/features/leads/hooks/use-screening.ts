import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { VOICEMAILS } from '../../communication/hooks/use-voicemail';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AgentFax } from '../../referrals/data/fax-agent-data';
import { AGENT_FAXES } from '../../referrals/hooks/use-fax-agent';
import { CALL_WITHIN_HOURS, REACH_OUTS, SAMPLE_SCREENINGS, shownTime, type ReachOut, type Screening } from '../data/screening-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const HAS_SCREENING = import.meta.env.VITE_USE_DUMMY_DATA === 'true';
const SCREENINGS: Screening[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_SCREENINGS : [];

/** No result is urgent: the practice calls every lead within 24 hours and treats none ahead of another. */
export type ScreeningResult = 'routine' | 'incomplete';

export const SCREENING_BADGE: Record<ScreeningResult, Parameters<typeof AgentPill>[0]> = {
  routine: { label: 'Request complete', tone: 'success' },
  incomplete: { label: 'Not finished', tone: 'neutral' },
};

/** A page left before "Send request" is never read as complete: `wants` is its last answer. */
export function resultOf({ answers: { reasons }, wants }: Pick<Screening, 'answers' | 'wants'>): ScreeningResult {
  return !wants || reasons === undefined ? 'incomplete' : 'routine';
}

/** The same phone sending the form again stays one lead, with the reach-outs already made. */
export function mergeScreening(before: Screening | undefined, next: Screening): Screening {
  if (!before || before.received === next.received) return next;
  return { ...next, reachOuts: before.reachOuts, sentTwice: true };
}

/** Many HMO plans pay only when the primary care doctor has entered a referral. */
export const needsReferralCheck = (plan = '') => /\bHMO\b/i.test(plan);

/** What staff did, and what the request page sent. Keys are phone digits; times are when it happened. */
export interface ScreeningState {
  added: Record<string, Screening>;
  opened: Record<string, string | undefined>;
  /** The reach-outs staff recorded on this screen, oldest first. Added to the sample ones. */
  reachOuts: Record<string, ReachOut[] | undefined>;
  /** Staff checked whether the plan needs a referral. */
  referral: Record<string, string | undefined>;
  /** Staff looked at a possible match between a request and a referral fax: it is the same patient, or it is not. */
  same: Record<string, string | undefined>;
  other: Record<string, string | undefined>;
}

export const EMPTY_SCREENING_STATE: ScreeningState = { added: {}, opened: {}, reachOuts: {}, referral: {}, same: {}, other: {} };
// Kept while the app is open, so a request sent from the patient page is in Leads afterwards. A refresh starts over.
let kept = EMPTY_SCREENING_STATE;

/**
 * What staff decided about the match between a request and a referral fax. `sure` matches need no decision. A
 * `possible` one stays open until a person says it is the same patient or another one: the agent never joins two
 * records itself.
 */
export function matchDecision(match: 'sure' | 'possible', decided: { same?: string; other?: string }): 'same' | 'other' | 'open' {
  if (decided.other) return 'other';
  return match === 'sure' || decided.same ? 'same' : 'open';
}
/** The same, for a request by its phone, as the fax screen needs it. */
export const matchOf = (match: 'sure' | 'possible', phone: string) => matchDecision(match, { same: kept.same[phoneKey(phone)], other: kept.other[phoneKey(phone)] });

export const phoneKey = (phone: string | null | undefined) => (phone ?? '').replace(/\D/g, '').slice(-10);

/** The screening that came with a lead. A lead and its screening share a phone number. */
export function screeningFor(phone: string | null | undefined): Screening | undefined {
  const key = phoneKey(phone);
  return key ? (kept.added[key] ?? SCREENINGS.find((row) => phoneKey(row.phone) === key)) : undefined;
}

/** Every reach-out made to a lead, oldest first: the sample ones, then what staff recorded here. */
export const reachOutsFor = (phone: string | null | undefined, state: ScreeningState = kept): ReachOut[] =>
  [...(screeningFor(phone)?.reachOuts ?? []), ...(state.reachOuts[phoneKey(phone)] ?? [])];

/** When the first call is due: 24 hours after the request, the same for every lead. */
export const callBy = (received: string) => dayjs(received).add(CALL_WITHIN_HOURS, 'hour').toISOString();

/**
 * Where the 24-hour call stands. Nothing once a reach-out is made or the visit is booked. `late` only says the
 * limit passed: it does not move the lead ahead of others.
 */
export function callDue({ received, appointment }: Pick<Screening, 'received' | 'appointment'>, reachOuts: number, now = dayjs()): 'due' | 'late' | undefined {
  if (reachOuts || appointment) return undefined;
  return now.isAfter(callBy(received)) ? 'late' : 'due';
}

/** The appointment the front desk booked for a lead, for the lead list. */
export function appointmentFor(phone: string | null | undefined): string | undefined {
  const appointment = screeningFor(phone)?.appointment;
  return appointment ? shownTime(appointment) : undefined;
}

/** The badge a lead carries on the list. */
export function screeningBadge(phone: string | null | undefined) {
  const screening = screeningFor(phone);
  if (!screening) return undefined;
  const result = resultOf(screening);
  const due = callDue(screening, reachOutsFor(phone).length);
  if (due === 'late') return { label: 'Call overdue', tone: 'warning' as const };
  if (due === 'due' && result === 'routine') return { label: `Call within ${CALL_WITHIN_HOURS} hours`, tone: 'info' as const };
  return SCREENING_BADGE[result];
}

const sameWord = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();
type Person = Pick<Screening, 'first' | 'last' | 'dob' | 'phone'>;

/**
 * Whether a request and a patient read from a fax (the OCR's own keys) are one person. `sure`: the last name and
 * birth date are the same, and the first name or the phone too. `possible`: the last name and phone are the same, with
 * no birth date to compare or two that differ. Either way a person decides: the agent never joins two records itself.
 */
export function samePerson({ first, last, dob, phone }: Person, onFax: Record<string, string>): 'sure' | 'possible' | undefined {
  if (!sameWord(last, onFax.lastName)) return undefined;
  const samePhone = Boolean(onFax.phone) && phoneKey(phone) === phoneKey(onFax.phone);
  if (dob && dob === onFax.dob && (sameWord(first, onFax.firstName) || samePhone)) return 'sure';
  return samePhone ? 'possible' : undefined;
}

/** The referral fax that names the person on a request: the office faxes the chart note and hands the same patient the card. */
export function referralFaxFor(person: Person, faxes: AgentFax[] = AGENT_FAXES) {
  for (const fax of faxes.filter(({ type }) => type === 'New patient referral')) {
    for (const onFax of [...fax.patients.map(({ extracted }) => extracted), ...(fax.extracted ? [fax.extracted] : [])]) {
      const match = samePerson(person, onFax);
      if (match) return { fax, match };
    }
  }
  return undefined;
}

/** The request the patient on a referral fax sent themselves, from the card or the link. */
export function requestFor(onFax: Record<string, string>, screenings: Screening[] = [...Object.values(kept.added), ...SCREENINGS]) {
  for (const screening of screenings) {
    const match = samePerson(screening, onFax);
    if (match) return { screening, match };
  }
  return undefined;
}

/** How many requests came from one office's card or link: none for weeks means the cards are not handed out. */
export const requestsFrom = (office: string, screenings: Screening[] = [...Object.values(kept.added), ...SCREENINGS]) => screenings.filter((row) => row.office === office).length;

/** Where a lead came from. The API has no source yet, so anything the agents did not make is the website's. */
export function leadSource(phone: string | null | undefined): string {
  const key = phoneKey(phone);
  if (VOICEMAILS.some((row) => row.action === 'lead' && phoneKey(row.phone) === key)) return 'Voicemail';
  return screeningFor(phone)?.source ?? 'Website';
}

export function useScreening() {
  const [state, setState] = useState(kept);
  const set = (next: ScreeningState) => {
    kept = next;
    setState(kept);
  };
  return {
    state,
    /** Records that staff did something about a lead, now. */
    mark: (what: Exclude<keyof ScreeningState, 'added' | 'reachOuts'>, phone: string | null) =>
      set({ ...kept, [what]: { ...kept[what], [phoneKey(phone)]: dayjs().toISOString() } }),
    /** Records one reach-out to the lead, now: who, and what came of it. At most three have a column. */
    reachOut: (phone: string | null, by: string, result: string) => {
      const key = phoneKey(phone);
      const made = kept.reachOuts[key] ?? [];
      if (reachOutsFor(phone).length >= REACH_OUTS.length) return;
      set({ ...kept, reachOuts: { ...kept.reachOuts, [key]: [...made, { at: dayjs().toISOString(), by, result }] } });
    },
    /** Saves what the request page has so far. */
    save: (screening: Screening) => set({ ...kept, added: { ...kept.added, [phoneKey(screening.phone)]: mergeScreening(screeningFor(screening.phone), screening) } }),
  };
}
