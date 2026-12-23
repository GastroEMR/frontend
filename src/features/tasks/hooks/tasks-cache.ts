import type { QueryClient } from '@tanstack/react-query';
import {
  getTasksEventsListQueryKey,
  getTasksListQueryKey,
  getTasksRecallsListQueryKey,
  getTasksRetrieveQueryKey,
  getTasksSummaryRetrieveQueryKey,
} from '../../../sdk/tasks';

/**
 * One place that knows what a task write touches: the list, the badges and,
 * when a task belongs to a recall, that recall's `open_task`.
 */
export async function invalidateTasks(queryClient: QueryClient, uuid?: string | null) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: getTasksListQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getTasksSummaryRetrieveQueryKey() }),
    queryClient.invalidateQueries({ queryKey: getTasksRecallsListQueryKey() }),
    ...(uuid
      ? [
          queryClient.invalidateQueries({ queryKey: getTasksRetrieveQueryKey(uuid) }),
          queryClient.invalidateQueries({ queryKey: getTasksEventsListQueryKey(uuid) }),
        ]
      : []),
  ]);
}
