import { useState } from 'react';
import { Box, IconButton, InputBase } from '@mui/material';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import NotificationsActiveRoundedIcon from '@mui/icons-material/NotificationsActiveRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan } from '../../auth/hooks/use-permissions';

/**
 * Chat composer (Figma): a bordered message field with an urgent bell
 * and a Send button. Enter (without Shift) sends.
 */
export default function ChatComposer({ onSend }: { onSend: (text: string, urgent: boolean) => void }) {
  const [text, setText] = useState('');
  // Bell toggle: flags the next send as urgent, then clears itself.
  const [urgent, setUrgent] = useState(false);
  // Enter sends too, so the gate also has to stop the key, not just the button.
  const canSend = useCan('communications.send_message');

  const submit = () => {
    const body = text.trim();
    if (!body || !canSend) return;
    onSend(body, urgent);
    setText('');
    setUrgent(false);
  };

  return (
    <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'flex-end', gap: 1.5, px: { xs: 2, sm: 3 }, py: 2, borderTop: `1px solid ${palette.neutral['10']}` }}>
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 0.5,
          border: `1px solid ${palette.neutral['10']}`,
          borderRadius: '8px',
          px: 1.5,
          py: 0.5,
          backgroundColor: palette.solid.white,
        }}
      >
        <InputBase
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          multiline
          minRows={1}
          maxRows={5}
          placeholder="Type a message..."
          sx={{
            flex: 1,
            fontSize: 14,
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
            '& textarea': { resize: 'none', overflowY: 'auto', width: '100%' },
            '& textarea::placeholder': { color: palette.neutral['40'], opacity: 1 },
          }}
        />
        <PermissionGate permission="communications.mark_urgent">
          <IconButton
            size="small"
            aria-label={urgent ? 'Urgent — click to clear' : 'Mark as urgent'}
            aria-pressed={urgent}
            onClick={() => setUrgent((current) => !current)}
          >
            {urgent ? (
              <NotificationsActiveRoundedIcon sx={{ fontSize: 20, color: palette.negative.main }} />
            ) : (
              <NotificationsNoneOutlinedIcon sx={{ fontSize: 20, color: palette.text.secondary }} />
            )}
          </IconButton>
        </PermissionGate>
      </Box>
      <PermissionGate permission="communications.send_message">
        <CustomButton variant="primary" icon={<SendRoundedIcon sx={{ fontSize: 18 }} />} disabled={!text.trim()} onClick={submit}>
          Send
        </CustomButton>
      </PermissionGate>
    </Box>
  );
}
