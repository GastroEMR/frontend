import { Box, Typography } from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import DoneRoundedIcon from '@mui/icons-material/DoneRounded';
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { palette } from '../../../theme/palette';
import ContactAvatar from './contact-avatar';
import type { ChatMessageItem, ChatMessageStatus } from '../data/chat-types';

interface ChatBubbleProps {
  message: ChatMessageItem;
  /** Group chats show sender avatars, role tags and read receipts. */
  isGroup: boolean;
  /** Re-posts a Failed send; only passed for one. */
  onRetry?: () => void;
}

/**
 * The tick on your own bubble: clock while sending, one grey tick = Sent, two
 * grey = Delivered, two green = Read. `titleAccess` names it for screen readers
 * and as a hover tooltip.
 */
function StatusTick({ status }: { status: Exclude<ChatMessageStatus, 'FAILED'> }) {
  const sx = { fontSize: 14, color: status === 'READ' ? palette.primary.main : palette.neutral['40'] };
  if (status === 'SENDING') return <ScheduleRoundedIcon titleAccess="Sending" sx={{ ...sx, fontSize: 13 }} />;
  if (status === 'SENT') return <DoneRoundedIcon titleAccess="Sent" sx={sx} />;
  return <DoneAllRoundedIcon titleAccess={status === 'READ' ? 'Read' : 'Delivered'} sx={sx} />;
}

/**
 * A chat message: 1:1 chats show a plain bubble with the sender's name inside
 * it on incoming messages; group chats add the sender's avatar, an optional role
 * tag and a read receipt. Provider messages sit right in blue, others left in grey;
 * your own carry a status tick (Sending / Sent / Delivered / Read) or Failed + Retry.
 */
export default function ChatBubble({ message, isGroup, onRetry }: ChatBubbleProps) {
  const { outgoing, author, role, text, time, readCount, avatarName, avatarUrl, isUrgent, status } = message;
  const failed = outgoing && status === 'FAILED';
  const showName = isGroup || !outgoing;

  const bubble = (
    <Box sx={{ maxWidth: { xs: '85%', md: '70%' }, minWidth: 0 }}>
      <Box
        sx={{
          // Speech-bubble corners (Figma): squared on the sender's side.
          borderRadius: outgoing ? '10px 2px 10px 10px' : '2px 10px 10px 10px',
          px: 1.75,
          py: 1.25,
          backgroundColor: outgoing ? palette.primary['00'] : palette.solid.white,
          border: failed ? `1px solid ${palette.negative.main}` : outgoing ? 'none' : `1px solid ${palette.neutral['10']}`,
        }}
      >
        {/* Sender name inside the bubble, above the text — the patient portal's
            treatment, so a thread reads the same in both apps. */}
        {showName && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{author}</Typography>
            {isGroup && role && (
              <Typography sx={{ fontSize: 12, fontWeight: 500, color: palette.primary.main }}>
                {role}
              </Typography>
            )}
          </Box>
        )}
        <Typography sx={{ fontSize: 14, color: palette.text.primary, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
          {text}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.75, mt: 0.5 }}>
          {isUrgent && <NotificationsNoneOutlinedIcon sx={{ fontSize: 13, color: palette.negative.main }} />}
          {isGroup && typeof readCount === 'number' && !(outgoing && (status === 'SENDING' || failed)) && (
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
              <VisibilityOutlinedIcon sx={{ fontSize: 13, color: palette.neutral['40'] }} />
              <Typography sx={{ fontSize: 11, color: palette.neutral['40'] }}>{readCount}</Typography>
            </Box>
          )}
          <Typography sx={{ fontSize: 11, color: palette.neutral['40'] }}>{time}</Typography>
          {outgoing && status && status !== 'FAILED' && <StatusTick status={status} />}
          {failed && (
            <Box role="alert" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <ErrorOutlineRoundedIcon sx={{ fontSize: 14, color: palette.negative.main }} />
              <Typography sx={{ fontSize: 11, fontWeight: 500, color: palette.negative.main }}>Failed</Typography>
              {onRetry && (
                <Box
                  component="button"
                  type="button"
                  onClick={onRetry}
                  sx={{ border: 'none', background: 'none', p: 0, cursor: 'pointer', fontSize: 11, fontWeight: 600, color: palette.primary.main, textDecoration: 'underline' }}
                >
                  Retry
                </Box>
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );

  if (!isGroup) {
    return <Box sx={{ display: 'flex', justifyContent: outgoing ? 'flex-end' : 'flex-start' }}>{bubble}</Box>;
  }

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        justifyContent: outgoing ? 'flex-end' : 'flex-start',
      }}
    >
      {!outgoing && <ContactAvatar name={avatarName ?? author} src={avatarUrl} size={32} />}
      {bubble}
      {outgoing && <ContactAvatar name={avatarName ?? author} src={avatarUrl} size={32} />}
    </Box>
  );
}
