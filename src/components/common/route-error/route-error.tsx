import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { useRouteError } from 'react-router-dom';
import { isChunkLoadError, reloadForNewBuild } from '../../../lib/chunk-reload';
import { palette } from '../../../theme/palette';
import CustomButton from '../custom-buttons/custom-buttons';
import { RouteFallback } from '../skeletons/route-fallback';

/**
 * The router's error screen. `Suspense` only waits for a page's chunk; when the
 * chunk is gone (a deploy replaced it) the import fails and lands here — then
 * the page reloads onto the new build, showing the loading state meanwhile.
 * Anything else gets a plain message and a Reload button instead of the
 * router's default stack trace.
 */
export function RouteError() {
  const error = useRouteError();
  const chunk = isChunkLoadError(error);
  // Decided once: a reload already tried in the last minute falls through to the message.
  const [reloading] = useState(() => chunk && reloadForNewBuild());

  useEffect(() => {
    if (!chunk) console.error(error);
  }, [chunk, error]);

  if (reloading) return <RouteFallback />;
  return (
    <Box
      role="alert"
      sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5, p: 2, textAlign: 'center', backgroundColor: palette.solid.white }}
    >
      <Typography sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>
        {chunk ? 'A new version of the app is available' : 'Something went wrong'}
      </Typography>
      <Typography sx={{ fontSize: 14, color: palette.text.secondary, maxWidth: 420 }}>
        {chunk
          ? 'This page could not be loaded from the version you had open. Reload to continue.'
          : 'This page hit an unexpected error. Reload to try again; if it keeps happening, tell the support team.'}
      </Typography>
      <CustomButton size="md" onClick={() => window.location.reload()}>
        Reload
      </CustomButton>
    </Box>
  );
}
