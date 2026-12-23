import { describe, expect, it } from 'vitest';
import { activeSlide } from './active-slide';

describe('activeSlide', () => {
  it('starts on the first dot and ends on the last', () => {
    expect(activeSlide(0, 300, 6)).toBe(0);
    expect(activeSlide(300, 300, 6)).toBe(5);
  });
  it('spreads the scroll over the tiles', () => {
    expect(activeSlide(150, 300, 5)).toBe(2);
  });
  it('stays on the first dot when nothing scrolls', () => {
    expect(activeSlide(0, 0, 4)).toBe(0);
    expect(activeSlide(10, 300, 1)).toBe(0);
  });
  it('clamps an overscroll bounce', () => {
    expect(activeSlide(-20, 300, 4)).toBe(0);
    expect(activeSlide(340, 300, 4)).toBe(3);
  });
});
