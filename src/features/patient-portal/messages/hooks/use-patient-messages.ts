import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { getApiErrorMessage } from '../../../../api/error-message';
import { useChatSocket } from '../../../../hooks/use-chat-socket';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { clientMessageId } from '../../../../lib/chat';
import {
  getPatientPortalMessagesListQueryKey,
  patientPortalMessagesHistory,
  usePatientPortalMessagesCareTeamList,
  usePatientPortalMessagesCreate,
  usePatientPortalMessagesList,
  usePatientPortalMessagesMarkRead,
  usePatientPortalMessagesRetrieve,
  usePatientPortalMessagesSend,
} from '../../../../sdk/patient-portal-messages';
import { getPatientPortalNotificationsListQueryKey } from '../../../../sdk/patient-portal';
import type { ChatMessage } from '../../../../sdk/schemas';
import { logRows, threadIdentity } from '../utils/thread-format';

/**
 * The Messages screen's data — the only file in the section that touches the SDK.
 *
 * Mirrors the practice Chat page's wiring minus tabs and group management: a
 * patient has 1:1 threads with the care team, plus any group a practice user
 * added them to (read and reply only). The selection is the URL
 * (`?thread=<uuid>`), so a deep link opens a thread and reload keeps it.
 * Nothing opens on its own — opening marks the thread read.
 */

const SEARCH_DEBOUNCE_MS = 500;
const THREAD_PARAM = 'thread';

export function usePatientMessages({ onError }: { onError: (message: string) => void }) {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get(THREAD_PARAM);

  const [search, setSearch] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [unread, setUnread] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);

  // Older history paged in above the initial page, keyed by thread so switching
  // away and back does not refetch what is already here.
  const [olderById, setOlderById] = useState<Record<string, ChatMessage[]>>({});
  const [cursorById, setCursorById] = useState<Record<string, string | null>>({});
  const [loadingOlder, setLoadingOlder] = useState(false);

  const listQuery = usePatientPortalMessagesList(
    {
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(urgent ? { urgent: true } : {}),
      ...(unread ? { unread: true } : {}),
    },
    // Safety net for a silently half-open socket; previous rows stay while a filter loads.
    { query: { refetchInterval: 60_000, placeholderData: keepPreviousData } },
  );
  const threads = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);

  const detailQuery = usePatientPortalMessagesRetrieve(selectedId ?? '', undefined, {
    query: { enabled: Boolean(selectedId) },
  });
  const detail = detailQuery.data?.data?.id === selectedId ? detailQuery.data.data : undefined;

  const select = useCallback(
    (id: string | null) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (id) next.set(THREAD_PARAM, id);
          else next.delete(THREAD_PARAM);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // The one place a thread gets marked read: whenever the open thread's detail
  // says there is something unread, however it got there (click, socket echo,
  // reconnect, the 60 s poll). `has_urgent` too — the bell clears on read.
  //
  // Guarded per detail OBJECT, not per in-flight call: `refetch()` cancels the
  // fetch already running, so a read that settles before its refetch lands
  // still sees the stale detail — and re-marking on that stale object cancels
  // the refetch again. Marking once per distinct response breaks the loop;
  // structural sharing keeps an unchanged response the same object.
  const queryClient = useQueryClient();
  const markReadMutation = usePatientPortalMessagesMarkRead();
  const needsRead = Boolean(detail && (detail.unread_count > 0 || detail.has_urgent));
  const markedRef = useRef<unknown>(null);
  useEffect(() => {
    if (!selectedId || !needsRead || markedRef.current === detail) return;
    markedRef.current = detail;
    markReadMutation.mutate(
      { uuid: selectedId, data: {} },
      {
        onSettled: () => {
          // Every list, not only this page's: the sidebar's unread total reads the unfiltered one,
          // and a read is announced on the thread socket only, never on `/ws/notifications/` (KAN-2491).
          void queryClient.invalidateQueries({ queryKey: getPatientPortalMessagesListQueryKey().slice(0, 1) });
          void detailQuery.refetch();
          // The read also clears this thread's bell rows server-side (KAN-1954).
          void queryClient.invalidateQueries({ queryKey: getPatientPortalNotificationsListQueryKey().slice(0, 1) });
        },
      },
    );
  }, [selectedId, needsRead, detail, markReadMutation, detailQuery, queryClient]);

  const rows = useMemo(() => {
    if (!detail) return [];
    return logRows([...(olderById[detail.id] ?? []), ...detail.messages]);
  }, [detail, olderById]);

  // `has_more` on the detail covers the first page; after that the cursor says.
  const hasMore = selectedId
    ? cursorById[selectedId] !== null &&
      (cursorById[selectedId] !== undefined || Boolean(detail?.has_more))
    : false;

  const loadOlder = useCallback(async () => {
    if (!selectedId || loadingOlder || !hasMore) return;
    const before = cursorById[selectedId] ?? (olderById[selectedId]?.[0]?.id || detail?.messages[0]?.id);
    if (!before) return;
    setLoadingOlder(true);
    try {
      const page = await patientPortalMessagesHistory(selectedId, { before });
      setOlderById((current) => ({
        ...current,
        [selectedId]: [...page.data.results, ...(current[selectedId] ?? [])],
      }));
      setCursorById((current) => ({
        ...current,
        [selectedId]: page.data.has_more ? page.data.next_before : null,
      }));
    } catch (cause) {
      onError(getApiErrorMessage(cause, 'Could not load older messages.'));
    } finally {
      setLoadingOlder(false);
    }
  }, [selectedId, loadingOlder, hasMore, cursorById, olderById, detail, onError]);

  useChatSocket(
    selectedId,
    useMemo(
      () => ({
        onMessage: (message) => {
          if (message.conversation_id === selectedId) void detailQuery.refetch();
          void listQuery.refetch();
        },
        onRead: (event) => {
          if (event.conversation_id === selectedId) void detailQuery.refetch();
        },
        onConversationUpdated: (event) => {
          // Always, even for a thread the list does not hold yet: a provider's
          // first message is exactly that — a new thread — and skipping it left
          // the patient without it until a reload.
          void listQuery.refetch();
          if (event.conversation_id === selectedId) void detailQuery.refetch();
        },
        onReconnect: () => {
          // `refetch()` ignores `enabled: false`, so guard the detail.
          if (selectedId) void detailQuery.refetch();
          void listQuery.refetch();
        },
      }),
      [selectedId, detailQuery, listQuery],
    ),
  );

  const sendMutation = usePatientPortalMessagesSend();
  const send = useCallback(
    async (text: string, isUrgent: boolean) => {
      const body = text.trim();
      if (!body || !selectedId) return;
      try {
        await sendMutation.mutateAsync({
          uuid: selectedId,
          data: { body, client_msg_id: clientMessageId(), is_urgent: isUrgent },
        });
        // Always, not only when the socket is down: a late or lost echo must
        // never leave the sender unable to see their own message.
        void detailQuery.refetch();
        void listQuery.refetch();
      } catch (cause) {
        onError(getApiErrorMessage(cause, 'Could not send your message. Please try again.'));
        throw cause;
      }
    },
    [selectedId, sendMutation, detailQuery, listQuery, onError],
  );

  const createMutation = usePatientPortalMessagesCreate();
  const startThread = useCallback(
    async (recipientId: string) => {
      try {
        const response = await createMutation.mutateAsync({ data: { recipient_id: recipientId } });
        select(response.data.id);
        await listQuery.refetch();
      } catch (cause) {
        onError(getApiErrorMessage(cause, 'Could not start that conversation.'));
        throw cause;
      }
    },
    [createMutation, select, listQuery, onError],
  );

  const selectedThread = detail ?? threads.find((thread) => thread.id === selectedId);
  const { name: selectedName, avatarUrl: selectedAvatarUrl } = selectedThread
    ? threadIdentity(selectedThread)
    : { name: '', avatarUrl: '' };

  return {
    threads,
    listLoading: listQuery.isLoading,
    listError: listQuery.isError,
    search,
    setSearch,
    urgent,
    toggleUrgent: () => setUrgent((value) => !value),
    unread,
    toggleUnread: () => setUnread((value) => !value),
    clearFilters: () => { setUrgent(false); setUnread(false); setSearch(''); },
    selectedId,
    select,
    selectedName,
    selectedAvatarUrl,
    detail,
    detailLoading: Boolean(selectedId) && detailQuery.isLoading,
    detailError: Boolean(selectedId) && detailQuery.isError,
    rows,
    hasMore,
    loadingOlder,
    loadOlder,
    send,
    sending: sendMutation.isPending,
    startThread,
    starting: createMutation.isPending,
  };
}

