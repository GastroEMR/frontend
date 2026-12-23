import { Box, Skeleton } from '@mui/material';

/** What a `Suspense` boundary shows while a lazily loaded page's chunk arrives: a page-shaped skeleton. */
export function RouteFallback() {
  return (
    <Box sx={{ p: 2, minHeight: 240, height: '100%' }} aria-label="Loading" aria-busy="true">
      <Skeleton variant="text" width="30%" height={32} sx={{ mb: 2 }} />
      <Skeleton variant="rounded" height={48} sx={{ mb: 2 }} />
      <Skeleton variant="rounded" height={320} />
    </Box>
  );
}
