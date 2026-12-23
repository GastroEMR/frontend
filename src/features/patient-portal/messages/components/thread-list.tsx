import { Box, Chip, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomInput, ListEmptyState, MaterialSymbol, UserAvatar } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { PortalConversation } from '../../../../sdk/schemas';
import { nameParts, threadIdentity, whenLabel } from '../utils/thread-format';

interface ThreadListProps {
  threads: readonly PortalConversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  urgent: boolean;
  onToggleUrgent: () => void;
  unread: boolean;
  onToggleUnread: () => void;
  /** Urgent, Unread and the search off: the full list again. */
  onClearFilters: () => void;
  isLoading: boolean;
  isError: boolean;
}

/** The red bell a thread carries while an urgent message in it is unread (clears on read, as in the provider chat). */
function UrgentBell() {
  return (
    <Box component="span" title="Urgent" sx={{ display: 'inline-flex', flexShrink: 0 }}>
      <MaterialSymbol name="notifications" size={15} color={palette.negative.main} />
      <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>urgent</Box>
    </Box>
  );
}

interface ThreadItemProps {
  thread: PortalConversation;
  active: boolean;
  onSelect: () => void;
}

function ThreadRow({ thread, active, onSelect }: ThreadItemProps) {
  const { name, avatarUrl } = threadIdentity(thread);
  const { firstName, lastName } = nameParts(name);
  return (
    <Box
      component="button"
      type="button"
      aria-current={active ? 'true' : undefined}
      onClick={onSelect}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        width: '100%',
        textAlign: 'left',
        px: 2,
        py: 1.5,
        border: 0,
        borderLeft: `3px solid ${active ? palette.primary.main : 'transparent'}`,
        borderBottom: `1px solid ${palette.neutral['05']}`,
        backgroundColor: active ? palette.primary['00'] : palette.solid.white,
        cursor: 'pointer',
        fontFamily: 'inherit',
        '&:hover': { backgroundColor: active ? palette.primary['00'] : palette.neutral['05'] },
      }}
    >
      <UserAvatar src={avatarUrl} firstName={firstName} lastName={lastName} size={36} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
            {name}
          </Typography>
          {/* KAN-1793: only an unread urgent message marks the row, even under the Urgent filter — same as the care team's chat. */}
          {thread.has_urgent && <UrgentBell />}
          <Typography sx={{ fontSize: 12, color: palette.neutral['50'], whiteSpace: 'nowrap' }}>
            {whenLabel(thread.last_message_at)}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25 }}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 12, color: palette.text.secondary }}>
            {thread.last_message_preview ?? ''}
          </Typography>
          {thread.unread_count > 0 && (
            <Box
              component="span"
              sx={{
                minWidth: 20,
                height: 20,
                px: 0.75,
                borderRadius: 999,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 700,
                color: palette.solid.white,
                backgroundColor: palette.primary.main,
              }}
            >
              {thread.unread_count}
              <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                {' unread'}
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

function RowSkeleton() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5 }}>
      <Skeleton variant="circular" width={36} height={36} />
      <Box sx={{ flex: 1 }}>
        <Skeleton width="55%" height={18} />
        <Skeleton width="85%" height={14} />
      </Box>
    </Box>
  );
}

/**
 * The left pane: search, the Urgent / Unread chips under it (independent
 * toggles, always in view — the design), and one row per thread — a red bell on
 * the ones holding an unread urgent message. No role chip on rows: the
 * design's own note is that it "made the list shout".
 */
export default function ThreadList({
  threads,
  selectedId,
  onSelect,
  search,
  onSearchChange,
  urgent,
  onToggleUrgent,
  unread,
  onToggleUnread,
  onClearFilters,
  isLoading,
  isError,
}: ThreadListProps) {
  const filtered = urgent || unread || search.trim().length > 0;

  let body;
  if (isLoading) {
    body = [0, 1, 2, 3, 4, 5].map((index) => <RowSkeleton key={index} />);
  } else if (isError) {
    body = <ListEmptyState icon="chat_bubble" title="Couldn't load your messages" text="Check your connection and try again." />;
  } else if (threads.length === 0) {
    body = filtered ? (
      <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1, pb: 2 }}>
        <ListEmptyState
          icon="chat_bubble"
          title="No conversations match those filters."
          text={[urgent && 'Urgent shows conversations with an urgent message', unread && 'Unread shows ones with messages you have not read']
            .filter(Boolean).join('; ') || 'Try a different search.'}
        />
        <CustomButton variant="outline" size="sm" onClick={onClearFilters}>Clear filters</CustomButton>
      </Box>
    ) : (
      <ListEmptyState icon="chat_bubble" title="No messages yet" text="Start one with New Message." />
    );
  } else {
    body = threads.map((thread) => (
      <ThreadRow key={thread.id} thread={thread} active={thread.id === selectedId} onSelect={() => onSelect(thread.id)} />
    ));
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Box sx={{ p: 1.5, borderBottom: `1px solid ${palette.neutral['10']}`, display: 'grid', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CustomInput
              name="thread-search"
              placeholder="Search..."
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              hasStartSearchIcon
              bgWhite
            />
          </Box>
        </Box>
        {/* The design's two filters, always in view: each chip is a toggle, independent of the other. */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          {[
            { label: 'Urgent', pressed: urgent, onToggle: onToggleUrgent },
            { label: 'Unread', pressed: unread, onToggle: onToggleUnread },
          ].map(({ label, pressed, onToggle }) => (
            <Chip
              key={label}
              label={label}
              clickable
              role="button"
              aria-pressed={pressed}
              onClick={onToggle}
              sx={{
                height: 28,
                fontSize: 13,
                fontWeight: 500,
                color: pressed ? palette.primary.main : palette.text.secondary,
                backgroundColor: pressed ? palette.primary['00'] : palette.neutral['05'],
                border: `1px solid ${pressed ? palette.primary.main : 'transparent'}`,
                '&:hover': { backgroundColor: pressed ? palette.primary['00'] : palette.neutral['10'] },
              }}
            />
          ))}
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>{body}</Box>
    </Box>
  );
}
