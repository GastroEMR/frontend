import { describe, expect, it } from 'vitest';
import { canLoadMore } from './use-paged-list';

describe('canLoadMore', () => {
  it('asks for a page only when one exists and none is already on its way', () => {
    expect(canLoadMore({ hasNextPage: true, isFetchingNextPage: false })).toBe(true);
    expect(canLoadMore({ hasNextPage: true, isFetchingNextPage: true })).toBe(false);
    expect(canLoadMore({ hasNextPage: false, isFetchingNextPage: false })).toBe(false);
  });
});
