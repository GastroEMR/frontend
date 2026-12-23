import { useQueryClient } from '@tanstack/react-query';
import {
  getPatientPortalNotificationsListQueryKey,
  patientPortalNotificationsList,
  usePatientPortalNotificationsList,
  usePatientPortalNotificationsReadCreate,
} from '../../../sdk/patient-portal';
import { useChatSocket } from '../../../hooks/use-chat-socket';
import { usePagedList } from '../../../hooks/use-paged-list';
import { useRefetchOnPush } from '../../../hooks/use-push-registration';

/** The bell's menu loads this many at a time; scrolling to its end asks for the next ones (KAN-2076). */
const PAGE = { page_size: 10 };

/** Every notifications query, whatever its params — Orval keys them by path first. */
const [ALL_KEY] = getPatientPortalNotificationsListQueryKey();

/**
 * The bell: the notifications a page at a time, how many are unread, and "mark this one / all read".
 *
 * The unread count is its own query (`?unread=true`, one row, read `count`) so
 * it stays right when there are more unread than the menu lists.
 *
 * Live: a push landing refetches both (`useRefetchOnPush`), and so does the
 * `notification.created` nudge on `/ws/notifications/` — a browser that refused
 * push (or a tab the service worker does not reach) still gets the new count (KAN-2491).
 */
export function usePortalNotifications() {
  const queryClient = useQueryClient();
  // Keyed under the list path, so every `[ALL_KEY]` invalidation below refreshes it too.
  const list = usePagedList(getPatientPortalNotificationsListQueryKey(PAGE), patientPortalNotificationsList, PAGE, true);
  const unread = usePatientPortalNotificationsList({ unread: true, page_size: 1 });
  const read = usePatientPortalNotificationsReadCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: [ALL_KEY] }) },
  });

  useRefetchOnPush([ALL_KEY]);
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: [ALL_KEY] }); };
  useChatSocket(null, { onNotificationCreated: refresh, onReconnect: refresh });

  const unreadCount = unread.data?.data.count ?? 0;
  return {
    notifications: list.rows,
    isLoading: list.isLoading,
    isLoadingMore: list.isLoadingMore,
    loadMore: list.loadMore,
    unreadCount,
    unreadLoading: unread.isLoading,
    markRead: (uuid: string) => read.mutate({ data: { uuids: [uuid] } }),
    /** An empty body marks every unread one (backend `read/`). */
    markAllRead: () => read.mutate({ data: {} }),
    isMarking: read.isPending,
  };
}
