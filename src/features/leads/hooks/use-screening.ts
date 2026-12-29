import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { VOICEMAILS, type CallResult } from '../../communication/hooks/use-voicemail';
import type { AgentPill } from '../../referrals/components/referral-badges';
import type { AgentFax } from '../../referrals/data/fax-agent-data';
import { AGENT_FAXES } from '../../referrals/hooks/use-fax-agent';
import type { AloneItem } from '../../settings/data/ai-agents';
import { aloneRoom } from '../../settings/hooks/use-ai-agents';
import { SAMPLE_SCREENINGS, SELF_BOOK, type Screening } from '../data/screening-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const HAS_SCREENING = import.meta.env.VITE_USE_DUMMY_DATA === 'true';
const SCREENINGS: Screening[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_SCREENINGS : [];

export type ScreeningResult = 'emergency' | 'prompt' | 'routine' | 'incomplete';

export const SCREENING_BADGE: Record<ScreeningResult, Parameters<typeof AgentPill>[0]> = {
  emergency: { label: 'Urgent, call now', tone: 'critical' },
  prompt: { label: 'Urgent, clinician to review', tone: 'warning' },
  routine: { label: 'Routine', tone: 'success' },
  incomplete: { label: 'Not finished', tone: 'neutral' },
};

/** Emergency wins. A page left before "Send request" is never read as routine: `wants` is its last answer. */
export function resultOf({ answers: { emergency, signs }, wants }: Pick<Screening, 'answers' | 'wants'>): ScreeningResult {
  if (emergency) return 'emergency';
  if (!wants || signs === undefined) return 'incomplete';
  return signs.length ? 'prompt' : 'routine';
}

/**
 * Whether the request page offers open times to pick from. Only for an office visit, and only when every warning
 * question was answered with no: an emergency or a sign that needs a prompt look always goes to a person first.
 */
export const offersTimes = ({ visit, answers: { emergency, signs } }: Pick<Screening, 'visit' | 'answers'>) =>
  SELF_BOOK.includes(visit) && emergency === false && signs?.length === 0;

/** The same phone sending the form again stays one lead, and never talks an emergency answer down. */
export function mergeScreening(before: Screening | undefined, next: Screening): Screening {
  if (!before || before.received === next.received) return next;
  const keepUrgent = before.answers.emergency && !next.answers.emergency;
  return { ...next, answers: keepUrgent ? before.answers : next.answers, wants: keepUrgent ? before.wants : next.wants, sentTwice: true };
}

/** Many HMO plans pay only when the primary care doctor has entered a referral. */
export const needsReferralCheck = (plan = '') => /\bHMO\b/i.test(plan);

/** What staff did, and what the request page sent. Keys are phone digits; times are when it happened. */
export interface ScreeningState {
  added: Record<string, Screening>;
  opened: Record<string, string | undefined>;
  called: Record<string, string | undefined>;
  /** A clinician took the call-back of an emergency lead: the alerts stop. The call is made outside the system. */
  taken: Record<string, string | undefined>;
  /** A call-back nobody answered. The lead stays open. */
  tried: Record<string, string | undefined>;
  /** What the clinician decided on the call. An emergency lead closes only with it. */
  results: Record<string, CallResult | undefined>;
  confirmed: Record<string, string | undefined>;
  /** A clinician read the answers that need a prompt look. */
  reviewed: Record<string, string | undefined>;
  /** Staff checked whether the plan needs a referral. */
  referral: Record<string, string | undefined>;
  /** Staff called someone who left the page half way. */
  reached: Record<string, string | undefined>;
  /** Staff looked at a possible match between a request and a referral fax: it is the same patient, or it is not. */
  same: Record<string, string | undefined>;
  other: Record<string, string | undefined>;
  /** The agent confirmed the request with no approval, while it ran fully autonomous, and when a person looked at that. */
  alone: Record<string, string | undefined>;
  looked: Record<string, string | undefined>;
  /** Staff rejected the lead: there is nothing left to confirm. */
  rejected: Record<string, string | undefined>;
}

export const EMPTY_SCREENING_STATE: ScreeningState = { added: {}, opened: {}, called: {}, taken: {}, tried: {}, results: {}, confirmed: {}, reviewed: {}, referral: {}, reached: {}, same: {}, other: {}, alone: {}, looked: {}, rejected: {} };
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

/** Why the texted code is not accepted yet, or nothing. A typed number is not proof: no time is held without the code. */
export const codeLock = (code: string) => (/^\d{6}$/.test(code.trim()) ? '' : 'Enter the 6 digits from the text');

export const phoneKey = (phone: string | null | undefined) => (phone ?? '').replace(/\D/g, '').slice(-10);

/** The screening that came with a lead. A lead and its screening share a phone number. */
export function screeningFor(phone: string | null | undefined): Screening | undefined {
  const key = phoneKey(phone);
  return key ? (kept.added[key] ?? SCREENINGS.find((row) => phoneKey(row.phone) === key)) : undefined;
}

/** The badge a lead carries. Once someone has called an urgent one back, it stops asking for a call. */
export function screeningBadge(phone: string | null | undefined) {
  const screening = screeningFor(phone);
  if (!screening) return undefined;
  const result = resultOf(screening);
  const key = phoneKey(phone);
  if (result === 'emergency' && kept.called[key]) return { label: 'Urgent, called back', tone: 'warning' as const };
  if (result === 'emergency' && kept.taken[key]) return { label: 'Urgent, calling back', tone: 'warning' as const };
  if (result === 'prompt' && kept.reviewed[key]) return { label: 'Reviewed by clinician', tone: 'info' as const };
  if (result === 'incomplete' && kept.reached[key]) return { label: 'Called to finish', tone: 'neutral' as const };
  if (kept.alone[key] && kept.confirmed[key] && !kept.looked[key]) return { label: 'Confirmed by agent', tone: 'info' as const };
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

/** Every request, a second one from the same phone in place of the first. */
const requestsIn = (state: ScreeningState, samples: Screening[]) => [
  ...samples.map((row) => state.added[phoneKey(row.phone)] ?? row),
  ...Object.values(state.added).filter((row) => !samples.some(({ phone }) => phoneKey(phone) === phoneKey(row.phone))),
];

/** The requests staff could still confirm: sent to the end, on a lead that is still open. */
export const toConfirm = (state: ScreeningState = kept, samples: Screening[] = SCREENINGS) => requestsIn(state, samples)
  .filter((row) => row.wants && resultOf(row) !== 'emergency' && !state.confirmed[phoneKey(row.phone)] && !state.rejected[phoneKey(row.phone)]);

/**
 * The requests the agent may confirm with nobody approving: no answer raised a warning, the plan needs no referral
 * check, and no referral fax waits for a person to say whether it is the same patient. What it confirmed once it never
 * confirms again, so one staff took back stays open.
 */
export const requestsAlone = (state: ScreeningState, room: number, samples: Screening[] = SCREENINGS, faxes: AgentFax[] = AGENT_FAXES) => toConfirm(state, samples).filter((row) => {
  const key = phoneKey(row.phone);
  const fax = referralFaxFor(row, faxes);
  const undecided = fax && matchDecision(fax.match, { same: state.same[key], other: state.other[key] }) === 'open';
  return resultOf(row) === 'routine' && !needsReferralCheck(row.answers.plan) && !undecided && !state.alone[key];
}).slice(0, room);

/** Fully autonomous (Settings > AI Agents): confirms every request that passes the rule, and says how many. */
export function confirmAlone(): number {
  const now = dayjs().toISOString();
  const sure = requestsAlone(kept, aloneRoom('screening', kept.alone)).map(({ phone }) => phoneKey(phone));
  sure.forEach((key) => { kept = { ...kept, confirmed: { ...kept.confirmed, [key]: now }, alone: { ...kept.alone, [key]: now } }; });
  return sure.length;
}

/** A row per request the agent confirmed alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: ScreeningState = kept, samples: Screening[] = SCREENINGS): AloneItem[] => requestsIn(state, samples).flatMap(({ phone, picked }) => {
  const key = phoneKey(phone);
  const at = state.alone[key];
  return at ? [{ id: key, what: picked ? 'Confirmed an office visit at the time the patient picked' : 'Confirmed a request, for the front desk to book', step: 'Confirm the request or the picked time', at, looked: Boolean(state.looked[key]) || !state.confirmed[key] }] : [];
});

/** For the Leads list: staff rejected this lead, or opened it again. */
export const setRejected = (phone: string | null | undefined, rejected: boolean) => {
  kept = { ...kept, rejected: { ...kept.rejected, [phoneKey(phone)]: rejected ? dayjs().toISOString() : undefined } };
};

export function useScreening() {
  const [state, setState] = useState(kept);
  const set = (next: ScreeningState) => {
    kept = next;
    // The request may be a new one, or its last open question may just be answered.
    confirmAlone();
    setState(kept);
  };
  return {
    state,
    /** Records that staff did something about a lead, now. */
    mark: (what: Exclude<keyof ScreeningState, 'added' | 'results' | 'alone' | 'rejected'>, phone: string | null) =>
      set({ ...kept, [what]: { ...kept[what], [phoneKey(phone)]: dayjs().toISOString() } }),
    /** Staff take back what the agent confirmed alone: the request waits for them again. */
    undo: (phone: string | null) => set({ ...kept, confirmed: { ...kept.confirmed, [phoneKey(phone)]: undefined } }),
    /** Closes an emergency lead with what the clinician decided on the call. */
    finish: (phone: string | null, result: CallResult) => set({ ...kept, called: { ...kept.called, [phoneKey(phone)]: dayjs().toISOString() }, results: { ...kept.results, [phoneKey(phone)]: result } }),
    /** Saves what the request page has so far. */
    save: (screening: Screening) => set({ ...kept, added: { ...kept.added, [phoneKey(screening.phone)]: mergeScreening(screeningFor(screening.phone), screening) } }),
  };
}
