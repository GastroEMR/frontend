import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { formatDateTime } from '../../../lib/formatters';
import type { AloneItem } from '../../settings/data/ai-agents';
import { cashPriceOf } from '../../settings/hooks/use-estimate-rules';
import { CHECKED_ON, SAMPLE_COVERAGE, type Benefits, type CoverageVisit } from '../data/coverage-run-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const COVERAGE_VISITS: CoverageVisit[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_COVERAGE : [];

export const HAS_COVERAGE_RUN = COVERAGE_VISITS.length > 0;

export type CoverageStatus = 'review' | 'changed' | 'person' | 'waiting' | 'sent' | 'alone' | 'withdrawn' | 'dismissed';

export const FIGURES = [
  { key: 'deductible', label: 'Deductible left ($)' },
  { key: 'coinsurance', label: 'Coinsurance (%)' },
  { key: 'copay', label: 'Copay ($)' },
] as const;
export type FigureKey = (typeof FIGURES)[number]['key'];

/** What staff have done with the agent's drafts. Keys are visit ids; tasks are `visit.title`. */
export interface CoverageState {
  decision: Record<string, 'sent' | 'withdrawn' | 'dismissed' | undefined>;
  decidedAt: Record<string, string>;
  figures: Record<string, Partial<Record<FigureKey, string>>>;
  message: Record<string, string>;
  tasks: Record<string, boolean>;
  /** Estimates the agent sent with no approval, while it ran fully autonomous. */
  alone: Record<string, boolean>;
  /** When a person looked at what the agent sent alone. Until then the visit stays on the "Sent by agent" list. */
  looked: Record<string, string>;
  /** Sent estimates staff reported as wrong afterwards: the amount it should have been, and why. For the biller's list. */
  wrong: Record<string, { amount: string; reason: string; at: string }>;
  /** Visits opened before, so what the agent prepared loads once. The list itself is `LIST`. */
  opened: Record<string, boolean>;
  /** When staff last had the agent check every visit again; empty = only the morning run. */
  checkedAt: string;
}

export const LIST = 'list';

export const EMPTY_COVERAGE_STATE: CoverageState = { decision: {}, decidedAt: {}, figures: {}, message: {}, tasks: {}, alone: {}, looked: {}, wrong: {}, opened: {}, checkedAt: '' };

/** The payer's figures, or the ones staff typed in. Nothing until all of them are known: a blank is never read as 0. */
/** The plan gave different figures when it was asked again. */
export const recheckOf = (visit: CoverageVisit, { checkedAt }: Pick<CoverageState, 'checkedAt'>) => (checkedAt ? visit.recheck : undefined);

/** The facts as the plan last gave them. */
export function factsOf(visit: CoverageVisit, state: CoverageState): CoverageVisit['facts'] {
  const again = recheckOf(visit, state);
  return again ? visit.facts.map((fact) => { const now = again.facts.find(([label]) => label === fact[0]); return now ? [...now, true] as never : fact; }) : visit.facts;
}

/** The lines the clinic's own rule decides, because payers often leave them out of their answer. */
export const isClinicRule = (label: string) => label === 'Primary care referral' || label === 'Authorization';

/**
 * Where a line comes from when it is not read straight from the payer's answer. Payers answer coverage, deductible and
 * copay reliably. In network or out of network the agent works out itself from the payer's answer for the plan, also
 * for small plans: the clinic's contract list is only the fallback, and billing can correct it. The referral and the
 * authorization are often left out, so the clinic's own rule decides those. Nothing for a line the payer did answer.
 */
export function sourceOf(label: string, value: string): string | undefined {
  if (label === 'Network') return "Worked out by the agent from the payer's answer for this plan. The clinic's contract list is only the fallback, and billing can correct it";
  if (!isClinicRule(label)) return undefined;
  if (value === 'Payer did not say') return 'No clinic rule for this plan and procedure either. Billing checks';
  const rule = label === 'Authorization' ? 'Clinic rule for this plan and procedure' : 'Clinic rule for this plan';
  if (value === 'Required, on file') return `${rule}. Found in the chart`;
  if (value === 'Required, not on file') return `${rule}. None found in the chart`;
  return rule;
}

export function benefitsOf(visit: CoverageVisit, state: CoverageState): Benefits | undefined {
  const again = recheckOf(visit, state);
  if (again) return again.benefits;
  if (!visit.askFigures) return visit.benefits;
  const typed = FIGURES.map(({ key }) => (state.figures[visit.id]?.[key] ?? '').trim());
  if (typed.some((value) => !/^\d+(\.\d{1,2})?$/.test(value))) return undefined;
  const [deductible, coinsurance, copay] = typed.map(Number);
  return coinsurance > 100 ? undefined : { deductible, coinsurance, copay, yearlyMax: visit.askFigures.yearlyMax };
}

