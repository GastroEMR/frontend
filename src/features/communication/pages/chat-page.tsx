import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Box } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { PillTabs, type PillTabOption } from '../../../components/common/pill-tabs';
import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';
import PermissionGate from '../../auth/components/permission-gate';
import CommunicationSections from '../components/communication-sections';
import ChatList from '../components/chat-list';
import ChatConversation from '../components/chat-conversation';
import NewChatPopover from '../components/new-chat-popover';
import NewGroupPopover, { type NewGroupContact } from '../components/new-group-popover';
import GroupMembersDrawer from '../components/group-members-drawer';
import ConfirmationPopUp from '../../../components/common/confirmation-pop-up/confirmation-pop-up';
import { HIDDEN_SCROLLBARS } from '../constants';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { clientMessageId } from '../../../lib/chat';
import { getSession } from '../../auth/auth-storage';
import type { ChatConversation as ChatConversationView, ChatMessageItem, ChatTab } from '../data/chat-types';
import { chatFilterParams, chatFiltersFromUrl, toggleChatFilter, type ChatFilter } from '../data/chat-filters';
import {
  chatMessagesList,
  getChatConversationsListQueryKey,
  useChatConversationsCreate,
  useChatConversationsList,
  useChatConversationsMarkRead,
  useChatConversationsRetrieve,
  useChatGroupsCreate,
  useChatGroupsDestroy,
  useChatGroupsMembersAdd,
  useChatGroupsMembersRemove,
  useChatGroupsUpdate,
  useChatMessagesCreate,
} from '../../../sdk/chat';
import { useMessageRecipientsList } from '../../../sdk/message';
import type {
  ChatConversation as ApiConversation,
  ChatMessage as ApiMessage,
  ConversationParticipant as ApiParticipant,
  Recipient,
} from '../../../sdk/schemas';
import { useChatSocket } from '../../../hooks/use-chat-socket';
import { conversationName, listTimestamp } from '../conversation-labels';

const TABS: readonly PillTabOption<ChatTab>[] = [
  { value: 'all', label: 'All' },
  { value: 'patients', label: 'Patients' },
  { value: 'clinicians', label: 'Users' },
  { value: 'groups', label: 'Groups' },
];

const LIST_SEARCH_PLACEHOLDER: Record<ChatTab, string> = {
  all: 'Search Patient or User...',
  patients: 'Search Patient...',
  clinicians: 'Search User...',
  groups: 'Search Group...',
};

/** Idle time before a search reaches the API, so typing is not one request per key. */
const SEARCH_DEBOUNCE_MS = 500;

function toMessageItem(message: ApiMessage): ChatMessageItem {
  return {
    id: message.id,
    author: message.author,
    // Group bubbles tag the sender and show how many members have read it. Both
    // are null/0 on a 1:1 thread, where the UI ignores them anyway.
    role: message.sender_role ?? undefined,
    avatarName: message.sender_name,
    avatarUrl: message.sender_avatar_url,
    readCount: message.read_count,
    status: message.status,
    isUrgent: message.is_urgent,
    text: message.body,
    time: dayjs(message.created_at).format('h:mm A'),
    sentAt: message.created_at,
    outgoing: message.is_mine,
  };
}

/** A send the server has not confirmed yet — shown at the end of its thread. */
interface PendingSend {
  clientId: string;
  conversationId: string;
  body: string;
  urgent: boolean;
  sentAt: string;
  failed: boolean;
  /** Set once the POST succeeded; the bubble hides when the thread holds this id. */
  serverId?: string;
}

function toPendingItem(send: PendingSend): ChatMessageItem {
  return {
    id: send.clientId,
    author: 'You',
    text: send.body,
    time: dayjs(send.sentAt).format('h:mm A'),
    sentAt: send.sentAt,
    outgoing: true,
    isUrgent: send.urgent,
    status: send.failed ? 'FAILED' : send.serverId ? 'SENT' : 'SENDING',
  };
}

