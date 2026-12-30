import { useState } from 'react';
import { NO_RESULTS_MRN, sampleSinceVisit, type SinceVisit, type SummarySentence } from '../data/since-visit-data';

/** Compared inline so a build on the real API drops the sample: no model there reads a document. */
export const HAS_SINCE_VISIT = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

/**
 * What arrived for this patient since their last signed visit. The design has one sample set, shown for every patient.
 * A new patient has no last visit: the same documents are then what was received before the first visit.
 */
export function sinceVisitFor(mrn: string | undefined, visitType = '', on = HAS_SINCE_VISIT): SinceVisit | undefined {
  if (!on || !mrn) return undefined;
  if (mrn === NO_RESULTS_MRN) return { ...sampleSinceVisit(), items: [], sentences: [] };
  return /new patient/i.test(visitType) ? { ...sampleSinceVisit(), lastVisit: undefined } : sampleSinceVisit();
}

/** What the documents are measured from, as the first line of the inserted text and the panel say it. */
export const sinceText = ({ lastVisit }: SinceVisit) => (lastVisit ? `since the last visit on ${lastVisit}` : 'before the first visit');

/** What the clinician said about a sentence the reader was not sure of. */
export type KeepAnswer = 'keep' | 'out';
export type KeepAnswers = Record<string, KeepAnswer | undefined>;

/** The documents a summary was made from, and those it was not. */
export const readItems = ({ items }: SinceVisit) => items.filter(({ unread }) => !unread);
export const unreadItems = ({ items }: SinceVisit) => items.filter(({ unread }) => unread);

/** The sentences as shown and inserted: a result flagged abnormal comes first, the rest keep their order. */
export const abnormalFirst = (sentences: SummarySentence[]) => [...sentences.filter(({ abnormal }) => abnormal), ...sentences.filter(({ abnormal }) => !abnormal)];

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
  const kept = abnormalFirst(since.sentences).filter(({ id }) => answers[id] !== 'out').map(({ text }) => text);
  const unread = unreadItems(since).length;
  return [
    `Received ${sinceText(since)}:`,
    ...kept,
    ...(unread ? [`${unread} more document${unread === 1 ? '' : 's'} received could not be read by the summary. See Documents.`] : []),
  ];
}

interface SinceState { answers: KeepAnswers; opened?: boolean }

// Kept while the app is open, so leaving the note does not lose what was decided. A refresh starts over.
// Keyed by the visit, not the patient: what was decided for one note is not carried to the next one.
let kept: Record<string, SinceState | undefined> = {};

/** `mrn` is the key the answers are kept under: the visit's id, so one note's answers never reach the next note. */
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
