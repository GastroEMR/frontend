import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import type { SvgIconComponent } from '@mui/icons-material';
import { palette } from '../../../theme/palette';

export interface ProfileSectionProps {
  title: string;
  /** The icon component, not an element — the section owns its sizing. */
  icon: SvgIconComponent;
  /** Optional trailing content in the header, e.g. a count or a status chip. */
  action?: ReactNode;
  children: ReactNode;
}

/** One titled card of the profile. The icon tile is what makes a long page scannable. */
export default function ProfileSection({ title, icon: Icon, action, children }: ProfileSectionProps) {
  return (
    <Box
      sx={{
        borderRadius: '12px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          px: { xs: 2, sm: 2.5 },
          py: 1.5,
          borderBottom: `1px solid ${palette.divider}`,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            flexShrink: 0,
            borderRadius: '8px',
            color: palette.primary.main,
            backgroundColor: palette.primary['00'],
          }}
        >
          <Icon sx={{ fontSize: 16 }} />
        </Box>

        <Typography
          component="h2"
          sx={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: palette.text.primary }}
        >
          {title}
        </Typography>

        {action}
      </Box>

      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>{children}</Box>
    </Box>
  );
}
