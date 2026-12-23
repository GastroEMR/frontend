import { expect, test } from 'vitest';
import { discrepancy, expectedEnd } from './count-arithmetic';

test('figures are rounded to two decimals without float noise', () => {
  const figures = { start: '10.5', added: '0', given: '8.56', wasted: '0' };
  expect(expectedEnd(figures)).toBe(1.94);
  expect(discrepancy({ ...figures, end: '2' })).toBe(0.06);
  expect(discrepancy({ ...figures, end: '' })).toBeNull();
});
