import { useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { SAMPLE_COVERAGE, type Benefits, type CoverageVisit } from '../data/coverage-run-data';

/** Compared inline so a build on the real API drops the samples: there is no agent there to show. */
export const COVERAGE_VISITS: CoverageVisit[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_COVERAGE : [];

export const HAS_COVERAGE_RUN = COVERAGE_VISITS.length > 0;

export type CoverageStatus = 'review' | 'person' | 'waiting' | 'sent' | 'dismissed';

export const FIGURES = [
  { key: 'deductible', label: 'Deductible left ($)' },
  { key: 'coinsurance', label: 'Coinsurance (%)' },
  { key: 'copay', label: 'Copay ($)' },
] as const;
export type FigureKey = (typeof FIGURES)[number]['key'];

/** What staff have done with the agent's drafts. Keys are visit ids; tasks are `visit.title`. */
export interface CoverageState {
  decision: Record<string, 'sent' | 'dismissed' | undefined>;
  decidedAt: Record<string, string>;
  figures: Record<string, Partial<Record<FigureKey, string>>>;
  message: Record<string, string>;
  tasks: Record<string, boolean>;
}

export const EMPTY_COVERAGE_STATE: CoverageState = { decision: {}, decidedAt: {}, figures: {}, message: {}, tasks: {} };

/** The payer's figures, or the ones staff typed in. Nothing until all of them are known: a blank is never read as 0. */
export function benefitsOf(visit: CoverageVisit, state: CoverageState): Benefits | undefined {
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

export const money = (value: number) =>
  value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(value) ? 0 : 2 });

/** The amount as read out: one figure, or the lowest to the highest. Empty when there is nothing safe to show. */
export function amountOf(visit: CoverageVisit, state: CoverageState): string {
  const benefits = benefitsOf(visit, state);
  if (!benefits || !visit.lines) return '';
  const owed = visit.lines.map(({ price }) => shareOf(price, benefits).owes + (visit.cash?.price ?? 0));
  const [low, high] = [Math.min(...owed), Math.max(...owed)];
  return low === high ? money(low) : `${money(low)} to ${money(high)}`;
}

/** Why this can't be sent yet; empty once it can. */
export function coverageLock(visit: CoverageVisit, state: CoverageState): string {
  if (visit.blocked) return visit.blocked;
  return amountOf(visit, state) ? '' : 'Enter all three figures to continue.';
}

export function coverageStatus(visit: CoverageVisit, state: CoverageState): CoverageStatus {
  if (visit.approvedBy) return 'sent';
  if (visit.stop) return visit.cover === 'waiting' ? 'waiting' : 'person';
  return state.decision[visit.id] ?? (coverageLock(visit, state) ? 'person' : 'review');
}

// Kept while the app is open, so visiting a chart and coming back does not undo an approval. A refresh starts over.
let kept = EMPTY_COVERAGE_STATE;

export function useCoverageRun() {
  const [state, setState] = useState(kept);
  const put = <K extends keyof CoverageState>(key: K, id: string, value: CoverageState[K][string]) => {
    kept = { ...kept, [key]: { ...kept[key], [id]: value } };
    setState(kept);
  };
  return {
    state,
    put,
    decide: (visit: CoverageVisit, decision: 'sent' | 'dismissed' | undefined) => {
      put('decision', visit.id, decision);
      put('decidedAt', visit.id, dayjs().toISOString());
    },
  };
}

export type CoverageRun = ReturnType<typeof useCoverageRun>;