/** Deductible, then coinsurance on the rest, then the copay, up to the yearly maximum — the backend estimator's order. */
export function shareOf(price: number, benefits: Benefits) {
  const deductible = Math.min(benefits.deductible, price);
  const coinsurance = Math.round((price - deductible) * benefits.coinsurance) / 100;
  const copay = Math.min(benefits.copay, price - deductible - coinsurance);
  const full = deductible + coinsurance + copay;
  return { deductible, coinsurance, copay, owes: benefits.yearlyMax === null ? full : Math.min(full, benefits.yearlyMax) };
}

/**
 * The share of each line. Services billed together use up the deductible, copay and yearly maximum in order; alternatives
 * each start fresh. A preventive screening colonoscopy is charged no deductible: coinsurance and copay stay as the plan says.
 */
export function sharesOf({ lines = [], together, screening }: Pick<CoverageVisit, 'lines' | 'together' | 'screening'>, benefits: Benefits) {
  let left = screening ? { ...benefits, deductible: 0 } : benefits;
  return lines.map(({ price }) => {
    const share = shareOf(price, left);
    if (together) {
      left = {
        ...left,
        deductible: left.deductible - share.deductible,
        copay: left.copay - share.copay,
        yearlyMax: left.yearlyMax === null ? null : left.yearlyMax - share.owes,
      };
    }
    return share;
  });
}

export const money = (value: number) =>
  value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(value) ? 0 : 2 });

/** The visit's cash item at the price Settings > Estimate Rules has for it now. */
export const cashOf = ({ cash }: Pick<CoverageVisit, 'cash'>) => cash && { ...cash, price: cashPriceOf(cash.name, cash.price) };

/** The amount as read out: one figure, or the lowest to the highest. Empty when there is nothing safe to show. */
export function amountOf(visit: CoverageVisit, state: CoverageState): string {
  const benefits = benefitsOf(visit, state);
  if (!benefits || !visit.lines) return '';
  const owes = sharesOf(visit, benefits).map((share) => share.owes);
  const owed = (visit.together ? [owes.reduce((sum, value) => sum + value, 0)] : owes).map((value) => value + (cashOf(visit)?.price ?? 0));
  const [low, high] = [Math.min(...owed), Math.max(...owed)];
  return low === high ? money(low) : `${money(low)} to ${money(high)}`;
}

/** Why this can't be sent yet; empty once it can. */
export function coverageLock(visit: CoverageVisit, state: CoverageState): string {
  if (visit.blocked) return visit.blocked;
  return amountOf(visit, state) ? '' : 'Enter all three figures to continue.';
}

/** When the payers were last asked. */
export const lastCheck = ({ checkedAt }: Pick<CoverageState, 'checkedAt'>) => (checkedAt ? formatDateTime(checkedAt) : `${CHECKED_ON} 06:00 AM`);

/** Where the visit stands, before asking whether anyone has looked at what the agent sent alone. */
function decided(visit: CoverageVisit, state: CoverageState): Exclude<CoverageStatus, 'alone'> {
  // A sent estimate is never withdrawn or changed on its own: a person approves the new amount.
  if (recheckOf(visit, state)) return state.decision[visit.id] ?? 'changed';
  if (visit.approvedBy) return 'sent';
  if (visit.stop) return visit.cover === 'waiting' ? 'waiting' : 'person';
  return state.decision[visit.id] ?? (coverageLock(visit, state) ? 'person' : 'review');
}

/** Sent with nobody approving, it is `alone` until a person has looked at it. */
export function coverageStatus(visit: CoverageVisit, state: CoverageState): CoverageStatus {
  const status = decided(visit, state);
  return status === 'sent' && state.alone[visit.id] && !state.looked[visit.id] ? 'alone' : status;
}

/** Estimates the agent sent alone that nobody has looked at yet: for the dashboard and Settings > AI Agents. */
export const unseenEstimates = (state: CoverageState = kept, visits: CoverageVisit[] = COVERAGE_VISITS) => visits.filter((visit) => coverageStatus(visit, state) === 'alone').length;

/** Why a report of a wrong estimate can't be saved; empty once it can. */
export const wrongLock = (amount: string) => (/^\d+(\.\d{1,2})?$/.test(amount.trim()) ? '' : 'Enter the amount it should have been, in dollars, such as 80 or 79.50.');

/** Every sent estimate staff reported as wrong: what went out, what it should have been, and why. Newest first. */
export const wrongEstimates = (state: CoverageState = kept, visits: CoverageVisit[] = COVERAGE_VISITS) => visits
  .filter(({ id }) => state.wrong[id])
  .map((visit) => ({ id: visit.id, name: visit.name, sent: amountOf(visit, state), right: money(Number(state.wrong[visit.id].amount)), reason: state.wrong[visit.id].reason, at: state.wrong[visit.id].at }))
  .sort((a, b) => b.at.localeCompare(a.at));

