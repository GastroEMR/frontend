import { describe, expect, it } from 'vitest';
import { DEFAULT_LENGTH, SUMMARY_LENGTHS, sampleChartSummary } from '../data/chart-summary-data';
import { chartSummaryFor, sourceNotes, sourcesOf } from './use-chart-summary';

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

  it('says a new patient has no prior notes, and is not there on the real API', () => {
    expect(chartSummaryFor('10360', 'Follow-up visit', true)!.visits.length).toBeGreaterThan(0);
    const none = chartSummaryFor('10360', 'New patient visit', true)!;
    expect(none.visits).toEqual([]);
    expect(none.summaries.standard).toEqual([]);
    expect(chartSummaryFor('10360', 'Follow-up visit', false)).toBeUndefined();
  });

  it('opens a source note with its title, date and first lines', () => {
    const [note] = sourceNotes(summary, ['colo']);
    expect(note).toMatchObject({ title: 'Colonoscopy', kind: 'Procedure report' });
    expect(note.excerpt).toBeTruthy();
  });

  it('marks one point of every length "Please check", and names both notes that disagree', () => {
    SUMMARY_LENGTHS.forEach(({ value }) => {
      const marked = summary.summaries[value].filter(({ check }) => check);
      expect(marked).toHaveLength(1);
      expect(marked[0].check).toContain('Two notes disagree on the medication list');
      expect(marked[0].from).toEqual(expect.arrayContaining(['second', 'last']));
    });
  });

  it('names the sources newest first', () => {
    expect(sourcesOf(summary, ['first', 'last'])).toEqual([`Follow-up visit, ${summary.visits[0].date}`, `New patient visit, ${summary.visits.at(-1)!.date}`]);
  });
});
