import { describe, expect, it } from 'vitest';
import { inkBounds } from './ink-bounds';

const paper = (width: number, height: number, ink: [number, number][]) => {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [x, y] of ink) pixels.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
  return pixels;
};

describe('inkBounds', () => {
  it('is null on blank paper', () => {
    expect(inkBounds(paper(10, 5, []), 10, 5, 2)).toBeNull();
  });
  it('boxes the ink with padding', () => {
    expect(inkBounds(paper(20, 10, [[5, 4], [9, 6]]), 20, 10, 2)).toEqual({ x: 3, y: 2, width: 9, height: 7 });
  });
  it('clamps the padding to the canvas', () => {
    expect(inkBounds(paper(10, 5, [[0, 0], [9, 4]]), 10, 5, 3)).toEqual({ x: 0, y: 0, width: 10, height: 5 });
  });
});
