import { describe, expect, it } from 'vitest';
import { clampPage, pageCount, pageOf, rangeLabel } from './carousel-pages';

describe('carousel pages', () => {
  it('counts pages, with at least one', () => {
    expect([pageCount(0, 3), pageCount(3, 3), pageCount(4, 3), pageCount(7, 3), pageCount(5, 0)]).toEqual([1, 1, 2, 3, 5]);
  });

  it('finds the page of an item, so the selected card is on screen', () => {
    expect([pageOf(0, 3), pageOf(2, 3), pageOf(3, 3), pageOf(6, 3), pageOf(-1, 3)]).toEqual([0, 0, 1, 2, 0]);
  });

  it('keeps a page inside the pages that exist', () => {
    expect([clampPage(5, 3), clampPage(-2, 3), clampPage(1, 3), clampPage(0, 0)]).toEqual([2, 0, 1, 0]);
  });

  it('says which items the page shows', () => {
    expect(rangeLabel(0, 3, 7)).toBe('1–3 of 7');
    expect(rangeLabel(2, 3, 7)).toBe('7 of 7');
    expect(rangeLabel(0, 3, 0)).toBe('0 of 0');
  });
});
