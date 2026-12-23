import type { QueryClient } from '@tanstack/react-query';

/**
 * Every scheduling read — list, calendar, one appointment, the wait list — goes
 * stale together on any write, so one call refreshes them all.
 */
export function invalidateScheduling(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    predicate: (query) => String(query.queryKey[0]).startsWith('/api/scheduling/'),
  });
}
