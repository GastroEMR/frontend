import type { QueryClient } from '@tanstack/react-query';
import { getComplicationsListQueryKey, getComplicationsSummaryRetrieveQueryKey } from '../../../sdk/complications';

/** One place that knows what a complication write touches: the log and the three figures above it. */
export async function invalidateComplications(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: getComplicationsListQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getComplicationsSummaryRetrieveQueryKey() }),
  ]);
}
