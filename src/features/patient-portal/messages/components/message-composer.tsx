import { useState, type KeyboardEvent } from 'react';
import { Box, IconButton, InputBase } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

interface MessageComposerProps {
  onSend: (text: string, urgent: boolean) => Promise<void>;
  disabled?: boolean;
  sending: boolean;
}

/**
 * The bottom of the thread: a bordered field, a bell that flags the next
 * message urgent, the design's inert tools, and Send. Enter sends; Shift+Enter
 * breaks a line. The draft and the flag clear only after a successful send —
 * a failed one keeps the text so nothing typed is lost.
 */
export default function MessageComposer({ onSend, disabled = false, sending }: MessageComposerProps) {
  const [text, setText] = useState('');
  const [urgent, setUrgent] = useState(false);
  const canSend = text.trim().length > 0 && !disabled && !sending;

  const submit = async () => {
    if (!canSend) return;
    try {
      await onSend(text, urgent);
      setText('');
      setUrgent(false);
    } catch {
      // The hook already toasted; the draft stays.
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  };

  const toolSx = { width: 32, height: 32, color: palette.neutral['50'] };

  return (
    <Box sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5, borderTop: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 1,
          border: `1px solid ${palette.neutral['10']}`,
          borderRadius: 2,
          px: 1,
          py: 0.5,
          '&:focus-within': { borderColor: palette.primary.main },
        }}
      >
        <InputBase
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type a message..."
          disabled={disabled}
          multiline
          maxRows={4}
          inputProps={{ 'aria-label': 'Message' }}
          sx={{ flex: 1, minWidth: 0, fontSize: 14, px: 0.5, py: 0.75 }}
        />
        <IconButton
          aria-label="Mark as urgent"
          aria-pressed={urgent}
          onClick={() => setUrgent((value) => !value)}
          disabled={disabled}
          sx={toolSx}
        >
          <MaterialSymbol name="notifications" size={20} color={urgent ? palette.negative.main : undefined} />
        </IconButton>
        <Box sx={{ pb: 0.25 }}>
          <CustomButton variant="primary" size="sm" disabled={!canSend} loading={sending} onClick={() => void submit()} icon={<MaterialSymbol name="send" size={16} />}>
            Send
          </CustomButton>
        </Box>
      </Box>
    </Box>
  );
}
