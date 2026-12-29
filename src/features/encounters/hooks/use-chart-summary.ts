import { useState } from 'react';
import { DEFAULT_LENGTH, sampleChartSummary, type ChartSummary, type SummaryLength } from '../data/chart-summary-data';

/** Compared inline so a build on the real API drops the sample: no model there reads a note. */
export const HAS_CHART_SUMMARY = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

/**
 * The summary of this patient's earlier signed notes. The design has one sample set, shown for every patient but a
 * new one: with no signed note here there is nothing to summarize, so a new patient visit has no summary.
 */
export const chartSummaryFor = (mrn: string | undefined, visitType = '', on = HAS_CHART_SUMMARY): ChartSummary | undefined =>
  (on && mrn && !/new patient/i.test(visitType) ? sampleChartSummary() : undefined);

/** The notes a paragraph was written from, newest first, as "Follow-up visit, 09-28-2026". */
export const sourcesOf = ({ visits }: ChartSummary, from: string[]): string[] =>
  visits.filter(({ id }) => from.includes(id)).map(({ title, date }) => `${title}, ${date}`);

// The length a clinician picked is theirs for every patient, while the app is open. A refresh starts over.
let kept: SummaryLength = DEFAULT_LENGTH;
// Summaries already shown once: opening one again does not replay the reading.
let seen: Record<string, boolean> = {};

export function useChartSummary(mrn: string | undefined) {
  const [length, setLength] = useState(kept);
  const [opened, setOpened] = useState(seen);
  return {
    length,
    setLength: (next: SummaryLength) => { kept = next; setLength(next); },
    opened: Boolean(mrn && opened[mrn]),
    open: () => { if (mrn) { seen = { ...seen, [mrn]: true }; setOpened(seen); } },
  };
}

export type ChartSummaryRun = ReturnType<typeof useChartSummary>;
