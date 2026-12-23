import { useMemo } from 'react';
import { useChatConversationsList } from '../../../sdk/chat';
import type { ChatConversation } from '../../../sdk/schemas';
import { conversationName, listTimestamp } from '../../communication';
import type { MessageThread } from '../types';

/** The card's query; the navbar socket invalidates exactly this key on `conversation.updated`. */
export const DASHBOARD_THREAD_PARAMS = { sort: 'unread' } as const;

const MESSAGES_LIMIT = 8;

export function toMessageThread(conversation: ChatConversation): MessageThread {
  return {
    id: conversation.id,
    name: conversationName(conversation),
    preview: conversation.last_message_preview ?? '',
    at: listTimestamp(conversation.last_message_at),
    unread: conversation.unread_count,
    urgent: conversation.has_urgent,
  };
}

/** The first few unread threads (read and empty ones stay in Chat) and the unread total. */
export function summariseThreads(conversations: ChatConversation[]) {
  return {
    threads: conversations.filter((c) => c.unread_count > 0).slice(0, MESSAGES_LIMIT).map(toMessageThread),
    unread: conversations.reduce((total, c) => total + c.unread_count, 0),
  };
}

/** My unread conversations, for the Messages card. */
export function useDashboardThreads(enabled: boolean) {
  // ponytail: the list is unpaginated; add a server limit if one account ever holds hundreds of threads
  const query = useChatConversationsList(DASHBOARD_THREAD_PARAMS, { query: { enabled, refetchInterval: 60_000 } });
  const summary = useMemo(() => summariseThreads(query.data?.data ?? []), [query.data]);
  return { ...summary, isLoading: enabled && query.isLoading };
}
