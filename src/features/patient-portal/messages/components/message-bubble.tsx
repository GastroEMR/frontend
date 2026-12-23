import { Box, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { ChatMessage } from '../../../../sdk/schemas';

interface MessageBubbleProps {
  message: ChatMessage;
  /** Continues a run from the same sender: no name, tight gap. */
  run: boolean;
}

/**
 * One row of the log. The patient's own messages sit on the right in the
 * brand tint; the care team's on the left in white with the sender's name over
 * the first bubble of a run. Meta under the text: a red bell when urgent, the
 * time, and on the patient's own bubbles a seen tick.
 */
export default function MessageBubble({ message, run }: MessageBubbleProps) {
  const mine = message.is_mine;
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: mine ? 'flex-end' : 'flex-start',
        mt: run ? 0.5 : 1.5,
      }}
    >
      {!mine && !run && (
        <Typography sx={{ fontSize: 12, fontWeight: 600, color: palette.neutral['60'], mb: 0.5, px: 0.5 }}>
          {message.sender_name}
        </Typography>
      )}
      <Box
        sx={{
          maxWidth: 'min(34rem, 78%)',
          px: 1.5,
          py: 1,
          borderRadius: 2,
          backgroundColor: mine ? palette.primary['00'] : palette.solid.white,
          border: `1px solid ${mine ? palette.primary['20'] : palette.neutral['10']}`,
        }}
      >
        <Typography sx={{ fontSize: 14, color: palette.text.primary, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {message.body}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5, mt: 0.5 }}>
          {message.is_urgent && (
            <Box component="span" title="Marked urgent" sx={{ display: 'inline-flex' }}>
              <MaterialSymbol name="notifications" size={14} color={palette.negative.main} />
            </Box>
          )}
          <Typography component="time" dateTime={message.created_at} sx={{ fontSize: 11, color: palette.neutral['50'] }}>
            {dayjs(message.created_at).format('h:mm A')}
          </Typography>
          {mine && (
            <MaterialSymbol
              name={message.read_count > 0 ? 'done_all' : 'done'}
              size={14}
              color={message.read_count > 0 ? palette.primary.main : palette.neutral['40']}
            />
          )}
        </Box>
      </Box>
    </Box>
  );
}
