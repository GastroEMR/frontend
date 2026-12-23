import { Box } from '@mui/material';
import type { StatusRef } from '../../../sdk/schemas';
import { statusStyle } from './schedule-calendar-types';

/**
 * The status master's colours on a pill — same look in the list, dialog and calendar,
 * and the same shape as the encounter Signed / Unsigned badge (bold 12px, one line).
 */
export default function StatusPill({ status }: { status: StatusRef }) {
  const style = statusStyle(status);
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex', alignItems: 'center', maxWidth: '100%',
        px: 1.25, py: 0.375, borderRadius: '999px', fontSize: 12, fontWeight: 600, lineHeight: 1.4, whiteSpace: 'nowrap',
        color: style.fg, backgroundColor: style.bg, border: `1px solid ${style.border}`,
      }}
    >
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{status.name}</Box>
    </Box>
  );
}
