import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useSettingsMasterImportsList } from '../../../../sdk/settings-master-imports';
import type { EntityEnum, ImportBatch, ImportStatusEnum } from '../../../../sdk/schemas';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { DEFAULT_ROWS_PER_PAGE, toggleSort } from './master-use-table';
import type { SortDirection, SortState } from '../../types';

/**
 * Columns the history can be ordered by. These are the API's field names, not
 * display labels — they go straight into `ordering`.
 */
export type ImportSortKey =
  | 'created_at'
  | 'entity'
  | 'file_name'
  | 'total_records'
  | 'status';

export type EntityFilter = 'all' | EntityEnum;
export type ImportStatusFilter = 'all' | ImportStatusEnum;

/**
 * Search, filter, sort and paging for the import history, served by
 * `/api/settings/master/imports/`.
 *
 * All of it is done by the API. Note the endpoint returns 400 rather than an
 * empty list for an unknown `entity` or `status`, so a filter bug surfaces as an
 * error instead of quietly looking like "no results" — which is why the values
 * sent here come from the generated enums rather than free strings.
 */
export function useMasterImportsTable(
  search: string,
  entityFilter: EntityFilter,
  statusFilter: ImportStatusFilter,
) {
  const [pageSize, setPageSize] = useState(DEFAULT_ROWS_PER_PAGE);
  // Newest first, matching the endpoint's own default.
  const [sort, setSort] = useState<SortState<ImportSortKey> | null>({
    key: 'created_at',
    direction: 'desc',
  });

  // Typing filters a list; each keystroke should not be a request.
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  /*
   * The page index is stored next to the filters it was chosen under. If those
   * no longer match, the effective page is 0 — derived, never written, so no
   * effect is needed to reset paging when a filter changes.
   */
  const filterSignature = JSON.stringify({
    debouncedSearch,
    entityFilter,
    statusFilter,
    sort,
    pageSize,
  });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const query = useSettingsMasterImportsList(
    {
      // The API paginates from 1; the paginator component counts from 0.
      page: page + 1,
      page_size: pageSize,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(entityFilter !== 'all' ? { entity: entityFilter } : {}),
      ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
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

  const rows: ImportBatch[] = query.data?.data.results ?? [];
  const totalRows = query.data?.data.count ?? 0;
  const totalPages = Math.ceil(totalRows / pageSize);

  const handleToggleSort = (key: ImportSortKey) => {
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
  const directionFor = (key: ImportSortKey): SortDirection | null =>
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
