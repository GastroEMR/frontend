import { describe, expect, it } from 'vitest';
import { DEFAULT_LENGTH, SUMMARY_LENGTHS, sampleChartSummary } from '../data/chart-summary-data';
import { chartSummaryFor, sourcesOf } from './use-chart-summary';

describe('chart summary design', () => {
  const summary = sampleChartSummary();

  it('opens on three to four paragraphs, with a shorter and a longer version', () => {
    expect(DEFAULT_LENGTH).toBe('standard');
    expect(summary.summaries.standard).toHaveLength(4);
    expect(summary.summaries.short).toHaveLength(1);
    expect(summary.summaries.detailed).toHaveLength(6);
  });

  it('ties every paragraph of every length to signed notes that exist', () => {
    const ids = summary.visits.map(({ id }) => id);
    SUMMARY_LENGTHS.forEach(({ value }) => summary.summaries[value].forEach(({ from }) => {
      expect(from.length).toBeGreaterThan(0);
      from.forEach((id) => expect(ids).toContain(id));
    }));
  });

  it('has no summary for a new patient, who has no signed note here, or on the real API', () => {
    expect(chartSummaryFor('10360', 'Follow-up visit', true)).toBeDefined();
    expect(chartSummaryFor('10360', 'New patient visit', true)).toBeUndefined();
    expect(chartSummaryFor('10360', 'Follow-up visit', false)).toBeUndefined();
  });

  it('names the sources newest first', () => {
    expect(sourcesOf(summary, ['first', 'last'])).toEqual([`Follow-up visit, ${summary.visits[0].date}`, `New patient visit, ${summary.visits.at(-1)!.date}`]);
  });
});
