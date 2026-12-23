import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import { factRowSx } from './task-detail-panel-styles';

/** One label / value row of a drawer card (Details, Appointment). Empty shows a dash. */
export default function TaskFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={factRowSx}>
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{label}</Typography>
      <Box sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary, minWidth: 0, overflowWrap: 'anywhere', display: 'flex', alignItems: 'center', gap: 1 }}>
        {children ?? <Box component="span" sx={{ color: palette.text.disabled }}>—</Box>}
      </Box>
    </Box>
  );
}
