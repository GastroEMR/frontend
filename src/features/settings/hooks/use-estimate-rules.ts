import { useState } from 'react';
import { SAMPLE_RULES, VISIT_KINDS, type EstimateRules, type ImportRow } from '../data/estimate-rules';

/** Compared inline so a build on the real API drops the samples: there is no estimate agent there to configure. */
const START: EstimateRules | undefined = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_RULES : undefined;

export const HAS_ESTIMATE_RULES = START !== undefined;

/** Why the rules can't be saved; empty once they can. */
export function rulesLock({ cash, pairs, codes }: Pick<EstimateRules, 'cash' | 'pairs' | 'codes'>): string {
  const uncoded = VISIT_KINDS.find((kind) => !/^\d{5}(\s*,\s*\d{5})*$/.test(codes[kind].trim()));
  if (uncoded) return `${uncoded}: list its 5-digit procedure codes, with a comma between them.`;
  if (cash.some(({ name }) => !name.trim())) return 'Give every cash item a name.';
  if (cash.some(({ price }) => !/^\d+(\.\d{1,2})?$/.test(price.trim()))) return 'Give every cash item a price in dollars, such as 60 or 59.50.';
  if (new Set(cash.map(({ name }) => name.trim().toLowerCase())).size < cash.length) return 'Two cash items have the same name.';
  if (pairs.some(({ first, second }) => !/^\d{5}$/.test(first.trim()) || !/^\d{5}$/.test(second.trim()))) return 'A procedure code has 5 digits.';
  return pairs.some(({ first, second }) => first.trim() === second.trim()) ? 'A pair needs two different codes.' : '';
}

/** What is wrong with each row of an imported price list, by row id. A row not listed is readable. */
export function importProblems(rows: ImportRow[]): Record<string, string> {
  const twice = rows.filter(({ code }, at) => rows.findIndex((row) => row.code.trim() === code.trim()) !== at).map(({ id }) => id);
  return Object.fromEntries(rows.flatMap(({ id, code, price }): [string, string][] => {
    // A procedure code is 5 digits; a drug or supply code is a letter and 4 digits (J1745).
    if (!/^(\d{5}|[A-Z]\d{4})$/.test(code.trim())) return [[id, 'The code is not 5 digits, or a letter and 4 digits']];
    if (!/^\d+(\.\d{1,2})?$/.test(price.trim())) return [[id, 'The price is not a number']];
    if (!Number(price)) return [[id, 'The price is 0']];
    return twice.includes(id) ? [[id, 'The code is listed twice']] : [];
  }));
}

// Kept while the app is open, so the coverage run prices with what was saved here. A refresh starts over.
let kept = START;

/** The flat price the rules have for a cash item now; the visit's own when the rules do not list it. */
export function cashPriceOf(name: string, fallback: number): number {
  const item = kept?.cash.find((cash) => cash.name.trim().toLowerCase() === name.toLowerCase());
  return item ? Number(item.price) : fallback;
}

export function useEstimateRules() {
  const [saved, setSaved] = useState(kept);
  return { saved, save: (rules: EstimateRules) => { kept = rules; setSaved(rules); } };
}
