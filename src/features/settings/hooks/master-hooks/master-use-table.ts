import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import type { SortDirection, SortState } from '../../types';

/**
 * Shared table behaviour for the Master lists.
 *
 * The ICD-10 and CPT lists used to search, sort and paginate in the browser
 * against mock arrays; that work now belongs to the API
 * (`master-use-codes-table.ts`). What is left here is the behaviour that has no
 * server half — the default page size, and the rule for what a header click does
 * — shared by the server-backed lists and the still-local Data Import history.
 */

/** Rows per page a list opens on. Matches the paginator's own smallest step. */
export const DEFAULT_ROWS_PER_PAGE = 10;

/**
 * Advances a column's sort: unsorted -> ascending -> descending -> unsorted.
 * Clicking a different column starts that column at ascending.
 *
 * Generic over the key so every master list shares one cycle rather than each
 * re-deriving it.
 */
export function toggleSort<K extends string>(
  current: SortState<K> | null,
  key: K,
): SortState<K> | null {
  if (current?.key !== key) return { key, direction: 'asc' };
  if (current.direction === 'asc') return { key, direction: 'desc' };
  return null;
}

/** The Status dropdown on the entity tabs: `all`, or the API's `1` / `0`. */
export type EntityStatusFilter = 'all' | '1' | '0';

/** `?status=` for the dropdown value — omitted on "All". The API declares the
 *  column as the number it is, so the dropdown's `'1'`/`'0'` is sent as 1/0. */
export const statusParams = (statusFilter: EntityStatusFilter) =>
  statusFilter === 'all' ? undefined : { status: Number(statusFilter) as 0 | 1 };

/** `?is_favorite=true` for the Favourites button — omitted when it is off. */
export const favoriteParams = (favoritesOnly: boolean) =>
  favoritesOnly ? { is_favorite: true } : undefined;

/** The parameters every master list endpoint accepts. */
export interface ServerListParams {
  page: number;
  page_size: number;
  search?: string;
  ordering?: string;
  /** Any extra list filter a caller adds (`extraParams`), e.g. `payer`. */
  [param: string]: string | number | boolean | undefined;
}

/** The slice of a generated list query the table helper reads. */
export interface ServerListQuery<ApiRow> {
  data?: { data: { results?: ApiRow[]; count?: number } };
  isLoading: boolean;
  isError: boolean;
  /** True while the rows on screen are the previous query's (`keepPreviousData`). */
  isPlaceholderData?: boolean;
}

/**
 * Search, sort and paging state for a server-paginated master list, shared by
 * the five entity tabs. The same shape as `master-use-codes-table.ts` — see the
 * comments there for the page-anchor trick — plus a `fromApi` adapter so the
 * table components keep rendering the feature's own row types (`Payer`,
 * `Instrument`, …) with `id` carrying the API's `uuid`.
 *
 * `useList` is the generated SDK list hook itself — it runs on every render of
 * this hook, so the rules of hooks hold.
 */
export function useMasterServerTable<ApiRow, Row, Key extends string>(options: {
  search: string;
  /** Frontend sort key -> the API's `ordering` field name. */
  orderingFor: Record<Key, string>;
  fromApi: (row: ApiRow) => Row;
  /** Extra query params beyond search/sort/paging; changing them resets the page. */
  extraParams?: Record<string, string | number | boolean | undefined>;
  useList: (
    params: ServerListParams,
    options: { query: { placeholderData: typeof keepPreviousData } },
  ) => ServerListQuery<ApiRow>;
}) {
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);
  const [sort, setSort] = useState<SortState<Key> | null>(null);

  const debouncedSearch = useDebouncedValue(options.search.trim(), 300);

  const filterSignature = JSON.stringify({
    debouncedSearch,
    sort,
    rowsPerPage,
    extraParams: options.extraParams,
  });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const listParams: ServerListParams = {
    page: page + 1, // the API paginates from 1; the paginator counts from 0
    page_size: rowsPerPage,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(sort
      ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${options.orderingFor[sort.key]}` }
      : {}),
    ...options.extraParams,
  };
  const query = options.useList(listParams, { query: { placeholderData: keepPreviousData } });

  const visibleRows: Row[] = (query.data?.data.results ?? []).map(options.fromApi);
  const totalRows = query.data?.data.count ?? 0;

  const handleToggleSort = (key: Key) => {
    setSort((current) => toggleSort(current, key));
  };

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) => {
    setPageAnchor({ signature: filterSignature, index: next });
  };

  const handleRowsPerPageChange = (next: number) => {
    setRowsPerPage(next);
  };

  const directionFor = (key: Key): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  return {
    /** The exact params the list was asked with — a print or summary query reuses them. */
    listParams,
    visibleRows,
    totalRows,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    page,
    rowsPerPage,
    isLoading: query.isLoading,
    isStale: query.isPlaceholderData === true,
    isError: query.isError,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
  };
}
