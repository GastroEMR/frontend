import { describe, expect, it } from 'vitest';
import { toggleSort } from './master-use-table';

describe('toggleSort', () => {
  it('starts a fresh column ascending', () => {
    expect(toggleSort(null, 'code')).toEqual({ key: 'code', direction: 'asc' });
  });

  it('goes ascending -> descending on the same column', () => {
    expect(toggleSort({ key: 'code', direction: 'asc' }, 'code')).toEqual({
      key: 'code',
      direction: 'desc',
    });
  });

  it('clears the sort on the third click', () => {
    expect(toggleSort({ key: 'code', direction: 'desc' }, 'code')).toBeNull();
  });

  it('restarts at ascending when a different column is clicked', () => {
    expect(toggleSort({ key: 'code', direction: 'desc' }, 'status')).toEqual({
      key: 'status',
      direction: 'asc',
    });
  });
});
