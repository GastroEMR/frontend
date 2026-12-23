import { useQueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * Wraps a generated mutation so a success refreshes the list(s) it writes to.
 *
 * Every write makes every page/search/filter combination of its list stale,
 * and that is the whole of what they have in common. Written once so a new
 * mutation cannot be added that quietly forgets to invalidate. Accepts one
 * key or several — the leads screen refreshes both its list and its
 * open-count badge from one reject.
 */
export function useInvalidatingMutation<T>(
  useGenerated: (options: { mutation: { onSuccess: () => void } }) => T,
  listQueryKey: QueryKey | QueryKey[],
): T {
  const queryClient = useQueryClient();
  const keys = (
    Array.isArray(listQueryKey[0]) ? listQueryKey : [listQueryKey]
  ) as QueryKey[];

  return useGenerated({
    mutation: {
      onSuccess: () => {
        for (const queryKey of keys) {
          void queryClient.invalidateQueries({ queryKey });
        }
      },
    },
  });
}
