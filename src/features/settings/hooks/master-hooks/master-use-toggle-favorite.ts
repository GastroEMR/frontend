import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { describeApiError } from '../../../../lib/api-error';

/** What every master list page carries, and all this needs to flip a star. */
interface FavoriteRow {
  uuid: string;
  is_favorite?: boolean;
}

interface ToggleFavoriteInput {
  /** The list query this row is showing in — the cache to patch, then refetch. */
  listKey: QueryKey;
  uuid: string;
  isFavorite: boolean;
  /** How the row is named in the failure toast. */
  label: string;
  /** The entity's one-field PATCH. */
  patch: (body: { is_favorite: boolean }) => Promise<{ data: { message: string } }>;
}

/**
 * The star in a master row, flipped optimistically.
 *
 * The PATCH has always been one field, but the star only moved once the whole
 * paginated list had been re-fetched — two round trips before a checkbox
 * responded. The cached row is flipped first, so the star is instant; the
 * refetch then runs unawaited to pick up anything else that changed, and a
 * rejection puts the old list back.
 *
 * The toasts are the PAGE's — `useSnackbar` holds its state per call site, so
 * a second instance in here would raise messages onto a `snackbar` element
 * nobody renders.
 */
export function useToggleFavorite(
  showSuccess: (message: string) => void,
  showError: (message: string) => void,
) {
  const queryClient = useQueryClient();

  return async function toggleFavorite({ listKey, uuid, isFavorite, label, patch }: ToggleFavoriteInput) {
    const next = !isFavorite;
    const filter = { queryKey: listKey };
    const previous = queryClient.getQueriesData(filter);

    queryClient.setQueriesData<{ data: { results?: FavoriteRow[] } }>(filter, (cached) =>
      !cached?.data.results ? cached : {
        ...cached,
        data: {
          ...cached.data,
          results: cached.data.results.map((row) => (row.uuid === uuid ? { ...row, is_favorite: next } : row)),
        },
      },
    );

    try {
      const response = await patch({ is_favorite: next });
      showSuccess(response.data.message);
      void queryClient.invalidateQueries(filter);
    } catch (error) {
      previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
      showError(describeApiError(error, `${label} could not be updated.`));
    }
  };
}
