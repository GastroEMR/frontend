import { describe, expect, it } from 'vitest';
import { rowsShown } from './use-staff-notifications';

describe('rowsShown', () => {
  it('holds back the page that landed while the loader is still showing', () => {
    expect(rowsShown(20, false, true)).toBe(10);
    expect(rowsShown(17, false, true)).toBe(10);
  });

  it('shows everything while the request is out, and once the loader is done', () => {
    expect(rowsShown(10, true, true)).toBe(10);
    expect(rowsShown(20, false, false)).toBe(20);
  });
});
