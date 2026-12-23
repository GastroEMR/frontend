import { useLayoutEffect, useRef } from 'react';
import { Box, CircularProgress, Skeleton, Typography } from '@mui/material';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import ChatHeader from './chat-header';
import ChatBubble from './chat-bubble';
import ChatComposer from './chat-composer';
import type { ChatConversation as ChatConversationType, ChatMessageItem } from '../data/chat-types';
import { DATE_FORMAT } from '../../../lib/formatters';

/** "Today" / "Yesterday" / "12 Aug 2026" for a day boundary. */
function dayLabel(at: Dayjs) {
  const today = dayjs().startOf('day');
  if (at.isSame(today, 'day')) return 'Today';
  if (at.isSame(today.subtract(1, 'day'), 'day')) return 'Yesterday';
  return at.format(DATE_FORMAT);
}

/**
 * Label to render above each message, keyed by index — only where the calendar
 * day changes. Messages with no `sentAt` (fixture data) get no separator rather
 * than a wrong one.
 */
function daySeparators(messages: ChatMessageItem[]): Record<number, string> {
  const labels: Record<number, string> = {};
  let previousDay: string | null = null;
  messages.forEach((message, index) => {
    if (!message.sentAt) return;
    const at = dayjs(message.sentAt);
    const day = at.format('YYYY-MM-DD');
    if (day !== previousDay) {
      labels[index] = dayLabel(at);
      previousDay = day;
    }
  });
  return labels;
}

/** Centered date separator between message groups. */
function DateSeparator({ label }: { label: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, my: 0.5 }}>
      <Box sx={{ flex: 1, height: '1px', backgroundColor: palette.neutral['10'] }} />
      <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{label}</Typography>
      <Box sx={{ flex: 1, height: '1px', backgroundColor: palette.neutral['10'] }} />
    </Box>
  );
}

interface ChatConversationProps {
  chat: ChatConversationType | null;
  onSend: (text: string, urgent: boolean) => void;
  /** Re-posts a Failed bubble (its id is the send's `client_msg_id`). */
  onRetry?: (messageId: string) => void;
  /** Returns to the list on phones, where the thread replaces it. */
  onBack?: () => void;
  /** Opens the patient's chart from the header link. */
  onOpenProfile?: () => void;
  /** Opens the members panel from the group header. */
  onOpenMembers?: () => void;
  /** Pages in older history when the reader reaches the top. */
  onLoadOlder?: () => void;
  /** True while an older page is in flight. */
  loadingOlder?: boolean;
  /** False once the whole thread is loaded, so the top stops fetching. */
  hasMoreHistory?: boolean;
  /** The detail is still on its way — the header shows from the list row, the thread as skeleton bubbles. */
  loadingThread?: boolean;
}

/** Alternating bubble shapes standing in for the thread while it loads. */
function ThreadSkeleton() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((index) => (
        <Box key={index} sx={{ display: 'flex', justifyContent: index % 2 ? 'flex-end' : 'flex-start' }}>
          <Skeleton variant="rounded" width={`${32 + (index % 3) * 12}%`} height={56} sx={{ borderRadius: '12px' }} />
        </Box>
      ))}
    </>
  );
}

/**
 * Right pane of the Chat page: the conversation header, the scrolling message
 * thread (with a date separator above the first message of each day) and
 * the composer. Empty state when nothing is selected.
 */
export default function ChatConversation({
  chat,
  onSend,
  onRetry,
  onBack,
  onOpenProfile,
  onOpenMembers,
  onLoadOlder,
  loadingOlder = false,
  hasMoreHistory = false,
  loadingThread = false,
}: ChatConversationProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Distance from the bottom, captured before older messages are prepended.
  // Restoring THAT (rather than scrollTop) keeps the reader on the same message
  // — prepending shifts everything down by the new content's height.
  const bottomOffsetRef = useRef<number | null>(null);
  const messageCount = chat?.messages.length ?? 0;

  // Pin to the newest message on open and after every send. Paging in older
  // history also changes the count, so that case is separated out — otherwise
  // scrolling up would throw the reader straight back to the bottom.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    if (bottomOffsetRef.current !== null) {
      node.scrollTop = node.scrollHeight - bottomOffsetRef.current;
      bottomOffsetRef.current = null;
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [chat?.id, messageCount]);

  const handleScroll = () => {
    const node = scrollRef.current;
    if (!node || !onLoadOlder || loadingOlder || !hasMoreHistory) return;
    if (node.scrollTop > 80) return;
    bottomOffsetRef.current = node.scrollHeight - node.scrollTop;
    onLoadOlder();
  };

  if (!chat) {
    // A thread was asked for (a `?thread=` link) but neither the list row nor its detail has landed yet.
    if (loadingThread) {
      return (
        <Box sx={{ height: '100%', overflow: 'hidden', px: { xs: 2, sm: 3 }, py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <ThreadSkeleton />
        </Box>
      );
    }
    return (
      <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>Select a conversation</Typography>
      </Box>
    );
  }

  const isGroup = chat.tab === 'groups';
  // A separator goes above the first message of each calendar day. The old
  // version hardcoded it before the final two messages, so it read "Today" over
  // messages from any date — and moved every time one arrived.
  const separators = daySeparators(chat.messages);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, height: '100%' }}>
      <ChatHeader chat={chat} onBack={onBack} onOpenProfile={onOpenProfile} onOpenMembers={onOpenMembers} />

      <Box
        ref={scrollRef}
        onScroll={handleScroll}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          px: { xs: 2, sm: 3 },
          py: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          // Grey chat surface (Figma #F7F7F7) — only the thread, not the header/composer.
          backgroundColor: '#F7F7F7',
        }}
      >
        {loadingOlder && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 1 }}>
            <CircularProgress size={18} />
          </Box>
        )}

        {loadingThread && chat.messages.length === 0 && <ThreadSkeleton />}

        {chat.messages.map((message, index) => (
          <Box key={message.id}>
            {separators[index] && (
              <Box sx={{ mb: 1.5 }}><DateSeparator label={separators[index]} /></Box>
            )}
            <ChatBubble
              message={message}
              isGroup={isGroup}
              onRetry={onRetry && message.status === 'FAILED' ? () => onRetry(message.id) : undefined}
            />
          </Box>
        ))}

      </Box>

      <ChatComposer onSend={onSend} />
    </Box>
  );
}
