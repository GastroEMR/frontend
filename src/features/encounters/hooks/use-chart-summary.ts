import { useState } from 'react';
import { DEFAULT_LENGTH, SUMMARY_LENGTHS, sampleChartSummary, type ChartSummary, type PriorVisit, type SummaryLength } from '../data/chart-summary-data';

/** Compared inline so a build on the real API drops the sample: no model there reads a note. */
export const HAS_CHART_SUMMARY = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

/**
 * The summary of this patient's earlier signed notes. The design has one sample set, shown for every patient but a
 * new one: with no signed note here there is nothing to summarize, so the panel says the patient has no prior notes.
 */
export function chartSummaryFor(mrn: string | undefined, visitType = '', on = HAS_CHART_SUMMARY): ChartSummary | undefined {
  if (!on || !mrn) return undefined;
  const summary = sampleChartSummary();
  return /new patient/i.test(visitType) ? { ...summary, visits: [], summaries: { short: [], standard: [], detailed: [] } } : summary;
}

/** The notes a paragraph was written from, newest first: each is a link that opens the note. */
export const sourceNotes = ({ visits }: ChartSummary, from: string[]): PriorVisit[] => visits.filter(({ id }) => from.includes(id));

/** The same notes as "Follow-up visit, 09-28-2026". */
export const sourcesOf = (summary: ChartSummary, from: string[]): string[] =>
  sourceNotes(summary, from).map(({ title, date }) => `${title}, ${date}`);

const LENGTH_KEY = 'chart-summary-length';
/** The length the practice set, kept in this browser. The backend keeps one value for the practice. */
function storedLength(): SummaryLength {
  try {
    const stored = localStorage.getItem(LENGTH_KEY);
    return SUMMARY_LENGTHS.find(({ value }) => value === stored)?.value ?? DEFAULT_LENGTH;
  } catch { return DEFAULT_LENGTH; }
}
let kept: SummaryLength = storedLength();
// Summaries already shown once: opening one again does not replay the reading.
let seen: Record<string, boolean> = {};

export function useChartSummary(mrn: string | undefined) {
  const [length, setLength] = useState(kept);
  const [opened, setOpened] = useState(seen);
  return {
    length,
    setLength: (next: SummaryLength) => {
      kept = next;
      setLength(next);
      try { localStorage.setItem(LENGTH_KEY, next); } catch { /* A browser with storage off keeps it until a refresh. */ }
    },
    opened: Boolean(mrn && opened[mrn]),
    open: () => { if (mrn) { seen = { ...seen, [mrn]: true }; setOpened(seen); } },
  };
}

export type ChartSummaryRun = ReturnType<typeof useChartSummary>;