/** The one line the front desk reads. An amount only once it is sent: approved by a person, or by the agent's rule when it runs alone. */
export function deskLineOf(visit: CoverageVisit, state: CoverageState): string {
  const status = decided(visit, state);
  if (status === 'sent') return `Expect ${amountOf(visit, state)} from the patient. ${visit.desk}`;
  if (status === 'changed') return `Expect ${amountOf(visit, { ...state, checkedAt: '' })} from the patient, as sent. The plan gave new figures since, and the new amount is not approved yet.`;
  if (visit.stop) return `No amount yet. ${visit.desk}`;
  if (status === 'dismissed') return 'No amount. The estimate was dismissed.';
  if (status === 'withdrawn') return 'No amount. The estimate was withdrawn after it was sent.';
  // Says why there is none: a missing figure or price is not the same as waiting for an approval.
  return coverageLock(visit, state) ? `No amount yet: ${visit.check.toLowerCase()}.` : 'No amount yet. The estimate is not approved.';
}

// Kept while the app is open, so visiting a chart and coming back does not undo an approval. A refresh starts over.
let kept = EMPTY_COVERAGE_STATE;

/** Estimates the agent sent with nobody approving. A person's later decision takes one off this count. */
export const aloneToday = (state: CoverageState = kept) => Object.values(state.alone).filter(Boolean).length;

/** A warning a person has to read first: a second plan, a yearly maximum to confirm, another payer. Good news is not one. */
export const openWarning = ({ notes = [] }: Pick<CoverageVisit, 'notes'>) => notes.some(({ good }) => !good);

/** The waiting estimates the agent may send alone now: every amount known and no warning open, up to what is left of the day's limit. */
export const aloneEstimates = (visits: CoverageVisit[], state: CoverageState, limit: number) =>
  visits.filter((visit) => coverageStatus(visit, state) === 'review' && !openWarning(visit)).slice(0, Math.max(0, limit - aloneToday(state)));

/** A row per estimate the agent sent alone, with the step whose rule let it: the review list in Settings > AI Agents. No patient names. */
export const aloneRows = (state: CoverageState = kept, visits: CoverageVisit[] = COVERAGE_VISITS): AloneItem[] => visits
  .filter(({ id }) => state.alone[id])
  .map((visit) => ({ id: visit.id, what: `Sent the estimate for a visit: ${visit.type.toLowerCase()}`, step: 'Send the estimate to the patient', at: state.decidedAt[visit.id], looked: coverageStatus(visit, state) !== 'alone' }));

/**
 * Fully autonomous (Settings > AI Agents): sends every estimate that passes the rule with no approval, and says how
 * many. The rule is the one that unlocks Send for staff: the plan answered and every amount is known.
 */
export function sendAlone(limit = Infinity): number {
  const now = dayjs().toISOString();
  const ready = aloneEstimates(COVERAGE_VISITS, kept, limit);
  for (const { id } of ready) {
    kept = { ...kept, decision: { ...kept.decision, [id]: 'sent' }, decidedAt: { ...kept.decidedAt, [id]: now }, alone: { ...kept.alone, [id]: true } };
  }
  return ready.length;
}

export function useCoverageRun() {
  const [state, setState] = useState(kept);
  const put = <K extends Exclude<keyof CoverageState, 'checkedAt' | 'alone'>>(key: K, id: string, value: CoverageState[K][string]) => {
    kept = { ...kept, [key]: { ...kept[key], [id]: value } };
    setState(kept);
  };
  return {
    state,
    put,
    checkedAgain: () => {
      kept = { ...kept, checkedAt: dayjs().toISOString() };
      setState(kept);
    },
    decide: (visit: CoverageVisit, decision: 'sent' | 'withdrawn' | 'dismissed' | undefined) => {
      // From here on a person decided, whatever the agent did alone before.
      kept = { ...kept, alone: { ...kept.alone, [visit.id]: false } };
      put('decision', visit.id, decision);
      put('decidedAt', visit.id, dayjs().toISOString());
    },
    /** A person has seen what the agent sent alone and leaves it as it is. */
    look: (visit: CoverageVisit) => put('looked', visit.id, dayjs().toISOString()),
    /** Staff found out the estimate was wrong. It stays sent: the report is for the biller and the rules. */
    reportWrong: (visit: CoverageVisit, amount: string, reason: string) => put('wrong', visit.id, { amount: amount.trim(), reason, at: dayjs().toISOString() }),
  };
}

export type CoverageRun = ReturnType<typeof useCoverageRun>;
