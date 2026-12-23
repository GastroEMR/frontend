import type { ReactNode } from 'react';
import { Box, Typography, type SxProps, type Theme } from '@mui/material';
import { MaterialSymbol, type MaterialSymbolName } from '../../../components/common';
import { palette } from '../../../theme/palette';
import DashboardChip from './dashboard-chip';

interface DashboardCardProps {
  icon: MaterialSymbolName;
  title: string;
  count?: string;
  action?: ReactNode;
  /** Rendered between the head and the scrolling body (the schedule's day bar). */
  subhead?: ReactNode;
  children: ReactNode;
  sx?: SxProps<Theme>;
}

/** White card with an icon + title head and a body that scrolls on its own. */
export default function DashboardCard({ icon, title, count, action, subhead, children, sx }: DashboardCardProps) {
  return (
    <Box
      sx={[
        {
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          backgroundColor: palette.solid.white,
          border: `1px solid ${palette.neutral['10']}`,
          borderRadius: '12px',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, py: 2, borderBottom: `1px solid ${palette.neutral['10']}` }}>
        <Box
          sx={{
            display: 'inline-flex',
            p: 0.75,
            borderRadius: '8px',
            backgroundColor: palette.primary['00'],
            color: palette.primary.main,
          }}
        >
          <MaterialSymbol name={icon} size={20} />
        </Box>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: palette.neutral['80'] }}>
          {title}
        </Typography>
        {count && <DashboardChip>{count}</DashboardChip>}
        <Box sx={{ flex: 1 }} />
        {action}
      </Box>
      {subhead}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{children}</Box>
    </Box>
  );
}
