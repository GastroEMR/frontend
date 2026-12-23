import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';

export interface SettingsStackedFieldProps {
  label: string;
  children?: ReactNode;
}

/**
 * One label-over-value pair, as a narrow column reads.
 *
 * Stacked rather than the label/value columns `PracticeField` uses: in a 320px
 * summary column a fixed label column would leave a phone number wrapping across
 * two lines. An absent value renders a muted em dash, so a blank row reads as
 * "not recorded" rather than as a rendering fault.
 */
export default function SettingsStackedField({ label, children }: SettingsStackedFieldProps) {
  const isEmpty = children === undefined || children === null || children === '';

  return (
    <Box sx={{ mb: 1.75 }}>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary, lineHeight: 1.5 }}>
        {label}
      </Typography>
      <Box
        sx={{
          fontSize: 14,
          color: palette.text.primary,
          lineHeight: 1.6,
          wordBreak: 'break-word',
        }}
      >
        {isEmpty ? (
          <Box component="span" sx={{ color: palette.text.disabled }}>
            —
          </Box>
        ) : (
          children
        )}
      </Box>
    </Box>
  );
}
