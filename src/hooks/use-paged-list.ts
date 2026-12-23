import { keepPreviousData, useInfiniteQuery, type QueryKey } from '@tanstack/react-query';

/**
 * A paginated list endpoint, newest first, a page at a time (the API's default
 * size) — the queue asks for the next page as it scrolls. Under the list's own
 * query key, so every write that invalidates the list refreshes it.
 */
/** A next page exists and none is on its way — the one guard against fetching every page at once. */
export const canLoadMore = (q: { hasNextPage: boolean; isFetchingNextPage: boolean }) => q.hasNextPage && !q.isFetchingNextPage;

export function usePagedList<P extends object, R>(
  queryKey: QueryKey,
  fetchPage: (params: P) => Promise<{ data: { results: readonly R[]; next?: string | null } }>,
  params: P,
  enabled: boolean,
) {
  const query = useInfiniteQuery({
    queryKey: [...queryKey, 'pages'],
    queryFn: ({ pageParam }) => fetchPage(pageParam > 1 ? { ...params, page: pageParam } : params).then((r) => r.data),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
    enabled,
    placeholderData: keepPreviousData,
  });
  return {
    rows: query.data?.pages.flatMap((page) => page.results) ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    /** Any request in flight — a new search included, while the old rows stay on screen. */
    isFetching: query.isFetching,
    // Safe to call on every scroll (and on every render of a list that fits — the autocompletes do).
    loadMore: () => { if (canLoadMore(query)) void query.fetchNextPage(); },
  };
}
