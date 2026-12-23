import { useLayoutEffect, useRef } from 'react';
import { Box, CircularProgress, Skeleton, Typography } from '@mui/material';
import { ListEmptyState, UserAvatar } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { LogRow } from '../utils/thread-format';
import { nameParts } from '../utils/thread-format';
import MessageBubble from './message-bubble';
import MessageComposer from './message-composer';

interface ThreadPaneProps {
  selectedId: string | null;
  name: string;
  avatarUrl?: string;
  locked: boolean;
  rows: LogRow[];
  isLoading: boolean;
  isError: boolean;
  hasMore: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onSend: (text: string, urgent: boolean) => Promise<void>;
  sending: boolean;
}

function DaySeparator({ label }: { label: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 1.5 }}>
      <Box sx={{ flex: 1, borderTop: `1px solid ${palette.neutral['10']}` }} />
      <Typography sx={{ fontSize: 11, fontWeight: 600, color: palette.neutral['50'], whiteSpace: 'nowrap' }}>{label}</Typography>
      <Box sx={{ flex: 1, borderTop: `1px solid ${palette.neutral['10']}` }} />
    </Box>
  );
}

/** Four alternating bubbles, shaped like the thread they stand in for. */
function LogSkeleton() {
  return (
    <>
      {[0, 1, 2, 3].map((index) => (
        <Box key={index} sx={{ display: 'flex', justifyContent: index % 2 ? 'flex-end' : 'flex-start', mt: 1.5 }}>
          <Skeleton variant="rounded" width={`${40 + (index % 3) * 12}%`} height={48} sx={{ borderRadius: 2 }} />
        </Box>
      ))}
    </>
  );
}

/**
 * The right pane: who you are talking to, the scrolling log, the composer.
 * Pinned to the newest message on open and after every new one; scrolling to
 * the top pages older history in without losing the reader's place.
 */
export default function ThreadPane({
  selectedId,
  name,
  avatarUrl,
  locked,
  rows,
  isLoading,
  isError,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onSend,
  sending,
}: ThreadPaneProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Distance from the bottom, captured before older messages are prepended, so
  // restoring it keeps the reader on the same message.
  const bottomOffsetRef = useRef<number | null>(null);
  const rowCount = rows.length;

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    if (bottomOffsetRef.current !== null) {
      node.scrollTop = node.scrollHeight - bottomOffsetRef.current;
      bottomOffsetRef.current = null;
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [selectedId, rowCount]);

  const handleScroll = () => {
    const node = scrollRef.current;
    if (!node || loadingOlder || !hasMore || node.scrollTop > 80) return;
    bottomOffsetRef.current = node.scrollHeight - node.scrollTop;
    onLoadOlder();
  };

  if (!selectedId || isError) {
    return (
      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <ListEmptyState
          icon="chat_bubble"
          title="Select a conversation"
          text={isError ? "That conversation isn't available. Pick one from the list." : 'Choose a thread on the left, or start a new message.'}
        />
      </Box>
    );
  }

  const { firstName, lastName } = nameParts(name);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, borderBottom: `1px solid ${palette.neutral['10']}` }}>
        {isLoading ? (
          <>
            <Skeleton variant="circular" width={36} height={36} />
            <Skeleton width={140} height={20} />
          </>
        ) : (
          <>
            <UserAvatar src={avatarUrl} firstName={firstName} lastName={lastName} size={36} />
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary, m: 0 }} noWrap>
              {name}
            </Typography>
          </>
        )}
      </Box>

      <Box
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-label={`Conversation with ${name}`}
        aria-busy={isLoading}
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: { xs: 1.5, sm: 2.5 }, py: 1.5, backgroundColor: palette.neutral['05'] }}
      >
        {loadingOlder && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 1 }}>
            <CircularProgress size={18} />
          </Box>
        )}
        {isLoading ? (
          <LogSkeleton />
        ) : rows.length === 0 ? (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary, textAlign: 'center', py: 4 }}>
            No messages yet. Say hello.
          </Typography>
        ) : (
          rows.map((row) => (
            <Box key={row.message.id}>
              {row.day && <DaySeparator label={row.day} />}
              <MessageBubble message={row.message} run={row.run} />
            </Box>
          ))
        )}
      </Box>

      <MessageComposer onSend={onSend} disabled={locked || isLoading} sending={sending} />
    </Box>
  );
}