/**
 * The dashboard card's read: the latest conversations (the server lists newest first).
 * Live like the Messages screen (KAN-1954): the notifications socket refetches on a new
 * message, and every mount refetches, so coming back from reading a thread never shows
 * the cached unread badge (the 30 s staleTime would). The 60 s poll stays as the safety net.
 */
export function useRecentConversations(enabled = true, limit = 3) {
  const query = useLiveConversations(enabled);
  const threads = query.data?.data ?? [];
  return { threads: threads.slice(0, limit), isLoading: query.isLoading, isError: query.isError };
}

/** The sidebar's Messages count: the unread messages across every conversation (KAN-2179, KAN-2491). */
export function useUnreadMessagesTotal(enabled = true) {
  const { data } = useLiveConversations(enabled);
  return (data?.data ?? []).reduce((total, thread) => total + thread.unread_count, 0);
}

/** The unfiltered conversation list, kept live — shared by the dashboard card and the sidebar count (one cache entry). */
function useLiveConversations(enabled: boolean) {
  const query = usePatientPortalMessagesList(undefined, {
    query: { enabled, refetchInterval: 60_000, refetchOnMount: 'always' },
  });
  const { refetch } = query;
  useChatSocket(
    null,
    useMemo(() => {
      const refresh = () => { if (enabled) void refetch(); };
      return { onConversationUpdated: refresh, onReconnect: refresh };
    }, [enabled, refetch]),
  );
  return query;
}

/** The New Message picker's people: providers and staff, name + title. */
export function useCareTeam(search: string, enabled: boolean) {
  const query = usePatientPortalMessagesCareTeamList(search ? { search } : undefined, {
    query: { enabled },
  });
  return { people: query.data?.data ?? [], isLoading: enabled && query.isLoading };
}
