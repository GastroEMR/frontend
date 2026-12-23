import { useTasksSummaryRetrieve } from '../../../sdk/tasks';

/** Tab badges, the dashboard tile and the `scope` that decides which filters to draw. */
export function useTaskSummary(enabled = true) {
  const query = useTasksSummaryRetrieve({ query: { staleTime: 30_000, enabled } });
  return { summary: query.data?.data, isLoading: enabled && query.isLoading };
}
