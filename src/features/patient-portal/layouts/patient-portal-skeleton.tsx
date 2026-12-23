import { Box, Skeleton } from '@mui/material';
import {
  bodySx,
  mainColumnSx,
  mainSx,
  shellSx,
  sidebarSx,
  topBarLogoSx,
  topBarSx,
  topBarToolsSx,
} from './patient-portal-layout-styles';

/**
 * The portal as it will look, in grey, while the first read after sign-in
 * (the patient's profile — the top bar's name and photo) is in flight. Same
 * frame and measurements as the real shell, so nothing jumps when it swaps in:
 * the logo is real, the sidebar rows and the dashboard's greeting and four
 * cards are placeholders.
 */
export default function PatientPortalSkeleton() {
  return (
    <Box sx={shellSx} aria-busy aria-label="Loading your portal">
      <Box sx={topBarSx}>
        <Box sx={topBarLogoSx}>
          <img src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" width={158} height={32} />
        </Box>
        <Box sx={topBarToolsSx}>
          <Skeleton variant="circular" width={32} height={32} />
          <Skeleton variant="circular" width={32} height={32} />
        </Box>
      </Box>
      <Box sx={bodySx}>
        <Box component="nav" sx={sidebarSx(false)}>
          <Box sx={{ p: 2, display: 'grid', gap: 1.5 }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" height={36} sx={{ borderRadius: '8px' }} />
            ))}
          </Box>
        </Box>
        <Box sx={mainColumnSx}>
          <Box sx={mainSx}>
            <Skeleton variant="text" width={260} height={36} />
            <Skeleton variant="text" width={340} height={22} sx={{ mb: 2 }} />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} variant="rounded" height={200} sx={{ borderRadius: '12px' }} />
              ))}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
