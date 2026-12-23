import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useSettingsPracticeUsersList } from '../../../../sdk/settings-practice-users';
import type {
  SettingsPracticeUsersListStatus,
  SettingsPracticeUsersListType,
} from '../../../../sdk/schemas';
import { USER_ROWS_PER_PAGE } from '../../constants/practice-constants/user-constants';
import { toggleSort } from '../master-hooks/master-use-table';
import { fromApiUser } from './practice-use-providers';
import type { PracticeUserSortKey, SortDirection, SortState } from '../../types';

/**
 * The three filters the Filters panel offers.
 *
 * Each is a list rather than a single value: "show me the physicians *and* the
 * nurse practitioners" is the ordinary way a staff list gets narrowed, and a
 * one-of-many dropdown cannot express it. An empty list means no filter, so the
 * cleared state needs no separate "any" sentinel.
 */
export interface UserFilters {
  types: string[];
  statuses: string[];
  roles: string[];
  /** Last Login: signed in at least once, never, or '' for either. */
  lastLogin: '' | 'logged_in' | 'never';
}

/** The checkbox groups — the filters that are lists. */
export type UserFilterGroup = 'types' | 'statuses' | 'roles';

export const EMPTY_USER_FILTERS: UserFilters = { types: [], statuses: [], roles: [], lastLogin: '' };

/** How many values are actually narrowing the list, across every group. */
export const activeFilterCount = (filters: UserFilters): number =>
  filters.types.length + filters.statuses.length + filters.roles.length
  + (filters.lastLogin ? 1 : 0);

/** Adds or removes one value from one group, without touching the others. */
export function toggleFilterValue(
  filters: UserFilters,
  group: UserFilterGroup,
  value: string,
): UserFilters {
  const current = filters[group];
  return {
    ...filters,
    [group]: current.includes(value)
      ? current.filter((entry) => entry !== value)
      : [...current, value],
  };
}

/**
 * Frontend sort keys -> the API's `ordering` field names.
 *
 * Name orders by surname: the column reads as a directory, and "Aaron Zhu"
 * before "Zoe Adams" is not how anyone looks a colleague up.
 */
const API_ORDERING: Record<PracticeUserSortKey, string> = {
  name: 'last_name',
  type: 'type',
  // The Role column shows the access role, so it orders by that name.
  role: 'access_role',
  status: 'status',
  lastLoginAt: 'last_login',
};

/**
 * Owns the user list, its filters, paging and selection.
 *
 * Server-backed: search, filtering, ordering and paging are all the API's, so
 * the numbers under the table are the real totals rather than the size of
 * whatever happens to be loaded. The table takes `rows` as a prop and did not
 * change when this moved off the mock array.
 */
export function usePracticeUsers(query: string, filters: UserFilters) {
  const [sort, setSort] = useState<SortState<PracticeUserSortKey> | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState(USER_ROWS_PER_PAGE);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  /*
   * Changing a filter has to send the reader back to page 1 — page 6 of a list
   * that now has two pages is an empty table. Held as an anchor rather than
   * reset from an effect so the correct page is used on the same render that
   * changed the filter, with no flash of the wrong request.
   */
  const filterSignature = JSON.stringify({ query, filters, sort, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const listQuery = useSettingsPracticeUsersList(
    {
      page: page + 1, // the API paginates from 1; the paginator counts from 0
      page_size: rowsPerPage,
      ...(query ? { search: query } : {}),
      /*
        Comma-separated, because the Filters panel is multi-select. The schema
        types these as a single enum member — OpenAPI has no way to say "one of
        these, or several comma-separated" — so the joined value is asserted
        back. The endpoint splits and validates every part.
      */
      ...(filters.statuses.length > 0
        ? { status: filters.statuses.join(',') as SettingsPracticeUsersListStatus }
        : {}),
      ...(filters.types.length > 0
        ? { type: filters.types.join(',') as SettingsPracticeUsersListType }
        : {}),
      ...(filters.roles.length > 0 ? { access_role: filters.roles.join(',') } : {}),
      ...(filters.lastLogin ? { last_login: filters.lastLogin } : {}),
      ...(sort
        ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${API_ORDERING[sort.key]}` }
        : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );

  const visibleRows = (listQuery.data?.data.results ?? []).map(fromApiUser);
  const matchedRows = listQuery.data?.data.count ?? 0;
  const totalPages = Math.ceil(matchedRows / rowsPerPage);

  const handleToggleSort = (key: PracticeUserSortKey) => {
    setSort((current) => toggleSort(current, key));
  };

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature: filterSignature, index: next });

  const handleRowsPerPageChange = (next: number) => setRowsPerPage(next);

  /** Direction for a column, or `null` when it isn't the sorted one. */
  const directionFor = (key: PracticeUserSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  const toggleRowSelection = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /**
   * Selects or clears the rows *on this page*.
   *
   * Deliberately not the whole filtered set: the checkbox sits at the head of a
   * column the user can see, and having it silently take in a hundred rows two
   * pages away is how a bulk action goes wrong.
   */
  const togglePageSelection = () => {
    const pageIds = visibleRows.map((row) => row.id);
    const allSelected = pageIds.every((id) => selectedIds.has(id));

    setSelectedIds((current) => {
      const next = new Set(current);
      pageIds.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const pageIds = visibleRows.map((row) => row.id);

  return {
    visibleRows,
    matchedRows,
    totalPages,
    page,
    rowsPerPage,
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    selectedIds,
    selectedCount: selectedIds.size,
    isPageSelected: pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id)),
    // Drives the header checkbox's indeterminate dash — "some of this page",
    // which is a different state from none and from all.
    isPagePartiallySelected:
      pageIds.some((id) => selectedIds.has(id)) && !pageIds.every((id) => selectedIds.has(id)),
    toggleRowSelection,
    togglePageSelection,
    clearSelection,
    /*
     * Only the loaded page can be resolved to records: a selection survives
     * paging, but the rows two pages back are not in memory to act on. Every
     * bulk action below therefore works from what is on screen.
     */
    selectedUsers: visibleRows.filter((row) => selectedIds.has(row.id)),
  };
}
