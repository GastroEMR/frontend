import type { ReactNode } from 'react';
import { Box, Skeleton, type SxProps, type Theme } from '@mui/material';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { isPendingImage } from '../../../lib/pending-image';

/**
 * An image the API serves behind auth (a signature, a scanned document).
 * Fetched through the client so the bearer token rides along; a skeleton
 * holds the image's place until the bytes arrive, so the card does not jump. The bytes are cached by path, so pass
 * `version` whenever the same route can come to serve a different image.
 *
 * A `version` that is still a `blob:` preview (just picked, not yet saved),
 * or one given without a `path`, is a URL the browser can load itself and
 * is shown as-is — so a picker shows the same element before and after save.
 */
export default function AuthedImage({
  path,
  alt,
  sx,
  fallback = null,
  version,
}: {
  path?: string;
  alt: string;
  /** What the caller knows changes with the image (its bucket URL, a `signed_at`) — see `versionedPath`. */
  version?: string | null;
  sx?: SxProps<Theme>;
  /** Shown when the bytes cannot be fetched — the record outlived its object. */
  fallback?: ReactNode;
}) {
  const direct = version && (!path || isPendingImage(version)) ? version : null;
  const { url, error } = useObjectUrl(direct || !path ? null : versionedPath(path, version));
  if (direct) return <Box component="img" src={direct} alt={alt} sx={sx} />;
  if (error) return fallback;
  // Default size for callers that only cap it (maxHeight / maxWidth); their sx still wins.
  if (!url) return <Skeleton variant="rounded" aria-label={`Loading ${alt}`} sx={[{ width: 200, height: 70 }, ...(Array.isArray(sx) ? sx : [sx])]} />;
  return <Box component="img" src={url} alt={alt} sx={sx} />;
}
