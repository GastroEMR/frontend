import { Box, Skeleton } from '@mui/material';
import { CardSkeleton } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

const card = {
  borderRadius: '10px',
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.background.default,
};

/**
 * What the role page shows while the role and the permission catalog arrive.
 *
 * Mirrors the real page's frame — header row, then the rail / sections /
 * summary grid — so nothing jumps when the editor lands.
 */
export default function RolePageSkeleton() {
  return (
    <Box
      aria-busy
      aria-label="Loading role"
      sx={{
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      {/* Header: back arrow, title, role chip, then the toolbar buttons. */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 1.5, flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Skeleton variant="circular" width={32} height={32} />
          <Skeleton variant="text" width={220} height={28} />
          <Skeleton variant="rounded" width={72} height={24} />
        </Box>
        <Box sx={{ display: 'flex', gap: 1, ml: { md: 'auto' } }}>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} variant="rounded" width={88} height={32} />
          ))}
        </Box>
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            md: '240px minmax(0, 1fr)',
            lg: '240px minmax(0, 1fr) 280px',
          },
          gap: 2,
        }}
      >
        {/* LEFT — the module rail */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={40} />
          ))}
        </Box>

        {/* MIDDLE — the module heading and its permission sections */}
        <Box sx={{ minHeight: 0, overflow: 'hidden' }}>
          <Box sx={{ ...card, px: 2, py: 1.5, mb: 1.5 }}>
            <Skeleton variant="text" width="40%" height={24} />
          </Box>
          {[0, 1, 2].map((index) => (
            <CardSkeleton key={index} fields={4} />
          ))}
        </Box>

        {/* RIGHT — the summary pane and the save controls */}
        <Box sx={{ ...card, display: { xs: 'none', lg: 'flex' }, flexDirection: 'column', minHeight: 0, p: 2 }}>
          <Skeleton variant="text" width="50%" height={20} />
          <Skeleton variant="text" width="30%" height={36} />
          <Skeleton variant="rounded" height={6} sx={{ mt: 1 }} />
          <Box sx={{ flex: 1 }} />
          <Skeleton variant="rounded" height={40} sx={{ mb: 1 }} />
          <Skeleton variant="rounded" height={40} />
        </Box>
      </Box>
    </Box>
  );
}
