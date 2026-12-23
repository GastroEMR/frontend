import { describe, expect, it } from 'vitest';
import { displayAutoValue, joinLookupValue, nextBadDates, parseNoteDate, splitLookupValue, vitalsGrid } from './note-values';

describe('vitalsGrid', () => {
  it('turns each stored vitals line into a table row and keeps typed lines apart', () => {
    const grid = vitalsGrid('10-22-2026 08:02 AM · BP 118/74 · Pulse 72 · Temp 98.6 · RR 16 · Ht 65 in · Wt 150 lb · BMI 25 · Pain —\nRechecked after rest');
    expect(grid.columns).toEqual(['Recorded', 'BP', 'Pulse', 'Temp', 'RR', 'Ht', 'Wt', 'BMI', 'Pain']);
    expect(grid.rows).toEqual([['10-22-2026 08:02 AM', '118/74', '72', '98.6', '16', '65 in', '150 lb', '25', '—']]);
    expect(grid.other).toEqual(['Rechecked after rest']);
  });

  it('has no rows for text that is not a vitals line', () => {
    expect(vitalsGrid('BP fine')).toEqual({ columns: [], rows: [], other: ['BP fine'] });
  });
});

describe('parseNoteDate', () => {
  it('reads the stored ISO shape and every shape an older note printed', () => {
    expect(parseNoteDate('2026-10-08')?.format('YYYY-MM-DD')).toBe('2026-10-08');
    expect(parseNoteDate('10-08-2026 (45 yrs)')?.format('YYYY-MM-DD')).toBe('2026-10-08');
    expect(parseNoteDate('05/20/1980 (46)')?.format('YYYY-MM-DD')).toBe('1980-05-20');
    expect(parseNoteDate('8 Oct 2026 · 2:00 PM')?.format('YYYY-MM-DD')).toBe('2026-10-08');
  });

  it('is null for anything that is not a date', () => {
    expect(parseNoteDate('Dr Rao')).toBeNull();
    expect(parseNoteDate('')).toBeNull();
  });
});

describe('displayAutoValue', () => {
  it('prints a date row in the platform format, with the age for a DOB', () => {
    expect(displayAutoValue({ control: 'date', source: 'service-date' }, '2026-10-08')).toBe('10-08-2026');
    expect(displayAutoValue({ control: 'date', source: 'patient-date-of-birth' }, '1980-05-20')).toMatch(/^05-20-1980 \(\d+ yrs\)$/);
  });

  it('leaves text that is not a date, and every other control, as stored', () => {
    expect(displayAutoValue({ control: 'date', source: 'service-date' }, 'tbd')).toBe('tbd');
    expect(displayAutoValue({ control: 'choice' }, 'Female')).toBe('Female');
  });
});

describe('lookup lines', () => {
  it('re-selects the lines that are options and keeps the rest as text', () => {
    expect(splitLookupValue('K21.9 - GERD\nold typed text\n', (line) => line === 'K21.9 - GERD'))
      .toEqual({ selected: ['K21.9 - GERD'], extra: ['old typed text'] });
    expect(joinLookupValue(['A', 'B'], ['x'])).toBe('A\nB\nx');
  });
});

describe('nextBadDates (KAN-1817)', () => {
  it('adds a date box on its complaint and drops it once resolved', () => {
    const none: ReadonlySet<string> = new Set();
    const bad = nextBadDates(none, 's0', 'Invalid date.');
    expect([...bad]).toEqual(['s0']);
    expect(nextBadDates(bad, 's0', 'Invalid date.')).toBe(bad);
    expect([...nextBadDates(bad, 's0', null)]).toEqual([]);
    expect(nextBadDates(none, 's0', null)).toBe(none);
  });
});