/** A directory row as a group-member pick — both group pickers list the whole directory. */
function toGroupContact(row: Recipient): NewGroupContact {
  return { id: row.id, name: row.name, avatarUrl: row.avatar_url, isPatient: row.audience === 'patients' };
}

function toChatView(conversation: ApiConversation): ChatConversationView {
  const participant = conversation.participant;
  // A group has no "other side" — `participant` is whichever member the
  // serializer happened to pick, so the row has to read the group's own name.
  if (conversation.conversation_type === 'GROUP') {
    return {
      id: conversation.id,
      tab: 'groups',
      name: conversationName(conversation),
      timestamp: listTimestamp(conversation.last_message_at),
      preview: conversation.last_message_preview ?? '',
      unread: conversation.unread_count,
      hasUrgent: conversation.has_urgent,
      memberCount: conversation.participant_count,
      members: conversation.participants.map((member) => ({ name: member.person.name, avatarUrl: member.person.avatar_url })),
      infoCards: [],
      messages: [],
    };
  }
  return {
    id: conversation.id,
    tab: participant?.person_type === 'PATIENT' ? 'patients' : 'clinicians',
    name: conversationName(conversation),
    avatarUrl: participant?.person?.avatar_url,
    role: participant?.job_role?.name ?? undefined,
    timestamp: listTimestamp(conversation.last_message_at),
    preview: conversation.last_message_preview ?? '',
    unread: conversation.unread_count,
    hasUrgent: conversation.has_urgent,
    personUuid: participant?.person?.uuid ?? undefined,
    patientUuid: participant?.patient_uuid ?? undefined,
    mrn: participant?.mrn ?? undefined,
    dob: participant?.dob ?? undefined,
    phone: participant?.phone ?? undefined,
    email: participant?.email ?? undefined,
    // Appointment/procedure cards come from scheduling, not chat — no endpoint yet.
    infoCards: [],
    messages: [],
  };
}

/**
 * Chat page of the Communications feature (Figma): Patients / Clinicians / Groups
 * conversations with a New Chat (or New Group) flow, the chat list on the left and
 * the selected conversation (header + thread + composer) on the right.
 *
 * All three tabs run on the chat API — a group is just a conversation with more
 * participants, so the same list/detail/send/read calls serve it. Live updates
 * arrive over the WebSocket; sending stays on REST for its idempotency key.
 */
