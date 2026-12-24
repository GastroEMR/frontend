import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { VOICEMAILS } from '../../communication/hooks/use-voicemail';
import type { AgentPill } from '../../referrals/components/referral-badges';
import { SAMPLE_SCREENINGS, type Screening } from '../data/screening-data';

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

/** The same phone sending the form again stays one lead, and never talks an emergency answer down. */
export function mergeScreening(before: Screening | undefined, next: Screening): Screening {
  if (!before || before.received === next.received) return next;
  const keepUrgent = before.answers.emergency && !next.answers.emergency;
  return { ...next, answers: keepUrgent ? before.answers : next.answers, wants: keepUrgent ? before.wants : next.wants, sentTwice: true };
}

/** Many HMO plans pay only when the primary care doctor has entered a referral. */
export const needsReferralCheck = (plan = '') => /\bHMO\b/i.test(plan);

/** What staff did, and what the request page sent. Keys are phone digits; times are when it happened. */
interface ScreeningState {
  added: Record<string, Screening>;
  opened: Record<string, string | undefined>;
  called: Record<string, string | undefined>;
  confirmed: Record<string, string | undefined>;
  /** A clinician read the answers that need a prompt look. */
  reviewed: Record<string, string | undefined>;
  /** Staff checked whether the plan needs a referral. */
  referral: Record<string, string | undefined>;
  /** Staff called someone who left the page half way. */
  reached: Record<string, string | undefined>;
}

// Kept while the app is open, so a request sent from the patient page is in Leads afterwards. A refresh starts over.
let kept: ScreeningState = { added: {}, opened: {}, called: {}, confirmed: {}, reviewed: {}, referral: {}, reached: {} };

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
  if (result === 'prompt' && kept.reviewed[key]) return { label: 'Reviewed by clinician', tone: 'info' as const };
  if (result === 'incomplete' && kept.reached[key]) return { label: 'Called to finish', tone: 'neutral' as const };
  return SCREENING_BADGE[result];
}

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
    setState(next);
  };
  return {
    state,
    /** Records that staff did something about a lead, now. */
    mark: (what: Exclude<keyof ScreeningState, 'added'>, phone: string | null) =>
      set({ ...kept, [what]: { ...kept[what], [phoneKey(phone)]: dayjs().toISOString() } }),
    /** Saves what the request page has so far. */
    save: (screening: Screening) => set({ ...kept, added: { ...kept.added, [phoneKey(screening.phone)]: mergeScreening(screeningFor(screening.phone), screening) } }),
  };
}
