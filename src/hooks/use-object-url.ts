import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetchBlob } from '../api/client';
import { describeApiError } from '../lib/api-error';

/**
 * The API path with the stored bucket URL folded in as `?v=`.
 *
 * The route is stable while the object behind it is swapped by every save, and
 * the bytes are cached by path — so the caller adds what it already holds
 * (the bucket URL, a `signed_at`) to make a replaced image a new cache entry.
 */
export const versionedPath = (path: string, version?: string | null) =>
  version ? `${path}?v=${encodeURIComponent(version)}` : path;

export const objectUrlKey = (path: string | null) => ['object-url', path] as const;

/**
 * A blob as an object URL, alive exactly as long as the mount that shows it.
 *
 * Created and revoked in the same effect, so a StrictMode remount (cleanup,
 * then mount again) mints a fresh URL instead of handing out a revoked one.
 */
export function useBlobUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is a browser-side handle whose lifetime must match the effect's
    if (!blob) { setUrl(null); return; }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => { setUrl(null); URL.revokeObjectURL(next); };
  }, [blob]);
  return url;
}

/**
 * An authenticated file as an object URL an `<img>`/`<iframe>` can show.
 *
 * A plain `src` cannot carry the bearer token, so the bytes come through the
 * API client and are handed to the browser as a blob. The blob is cached by
 * path, so a chart tab switch or a re-mount reuses it (the default `gcTime`
 * bounds the memory); the object URL is per-mount and revoked when it goes.
 * `null` path loads nothing.
 */
export function useObjectUrl(path: string | null, fallbackError = 'Could not load this file.') {
  const { data: blob, error: problem } = useQuery({
    queryKey: objectUrlKey(path),
    queryFn: () => apiFetchBlob(path!),
    staleTime: Infinity,
    enabled: !!path,
    retry: false,
  });
  const url = useBlobUrl(path ? blob : undefined);
  const error = problem ? describeApiError(problem, fallbackError) : null;

  return { url, error };
}
