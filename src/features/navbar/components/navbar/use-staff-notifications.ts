import { useQueryClient } from '@tanstack/react-query';
import {
  getNotificationsListQueryKey,
  notificationsList,
  useNotificationsList,
  useNotificationsReadCreate,
} from '../../../../sdk/notifications';
import { useMinDuration } from '../../../../hooks/use-min-duration';
import { usePagedList } from '../../../../hooks/use-paged-list';
import { useRefetchOnPush } from '../../../../hooks/use-push-registration';

/** The bell's menu loads this many at a time; scrolling to its end asks for the next ones (KAN-2076). */
const PAGE = { page_size: 10 };

/** How long the "loading more" spinner shows at the least, however fast the page answers. */
const MIN_LOADER_MS = 800;

/**
 * The rows to list while the loader still shows: the newest page has landed but stays back until
 * the spinner ends, so the user sees it load and then the new rows arrive. `fetching` = the request
 * is still out, so nothing new has landed yet.
 */
export function rowsShown(count: number, fetching: boolean, holding: boolean, pageSize = PAGE.page_size) {
  if (!holding || fetching) return count;
  return Math.max(0, (Math.ceil(count / pageSize) - 1) * pageSize);
}

/** Every notifications query, whatever its params — Orval keys them by path first. */
const [ALL_KEY] = getNotificationsListQueryKey();

/**
 * The navbar bell's stored notices (scheduling, tasks, …): the newest a page at a time, the unread
 * count (its own `?unread=true` query, so it stays right past the first page),
 * and "mark this one / all read". Live through `useRefetchOnPush`.
 */
export function useStaffNotifications() {
  const queryClient = useQueryClient();
  // Keyed under the list path, so every `[ALL_KEY]` invalidation below refreshes it too.
  const list = usePagedList(getNotificationsListQueryKey(PAGE), notificationsList, PAGE, true);
  const unread = useNotificationsList({ unread: true, page_size: 1 });
  const read = useNotificationsReadCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: [ALL_KEY] }) },
  });
  useRefetchOnPush([ALL_KEY]);
  const loadingMore = useMinDuration(list.isLoadingMore, MIN_LOADER_MS);

  return {
    notifications: list.rows.slice(0, rowsShown(list.rows.length, list.isLoadingMore, loadingMore)),
    isLoading: list.isLoading,
    isLoadingMore: loadingMore,
    // One page per spinner: no next request while the last one is still being shown in.
    loadMore: () => { if (!loadingMore) list.loadMore(); },
    unreadCount: unread.data?.data.count ?? 0,
    markRead: (uuid: string) => read.mutate({ data: { uuids: [uuid] } }),
    /** An empty body marks every unread one (backend `read/`). */
    markAllRead: () => read.mutate({ data: {} }),
    isMarking: read.isPending,
    /** A socket event said a new row exists: the tab without push catches up now. */
    refresh: () => queryClient.invalidateQueries({ queryKey: [ALL_KEY] }),
  };
}
