import { useState } from 'react';
import { sampleSinceVisit, type SinceVisit } from '../data/since-visit-data';

/** Compared inline so a build on the real API drops the sample: no model there reads a document. */
export const HAS_SINCE_VISIT = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

/** What arrived for this patient since their last signed visit. The design has one sample set, shown for every patient. */
export const sinceVisitFor = (mrn: string | undefined): SinceVisit | undefined => (HAS_SINCE_VISIT && mrn ? sampleSinceVisit() : undefined);

/** What the clinician said about a sentence the reader was not sure of. */
export type KeepAnswer = 'keep' | 'out';
export type KeepAnswers = Record<string, KeepAnswer | undefined>;

/** The documents a summary was made from, and those it was not. */
export const readItems = ({ items }: SinceVisit) => items.filter(({ unread }) => !unread);
export const unreadItems = ({ items }: SinceVisit) => items.filter(({ unread }) => unread);

/** Why the summary cannot go into the note yet, or nothing. */
export function summaryLock({ sentences }: SinceVisit, answers: KeepAnswers): string {
  const open = sentences.filter(({ id, check }) => check && !answers[id]).length;
  if (open) return `Decide on ${open === 1 ? 'the sentence' : `the ${open} sentences`} marked "Please check" first.`;
  return sentences.every(({ id }) => answers[id] === 'out') ? 'Every sentence is left out. There is nothing to insert.' : '';
}

/**
 * The lines that go into the note: a first line saying what this is and since when, then each sentence the clinician
 * kept. Each sentence names its document and date, so the note can be checked against the chart later.
 */
export function summaryLines(since: SinceVisit, answers: KeepAnswers): string[] {
  const kept = since.sentences.filter(({ id }) => answers[id] !== 'out').map(({ text }) => text);
  const unread = unreadItems(since).length;
  return [
    `Received since the last visit on ${since.lastVisit}:`,
    ...kept,
    ...(unread ? [`${unread} more document${unread === 1 ? '' : 's'} received could not be read by the summary. See Documents.`] : []),
  ];
}

interface SinceState { answers: KeepAnswers; opened?: boolean }

// Kept while the app is open, so leaving the note does not lose what was decided. A refresh starts over.
let kept: Record<string, SinceState | undefined> = {};

export function useSinceVisit(mrn: string | undefined) {
  const [all, setAll] = useState(kept);
  // For this opening of the note only: an unsaved note loses what was inserted into it.
  const [insertedInto, setInsertedInto] = useState<string>();
  const state: SinceState = (mrn && all[mrn]) || { answers: {} };
  const set = (change: Partial<SinceState>) => {
    if (!mrn) return;
    kept = { ...kept, [mrn]: { ...state, ...change } };
    setAll(kept);
  };
  return {
    ...state,
    insertedInto,
    open: () => set({ opened: true }),
    answer: (id: string, answer?: KeepAnswer) => set({ answers: { ...state.answers, [id]: answer } }),
    markInserted: setInsertedInto,
  };
}

export type SinceRun = ReturnType<typeof useSinceVisit>;
