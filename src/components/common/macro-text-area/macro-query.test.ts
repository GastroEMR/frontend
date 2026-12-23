import { describe, expect, it } from 'vitest';
import { insertMacro, macroQuery, matchParts } from './macro-query';

describe('macroQuery', () => {
  it('reads the search after an @ at the start or after whitespace', () => {
    expect(macroQuery('@', 1)).toEqual({ start: 0, query: '' });
    expect(macroQuery('Plan: @bowel prep', 17)).toEqual({ start: 6, query: 'bowel prep' });
  });

  it('ignores an @ inside a word, on an earlier line, or too far back', () => {
    expect(macroQuery('ana@example.com', 15)).toBeNull();
    expect(macroQuery('@bowel\nnext', 11)).toBeNull();
    expect(macroQuery(`@${'x'.repeat(41)}`, 42)).toBeNull();
    expect(macroQuery('no trigger', 10)).toBeNull();
  });
});

describe('insertMacro', () => {
  it('swaps the @search for the macro text and puts the caret after it', () => {
    expect(insertMacro('Plan: @bow tomorrow', 6, 10, 'Clear liquids.')).toEqual({
      text: 'Plan: Clear liquids. tomorrow',
      caret: 20,
    });
  });
});

describe('matchParts', () => {
  it('splits the name around the search, ignoring case', () => {
    expect(matchParts('Bowel Prep Instructions', 'prep')).toEqual([
      { text: 'Bowel ', match: false },
      { text: 'Prep', match: true },
      { text: ' Instructions', match: false },
    ]);
    expect(matchParts('GERD', '')).toEqual([{ text: 'GERD', match: false }]);
    expect(matchParts('GERD', 'colon')).toEqual([{ text: 'GERD', match: false }]);
  });
});
