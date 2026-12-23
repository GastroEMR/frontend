import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';

/**
 * Retry a failed read once — but never a 4xx. A 403 (the role), 404 or 400 will
 * answer the same way again, so retrying only doubles the request and delays
 * the hint the user sees.
 */
export const shouldRetry = (failureCount: number, error: unknown): boolean =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1;

/** Shared TanStack Query client for the app. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: shouldRetry,
    },
  },
});
