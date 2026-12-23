import { keepPreviousData } from '@tanstack/react-query';
import { useComplicationsSummaryRetrieve } from '../../../sdk/complications';
import type { ComplicationsSummaryRetrieveParams } from '../../../sdk/schemas';
import type { ServerListParams } from '../../settings/hooks/master-hooks/master-use-table';

const PAGING = new Set(['page', 'page_size', 'ordering']);

/** The figures, under the table's exact search and filters minus its paging. */
export function useComplicationSummary(listParams: ServerListParams) {
  const scope = Object.fromEntries(Object.entries(listParams).filter(([key]) => !PAGING.has(key)));
  const query = useComplicationsSummaryRetrieve(
    scope as ComplicationsSummaryRetrieveParams,
    { query: { staleTime: 30_000, placeholderData: keepPreviousData } },
  );
  return { summary: query.data?.data, isLoading: query.isLoading };
}