export default function ChatPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTabState] = useState<ChatTab>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // `?thread=<uuid>` (a notification's link) opens that thread — once per new
  // link, so picking another thread afterwards is not undone.
  const [searchParams] = useSearchParams();
  const linkedThread = searchParams.get('thread');
  // Quick filters can be applied together (urgent + unread). They live in the
  // URL so a refresh returns to the same filtered view.
  const filters = useMemo(() => chatFiltersFromUrl(searchParams), [searchParams]);
  const toggleFilter = (option: ChatFilter) => {
    const next = new URLSearchParams(searchParams);
    next.delete('filter');
    toggleChatFilter(filters, option).forEach((value) => next.append('filter', value.toLowerCase()));
    navigate({ search: next.toString() }, { replace: true });
  };
  const [openedLink, setOpenedLink] = useState<string | null>(null);
  if (linkedThread && linkedThread !== openedLink) {
    setOpenedLink(linkedThread);
    setSelectedId(linkedThread);
  }
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [contactSearch, setContactSearch] = useState('');
  // Older history paged in above the initial page, keyed by conversation so
  // switching threads and coming back does not refetch what we already have.
  const [olderById, setOlderById] = useState<Record<string, ChatMessageItem[]>>({});
  // Sends the server has not confirmed yet, across threads (a failed one stays
  // put when you switch away and back).
  const [pendingSends, setPendingSends] = useState<PendingSend[]>([]);
  const [cursorById, setCursorById] = useState<Record<string, string | null>>({});
  const [loadingOlder, setLoadingOlder] = useState(false);

  const isGroups = tab === 'groups';
  const term = search.trim();
  const debouncedSearch = useDebouncedValue(term, SEARCH_DEBOUNCE_MS);
  // The All tab sends neither filter and gets every thread the caller is in.
  const audience = tab === 'clinicians' || tab === 'patients' ? tab : undefined;

  // Groups are filtered by conversation type instead of audience: a group can
  // hold patients and clinicians at once, so "who is on the other end" does not
  // narrow it. `search` matches the group name server-side, same as for 1:1.
  const conversationsQuery = useChatConversationsList(
    {
      ...(isGroups
        ? { conversation_type: 'GROUP' as const }
        : audience
          ? { audience, conversation_type: 'DIRECT' as const }
          : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...chatFilterParams(filters),
    },
    // Safety net for a silently half-open socket: the hook pings but never
    // times out a missing pong, so a stale list would otherwise sit forever.
    // Previous rows stay on screen while a new tab/filter/search loads.
    { query: { refetchInterval: 60_000, placeholderData: keepPreviousData } },
  );

  // People the New Chat popover can start a thread with. Reuses the message
  // app's recipient directory — it lists the same Person records, so chat has
  // no separate endpoint for it.
  const contactSearchTerm = useDebouncedValue(contactSearch.trim(), SEARCH_DEBOUNCE_MS);
  const recipientsQuery = useMessageRecipientsList(
    { ...(audience ? { audience } : {}), ...(contactSearchTerm ? { search: contactSearchTerm } : {}) },
    { query: { enabled: Boolean(anchorEl) && !isGroups } },
  );

  const createConversationMutation = useChatConversationsCreate();

  // --- New Group -----------------------------------------------------------
  // A group can hold anyone who uses either portal — providers, staff and
  // patients — so the picker offers the whole directory.
  const [groupName, setGroupName] = useState('');
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  const [groupError, setGroupError] = useState<string | null>(null);
  const createGroupMutation = useChatGroupsCreate();

  const groupSearchTerm = useDebouncedValue(groupMemberSearch.trim(), SEARCH_DEBOUNCE_MS);
  const groupRecipientsQuery = useMessageRecipientsList(
    groupSearchTerm ? { search: groupSearchTerm } : {},
    { query: { enabled: Boolean(anchorEl) && isGroups } },
  );

  const groupContacts = useMemo(
    () =>
      (groupRecipientsQuery.data?.data ?? []).map(toGroupContact),
    [groupRecipientsQuery.data],
  );

  const apiChats = useMemo(
    () => (conversationsQuery.data?.data ?? []).map(toChatView),
    [conversationsQuery.data],
  );

  // Everyone is offered, including people you already talk to: picking one
  // reopens that thread (the create call returns it). Only yourself is left
  // out — the server refuses a chat with yourself.
  const contacts = useMemo(() => {
    const me = getSession()?.uuid;
    return (recipientsQuery.data?.data ?? [])
      .filter((row) => row.id !== me)
      .map((row) => ({ id: row.id, name: row.name, avatarUrl: row.avatar_url }));
  }, [recipientsQuery.data]);

  const visibleChats = apiChats;

  // Nothing opens on its own: the pane stays on "Select a conversation" until a
  // row is clicked. The selection survives leaving the list (marking a thread
  // read drops it from the Unread filter) — switching tabs clears it.
  const activeId = selectedId;

  // Detail carries the message page; the list response deliberately omits it.
  const detailQuery = useChatConversationsRetrieve(
    activeId ?? '',
    undefined,
    { query: { enabled: Boolean(activeId) } },
  );

  const sendMessageMutation = useChatMessagesCreate();
  const markReadMutation = useChatConversationsMarkRead();

  // The one place a thread gets marked read: whenever the open thread's detail
  // says there is something unread — however it got there (click, socket echo,
  // reconnect, the 60 s poll). Event-driven marking missed messages that
  // arrived while the thread socket was down. `has_urgent` too: a member added
  // after an urgent message has it flagged with nothing counted as unread.
  const openDetail = detailQuery.data?.data?.id === activeId ? detailQuery.data.data : undefined;
  //
  // Guarded per detail OBJECT, not per in-flight call (same as the patient
  // portal): `refetch()` cancels the fetch already running, so a read that
  // settled before its refetch landed still saw the stale detail and marked
  // again — an endless read / `message.read` / refetch loop while a thread was
  // open. Structural sharing keeps an unchanged response the same object.
  const needsRead = Boolean(openDetail && (openDetail.unread_count > 0 || openDetail.has_urgent));
  const markedRef = useRef<unknown>(null);
  useEffect(() => {
    if (!activeId || !needsRead || markedRef.current === openDetail) return;
    markedRef.current = openDetail;
    markReadMutation.mutate(
      { uuid: activeId, data: {} },
      {
        onSettled: () => {
          // Badge and bell on the row — and every other conversation list (the
          // dashboard's Messages card), which no socket event updates for the reader.
          void queryClient.invalidateQueries({ queryKey: getChatConversationsListQueryKey() });
          void detailQuery.refetch();
        },
      },
    );
  }, [activeId, needsRead, openDetail, markReadMutation, queryClient, detailQuery]);

  // The drawer needs participants, created_by and is_owner — only the detail
  // response carries them, and only for the conversation actually open.
  const groupDetail =
    detailQuery.data?.data?.id === activeId ? detailQuery.data?.data : undefined;
  // Gate the members panel on the open thread, not the tab: the All tab shows groups too.
  const activeIsGroup = groupDetail?.conversation_type === 'GROUP';

  // --- Members drawer ------------------------------------------------------
  // Group management is creator-only server-side; `is_owner` on the detail is
  // what decides whether the drawer offers the actions at all.
  const [membersOpen, setMembersOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [pendingRemove, setPendingRemove] = useState<ApiParticipant | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);

  const renameGroupMutation = useChatGroupsUpdate();
  const deleteGroupMutation = useChatGroupsDestroy();
  const addMembersMutation = useChatGroupsMembersAdd();
  const removeMemberMutation = useChatGroupsMembersRemove();

  const memberSearchTerm = useDebouncedValue(memberSearch.trim(), SEARCH_DEBOUNCE_MS);
  // The whole directory, same as New Group.
  const memberCandidatesQuery = useMessageRecipientsList(
    memberSearchTerm ? { search: memberSearchTerm } : {},
    { query: { enabled: membersOpen } },
  );

  const memberCandidates = useMemo(
    () =>
      (memberCandidatesQuery.data?.data ?? []).map(toGroupContact),
    [memberCandidatesQuery.data],
  );

  const selected = useMemo<ChatConversationView | null>(() => {
    if (!activeId) return null;
    const summary = apiChats.find((chat) => chat.id === activeId) ?? null;
    const detail = detailQuery.data?.data;
    // Keep the list row visible while the thread loads, rather than blanking out.
    // The detail alone is enough once loaded, so a thread that has left the
    // filtered list stays open.
    if (!detail || detail.id !== activeId) return summary;
    const older = olderById[activeId] ?? [];
    const loaded = new Set(detail.messages.map((message) => message.id));
    const pending = pendingSends.filter(
      (send) => send.conversationId === activeId && !(send.serverId && loaded.has(send.serverId)),
    );
    return {
      ...toChatView(detail),
      messages: [...older, ...detail.messages.map(toMessageItem), ...pending.map(toPendingItem)],
    };
  }, [activeId, apiChats, detailQuery.data, olderById, pendingSends]);

  // `has_more` on the detail response covers the first page; after that the
  // cursor tells us whether another page exists. `undefined` means untouched.
  const hasMoreHistory = activeId
    ? cursorById[activeId] !== null &&
      (cursorById[activeId] !== undefined || Boolean(detailQuery.data?.data.has_more))
    : false;

  /** Page one screen of older messages in above what is already loaded. */
  const handleLoadOlder = useCallback(async () => {
    if (!activeId || loadingOlder || !hasMoreHistory) return;
    const detail = detailQuery.data?.data;
    // First page back starts from the oldest message currently on screen.
    const before =
      cursorById[activeId] ??
      (olderById[activeId]?.[0]?.id || detail?.messages[0]?.id);
    if (!before) return;

    setLoadingOlder(true);
    try {
      const page = await chatMessagesList(activeId, { before });
      setOlderById((current) => ({
        ...current,
        [activeId]: [...page.data.results.map(toMessageItem), ...(current[activeId] ?? [])],
      }));
      setCursorById((current) => ({
        ...current,
        [activeId]: page.data.has_more ? page.data.next_before : null,
      }));
    } finally {
      setLoadingOlder(false);
    }
  }, [activeId, loadingOlder, hasMoreHistory, detailQuery.data, cursorById, olderById]);

  const setTab = useCallback((next: ChatTab) => {
    setTabState(next);
    setSearch('');
    setSelectedId(null);
  }, []);

  // Opening a thread is just selecting it; the effect above marks it read once
  // its detail arrives.
  const handleSelect = useCallback((id: string) => setSelectedId(id), []);

  // Live updates. Sending stays on REST — it returns a definite success/failure
  // and carries the idempotency key; the socket delivers the echo to everyone,
  // including us.
  useChatSocket(
    activeId,
    useMemo(
      () => ({
        onMessage: (message) => {
          // Refetching the open thread is cheap and cannot drift (and marks it
          // read via the detail effect); the list needs the preview and badge.
          if (message.conversation_id === activeId) void detailQuery.refetch();
          void conversationsQuery.refetch();
        },
        // Receipts move the tick on the sender's bubbles: Delivered, then Read.
        onRead: (event) => {
          if (event.conversation_id === activeId) void detailQuery.refetch();
        },
        onDelivered: (event) => {
          if (event.conversation_id === activeId) void detailQuery.refetch();
        },
        onConversationUpdated: (event) => {
          void conversationsQuery.refetch();
          // A group rename or membership change lands here too, and the open
          // thread's header and members drawer read the detail, not the list.
          if (event.conversation_id === activeId) void detailQuery.refetch();
        },
        // A dropped socket missed everything sent while it was down. Without
        // this the gap is silent — and never reproduces locally.
        onReconnect: () => {
          // `refetch()` ignores `enabled: false`, so with no thread open it
          // would hit `/conversations//`.
          if (activeId) void detailQuery.refetch();
          void conversationsQuery.refetch();
        },
      }),
      [activeId, detailQuery, conversationsQuery],
    ),
  );

  // The bubble shows at once as Sending; a failed POST turns it Failed with a
  // Retry that re-posts the same `client_msg_id`, so a send that did land
  // (and only its response was lost) is not duplicated.
  const postMessage = useCallback(
    async (send: PendingSend) => {
      const update = (patch: Partial<PendingSend>) =>
        setPendingSends((current) => current.map((row) => (row.clientId === send.clientId ? { ...row, ...patch } : row)));
      try {
        // `mutateAsync`, not `mutate` callbacks: those fire for the last call
        // only, so a quick second send would strand the first as Sending.
        const response = await sendMessageMutation.mutateAsync({
          uuid: send.conversationId,
          data: { body: send.body, client_msg_id: send.clientId, is_urgent: send.urgent },
        });
        update({ serverId: response.data.id });
      } catch {
        update({ failed: true });
        return;
      }
      // Always, even with the socket up: the `message.new` echo usually
      // refetches too, but a late or lost echo left the sender as the one
      // person who could not see their own message. REST is the source of
      // truth; the duplicate GET is the price of never depending on realtime
      // for your own send.
      await Promise.all([detailQuery.refetch(), conversationsQuery.refetch()]);
      setPendingSends((current) => current.filter((row) => row.clientId !== send.clientId));
    },
    [sendMessageMutation, detailQuery, conversationsQuery],
  );

  const handleSend = useCallback(
    (text: string, urgent: boolean) => {
      const body = text.trim();
      if (!body || !activeId) return;
      const send: PendingSend = {
        clientId: clientMessageId(),
        conversationId: activeId,
        body,
        urgent,
        sentAt: new Date().toISOString(),
        failed: false,
      };
      setPendingSends((current) => [...current, send]);
      void postMessage(send);
    },
    [activeId, postMessage],
  );

  const handleRetry = useCallback(
    (clientId: string) => {
      const send = pendingSends.find((row) => row.clientId === clientId);
      if (!send) return;
      setPendingSends((current) => current.map((row) => (row.clientId === clientId ? { ...row, failed: false } : row)));
      void postMessage({ ...send, failed: false });
    },
    [pendingSends, postMessage],
  );

  const handleStartChat = useCallback(
    (contactId: string) => {
      createConversationMutation.mutate(
        { data: { recipient_id: contactId } },
        {
          onSuccess: async (response) => {
            setAnchorEl(null);
            setContactSearch('');
            // Existing thread or brand new — the API returns the same shape
            // either way, so just select whatever came back.
            setSelectedId(response.data.id);
            await conversationsQuery.refetch();
          },
        },
      );
    },
    [createConversationMutation, conversationsQuery],
  );

  // The chart route is `/patients/:uuid` on the Patient row, not the user.
  const handleOpenProfile = useCallback(() => {
    if (!selected?.patientUuid) return;
    navigate(`/patients/${selected.patientUuid}`);
  }, [navigate, selected]);

  const toggleGroupMember = useCallback((id: string) => {
    setGroupMemberIds((current) =>
      current.includes(id) ? current.filter((row) => row !== id) : [...current, id],
    );
  }, []);

  // Group changes confirm with the app's toast; failures stay inline in the drawer.
  const { showSuccess, snackbar } = useSnackbar();

  const handleCreateGroup = useCallback(() => {
    if (!groupName.trim() || groupMemberIds.length === 0) return;
    setGroupError(null);
    createGroupMutation.mutate(
      { data: { subject: groupName.trim(), member_ids: groupMemberIds } },
      {
        onSuccess: async (response) => {
          setAnchorEl(null);
          setGroupName('');
          setGroupMemberSearch('');
          setGroupMemberIds([]);
          setSelectedId(response.data.id);
          showSuccess('Group created successfully.');
          await conversationsQuery.refetch();
        },
        onError: (cause) => {
          // The API rejects a member the chosen type does not accept — surfacing
          // it beats a silently dead button.
          setGroupError(describeApiError(cause, 'Could not create the group.'));
        },
      },
    );
  }, [groupName, groupMemberIds, createGroupMutation, conversationsQuery, showSuccess]);

  /** Any group edit changes the list row (name, member count) and the thread. */
  const refreshGroup = useCallback(async () => {
    await Promise.all([conversationsQuery.refetch(), detailQuery.refetch()]);
  }, [conversationsQuery, detailQuery]);

  const manageFailed = useCallback((cause: unknown, fallback: string) => {
    setManageError(describeApiError(cause, fallback));
  }, []);

  const handleRenameGroup = useCallback(
    async (nextName: string) => {
      if (!activeId) return;
      setManageError(null);
      try {
        await renameGroupMutation.mutateAsync({ uuid: activeId, data: { subject: nextName } });
      } catch (cause) {
        manageFailed(cause, 'Could not rename the group.');
        // Rethrow so the drawer keeps the editor open with what was typed.
        throw cause;
      }
      showSuccess('Group name updated successfully.');
      void refreshGroup();
    },
    [activeId, renameGroupMutation, refreshGroup, manageFailed, showSuccess],
  );

  const handleAddMembers = useCallback(
    async (personIds: string[]) => {
      if (!activeId || personIds.length === 0) return;
      setManageError(null);
      try {
        await addMembersMutation.mutateAsync({ uuid: activeId, data: { member_ids: personIds } });
      } catch (cause) {
        manageFailed(cause, 'Could not add those members.');
        // Rethrow so the drawer keeps the selection — clearing it on a failure
        // would lose the picks with nothing to show for them.
        throw cause;
      }
      showSuccess(personIds.length === 1 ? 'Member added successfully.' : 'Members added successfully.');
      setMemberSearch('');
      await refreshGroup();
    },
    [activeId, addMembersMutation, refreshGroup, manageFailed, showSuccess],
  );

  const handleConfirmRemove = useCallback(() => {
    if (!activeId || !pendingRemove?.person?.uuid) return;
    setManageError(null);
    removeMemberMutation.mutate(
      { uuid: activeId, personUuid: pendingRemove.person.uuid },
      {
        onSuccess: () => {
          setPendingRemove(null);
          showSuccess('Member removed successfully.');
          void refreshGroup();
        },
        onError: (cause) => {
          setPendingRemove(null);
          manageFailed(cause, 'Could not remove that member.');
        },
      },
    );
  }, [activeId, pendingRemove, removeMemberMutation, refreshGroup, manageFailed, showSuccess]);

  const handleConfirmDeleteGroup = useCallback(() => {
    if (!activeId) return;
    setManageError(null);
    deleteGroupMutation.mutate(
      { uuid: activeId },
      {
        onSuccess: async () => {
          setConfirmDelete(false);
          setMembersOpen(false);
          showSuccess('Group deleted successfully.');
          // The open thread no longer exists — drop the selection before the
          // list refetches, or the pane tries to render a deleted conversation.
          setSelectedId(null);
          await conversationsQuery.refetch();
        },
        onError: (cause) => {
          setConfirmDelete(false);
          manageFailed(cause, 'Could not delete the group.');
        },
      },
    );
  }, [activeId, deleteGroupMutation, conversationsQuery, manageFailed, showSuccess]);

  const openMenu = (e: MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget);
  const closeMenu = () => {
    setAnchorEl(null);
    setContactSearch('');
    setGroupError(null);
  };

  const cardSx = {
    backgroundColor: palette.solid.white,
    border: `1px solid ${palette.neutral['10']}`,
    borderRadius: '12px',
    boxShadow: '0 2px 10px rgba(16, 24, 40, 0.06)',
    overflow: 'hidden',
    minHeight: 0,
  };

  // Under `md` the two cards become one screen each: the list, then the open
  // thread with a back arrow. `selected` (not `activeId`) drives it, so a
  // selection that no longer resolves to a row falls back to the list.
  const showThread = Boolean(selected);

  return (
    <Box sx={{ height: `calc(100dvh - ${NAVBAR_HEIGHT}px)`, display: 'flex', flexDirection: 'column', minHeight: 0, px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 3 }, ...HIDDEN_SCROLLBARS }}>
      {/* Page header (like other pages) */}
      <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
        <CommunicationSections value="chat" />
        {/* Phones: the tabs drop to their own full-width row under title + button. */}
        <Box sx={{ order: { xs: 1, sm: 0 }, flexBasis: { xs: '100%', sm: 'auto' }, overflowX: 'auto' }}>
          <PillTabs value={tab} ariaLabel="Chat audience" onChange={setTab} options={TABS} />
        </Box>
        <Box sx={{ ml: 'auto' }}>
          <PermissionGate
            permission={isGroups ? 'communications.create_group_chat' : tab === 'patients' ? 'communications.message_patients' : 'communications.send_message'}
          >
            <CustomButton variant="primary" icon={<AddIcon sx={{ fontSize: 19 }} />} onClick={openMenu}>
              {isGroups ? 'New Group' : 'New Chat'}
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      {/* Body: chat list card + conversation card, with a gap. `relative` so the
          members panel can sit inside it and match the cards' height exactly. */}
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', gap: 2, position: 'relative' }}>
        <Box sx={{ ...cardSx, width: { xs: '100%', md: 400 }, flexShrink: 0, display: { xs: showThread ? 'none' : 'block', md: 'block' } }}>
          <ChatList
            chats={visibleChats}
            selectedId={activeId}
            onSelect={handleSelect}
            search={search}
            searchPlaceholder={LIST_SEARCH_PLACEHOLDER[tab]}
            onSearchChange={setSearch}
            filter={filters}
            onFilterChange={toggleFilter}
            loading={conversationsQuery.isPending}
          />
        </Box>
        <Box sx={{ ...cardSx, flex: 1, minWidth: 0, display: { xs: showThread ? 'block' : 'none', md: 'block' } }}>
          <ChatConversation
            // Remount per conversation: the composer holds its draft in local
            // state, so without this the text typed in one thread follows you
            // into every other one.
            key={selected?.id ?? 'no-chat'}
            chat={selected}
            onSend={handleSend}
            onRetry={handleRetry}
            onBack={() => setSelectedId(null)}
            onOpenProfile={handleOpenProfile}
            onOpenMembers={activeIsGroup ? () => setMembersOpen(true) : undefined}
            onLoadOlder={handleLoadOlder}
            loadingOlder={loadingOlder}
            hasMoreHistory={hasMoreHistory}
            // `isLoading`, not `isPending`: with no thread open the detail query is disabled, and
            // a disabled query is pending forever — the empty pane would skeleton instead.
            loadingThread={detailQuery.isLoading}
          />
        </Box>

        {activeIsGroup && groupDetail && (
          <GroupMembersDrawer
            open={membersOpen}
            onClose={() => {
              setMembersOpen(false);
              setManageError(null);
            }}
            name={groupDetail.subject ?? 'Group'}
            members={[...groupDetail.participants]}
            createdBy={groupDetail.created_by}
            isOwner={groupDetail.is_owner}
            contacts={memberCandidates}
            contactSearch={memberSearch}
            onContactSearchChange={setMemberSearch}
            contactsLoading={memberCandidatesQuery.isLoading}
            onRename={handleRenameGroup}
            onAddMembers={handleAddMembers}
            onRemoveMember={setPendingRemove}
            onDeleteGroup={() => setConfirmDelete(true)}
            renaming={renameGroupMutation.isPending}
            adding={addMembersMutation.isPending}
            error={manageError}
          />
        )}
      </Box>

      {isGroups ? (
        <NewGroupPopover
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={closeMenu}
          name={groupName}
          onNameChange={setGroupName}
          search={groupMemberSearch}
          onSearchChange={setGroupMemberSearch}
          contacts={groupContacts}
          selectedIds={groupMemberIds}
          onToggleMember={toggleGroupMember}
          loading={groupRecipientsQuery.isLoading}
          onCreate={handleCreateGroup}
          creating={createGroupMutation.isPending}
          error={groupError}
        />
      ) : (
        <NewChatPopover
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={closeMenu}
          contacts={contacts}
          heading={tab === 'clinicians' ? 'Recent User' : tab === 'patients' ? 'Recent Patient' : 'Recent'}
          // The list follows the tab: All/Groups offer clinicians and patients alike.
          placeholder={tab === 'clinicians' ? 'Search User...' : tab === 'patients' ? 'Search Patient...' : 'Search Patient or User...'}
          search={contactSearch}
          onSearchChange={setContactSearch}
          loading={recipientsQuery.isLoading}
          onStartChat={handleStartChat}
          starting={createConversationMutation.isPending}
        />
      )}


      <ConfirmationPopUp
        open={Boolean(pendingRemove)}
        onClose={() => !removeMemberMutation.isPending && setPendingRemove(null)}
        onConfirm={handleConfirmRemove}
        loading={removeMemberMutation.isPending}
        destructive
        title="Remove Member?"
        confirmLabel="Remove"
        message={
          pendingRemove
            ? `Remove ${pendingRemove.person.name} from this group? They will stop receiving its messages.`
            : ''
        }
      />

      <ConfirmationPopUp
        open={confirmDelete}
        onClose={() => !deleteGroupMutation.isPending && setConfirmDelete(false)}
        onConfirm={handleConfirmDeleteGroup}
        loading={deleteGroupMutation.isPending}
        destructive
        title="Delete Group?"
        confirmLabel="Delete"
        message={`Delete "${groupDetail?.subject ?? 'this group'}"? Deleting a group cannot be undone.`}
      />

      {snackbar}
    </Box>
  );
}
