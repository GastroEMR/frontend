import { describe, expect, it } from 'vitest';
import { sampleSinceVisit } from '../data/since-visit-data';
import { HAS_SINCE_VISIT, readItems, sinceVisitFor, summaryLines, summaryLock, unreadItems } from './use-since-visit';

const since = sampleSinceVisit();

describe('since the last visit design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_SINCE_VISIT).toBe(false);
    expect(sinceVisitFor('10304')).toBeUndefined();
  });

  it('measures from the first visit for a new patient, who has no last visit', () => {
    const first = sinceVisitFor('10304', 'New Patient Visit', true)!;
    expect(first.lastVisit).toBeUndefined();
    expect(summaryLines(first, { medicine: 'keep' })[0]).toBe('Received before the first visit:');
    expect(sinceVisitFor('10304', 'Follow-up', true)!.lastVisit).toBeTruthy();
  });

  it('ties every sentence to lines of a document that was read', () => {
    for (const { from } of since.sentences) {
      const item = readItems(since).find(({ id }) => id === from.item);
      expect(item).toBeDefined();
      for (const line of from.lines) expect(item!.lines[line]).toBeTruthy();
    }
  });

  it('summarizes nothing from a document it could not read', () => {
    const [faint] = unreadItems(since);
    expect(faint.unread).toBeTruthy();
    expect(since.sentences.some(({ from }) => from.item === faint.id)).toBe(false);
  });

  it('waits for the clinician on a sentence marked for a check', () => {
    expect(summaryLock(since, {})).toBe('Decide on the sentence marked "Please check" first.');
    expect(summaryLock(since, { medicine: 'keep' })).toBe('');
    expect(summaryLock(since, { medicine: 'out' })).toBe('');
  });

  it('has nothing to insert when every sentence is left out', () => {
    const all = Object.fromEntries(since.sentences.map(({ id }) => [id, 'out' as const]));
    expect(summaryLock(since, all)).toBe('Every sentence is left out. There is nothing to insert.');
  });

  it('inserts a first line, the kept sentences, and a line for what was not read', () => {
    const lines = summaryLines(since, { medicine: 'out', ct: 'out' });
    expect(lines[0]).toBe(`Received since the last visit on ${since.lastVisit}:`);
    expect(lines).toHaveLength(4);
    expect(lines.join(' ')).not.toContain('CT abdomen');
    expect(lines.at(-1)).toBe('1 more document received could not be read by the summary. See Documents.');
  });
});
