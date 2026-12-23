import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useSettingsMasterCodesList } from '../../../../sdk/settings-master-codes';
import type { Code, CodeTypeEnum } from '../../../../sdk/schemas';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { DEFAULT_ROWS_PER_PAGE, statusParams, toggleSort, type EntityStatusFilter } from './master-use-table';
import type { RecordStatus, SortDirection, SortState } from '../../types';

/**
 * Columns the codes list can be ordered by. These are the API's field names,
 * not display labels — they go straight into `ordering`.
 */
export type CodeSortKey = 'code' | 'description' | 'category' | 'status';

/**
 * Search, sort, filter and paging for the CPT and ICD lists, served by
 * `/api/settings/master/codes/`.
 *
 * Everything is done by the API rather than in the browser: the endpoint is
 * paginated, so the client only ever holds one page and could not filter or sort
 * the rest of the set even if it wanted to.
 */
export function useMasterCodesTable(
  codeType: CodeTypeEnum,
  search: string,
  statusFilter: EntityStatusFilter = 'all',
  favoritesOnly = false,
) {
  const [pageSize, setPageSize] = useState(DEFAULT_ROWS_PER_PAGE);
  const [sort, setSort] = useState<SortState<CodeSortKey> | null>(null);

  // Typing filters a list; each keystroke should not be a request.
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  /*
   * Any change to what is being asked for has to send the user back to page 1 —
   * page 4 of an unfiltered list is meaningless once a search narrows it to six
   * rows, and asking the API for it returns a 404.
   *
   * Rather than resetting the page from an effect (which would render the stale
   * page once first, and trips the repo's `set-state-in-effect` rule), the page
   * index is stored next to the filters it was chosen under. If those no longer
   * match, the effective page is simply 0 — derived, never written.
   */
  const filterSignature = JSON.stringify({ debouncedSearch, sort, pageSize, statusFilter, favoritesOnly });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const query = useSettingsMasterCodesList(
    {
      code_type: codeType,
      // The API paginates from 1; the paginator component counts from 0.
      page: page + 1,
      page_size: pageSize,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...statusParams(statusFilter),
      ...(favoritesOnly ? { is_favorite: true } : {}),
      ...(sort ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${sort.key}` } : {}),
    },
    {
      query: {
        // Keeps the previous page on screen while the next one loads, so paging
        // and typing don't flash an empty table between every result.
        placeholderData: keepPreviousData,
      },
    },
  );

  const rows: Code[] = query.data?.data.results ?? [];
  const totalRows = query.data?.data.count ?? 0;
  const totalPages = Math.ceil(totalRows / pageSize);

  const handleToggleSort = (key: CodeSortKey) => {
    setSort((current) => toggleSort(current, key));
  };

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) => {
    setPageAnchor({ signature: filterSignature, index: next });
  };

  const handleRowsPerPageChange = (next: number) => {
    setPageSize(next);
  };

  /** Direction for a column, or `null` when it isn't the sorted one. */
  const directionFor = (key: CodeSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  return {
    rows,
    page,
    pageSize,
    totalRows,
    totalPages,
    /* First load only. `isFetching` stays true for background refetches, which
     * with `keepPreviousData` would swap a readable table for skeletons every
     * time the user typed a character. */
    isLoading: query.isLoading,
    isError: query.isError,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
  };
}

/** The API carries lifecycle as a flag; the status chip speaks in names. */
export const toRecordStatus = (code: Code): RecordStatus =>
  code.is_active ? 'active' : 'inactive';
