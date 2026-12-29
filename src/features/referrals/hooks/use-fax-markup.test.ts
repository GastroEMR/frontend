import { describe, expect, it } from 'vitest';
import { copyName, isArrow, nudge, noteLock, noteNumber, NOTE_MAX, saveLock, savedCopy, type Mark } from './use-fax-markup';

const marks: Mark[] = [
  { id: 'a', kind: 'note', x: 10, y: 10, text: 'Call the office' },
  { id: 'b', kind: 'arrow', x: 10, y: 10, to: { x: 40, y: 30 } },
  { id: 'c', kind: 'note', x: 50, y: 60, text: 'Wrong member ID' },
];

describe('fax markup design', () => {
  it('refuses an empty or too long note', () => {
    expect(noteLock('  ')).toBe('Note is required.');
    expect(noteLock('x'.repeat(NOTE_MAX + 1))).toContain(`at most ${NOTE_MAX}`);
    expect(noteLock('Call the office')).toBe('');
  });

  it('does not draw an arrow from two clicks on one spot', () => {
    expect(isArrow({ x: 10, y: 10 }, { x: 11, y: 11 })).toBe(false);
    expect(isArrow({ x: 10, y: 10 }, { x: 40, y: 30 })).toBe(true);
  });

  it('numbers notes in the order written, not counting arrows', () => {
    expect([noteNumber(marks, 'a'), noteNumber(marks, 'c')]).toEqual([1, 2]);
  });

  it('saves only when there is a mark and something changed', () => {
    expect(saveLock([], true)).toBe('Add a note or an arrow first.');
    expect(saveLock(marks, false)).toBe('Nothing has changed since the last saved copy.');
    expect(saveLock(marks, true)).toBe('');
  });

  it('names each copy by the day the fax came in and never reuses a name', () => {
    expect(copyName('2026-12-29T15:00:00Z', 0)).toBe('Fax_marked_20261229');
    expect(copyName('2026-12-29T15:00:00Z', 1)).toBe('Fax_marked_20261229_v2');
  });

  it('records what the copy holds and where it went', () => {
    const copy = savedCopy(marks, '2026-12-29T15:00:00Z', 0, 'the chart of Nora Whitfield');
    expect([copy.notes, copy.arrows, copy.chart]).toEqual([2, 1, 'the chart of Nora Whitfield']);
    expect(savedCopy(marks, '2026-12-29T15:00:00Z', 0).chart).toBeUndefined();
  });

  it('moves the keyboard mark with the arrow keys and keeps it on the page', () => {
    expect(nudge({ x: 50, y: 50 }, 'ArrowRight')).toEqual({ x: 52, y: 50 });
    expect(nudge({ x: 50, y: 50 }, 'ArrowUp', true)).toEqual({ x: 50, y: 40 });
    expect(nudge({ x: 1, y: 99 }, 'ArrowLeft')).toEqual({ x: 0, y: 99 });
    expect(nudge({ x: 1, y: 99 }, 'ArrowDown', true)).toEqual({ x: 1, y: 100 });
    expect(nudge({ x: 50, y: 50 }, 'a')).toEqual({ x: 50, y: 50 });
  });
});
