import { useState } from 'react';
import type { ChangeEvent } from 'react';
import dayjs from '../../../../lib/dayjs';
import { keepPreviousData } from '@tanstack/react-query';
import {
  getSettingsProviderPatientFlagsListQueryKey,
  useSettingsProviderPatientFlagsCreate,
  useSettingsProviderPatientFlagsDestroy,
  useSettingsProviderPatientFlagsList,
  useSettingsProviderPatientFlagsPartialUpdate,
} from '../../../../sdk/settings-provider-patient-flags';
import type { PatientFlag as ApiPatientFlag } from '../../../../sdk/schemas';
import { AVAILABILITY_ROWS_PER_PAGE } from '../../constants/appointment-constants/appointment-constants';
import { toggleSort } from '../master-hooks/master-use-table';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import type {
  PatientFlag,
  PatientFlagSortKey,
  SortDirection,
  SortState,
} from '../../types';

/** What the drawer hands back — everything the user gets to set. */
export type PatientFlagDraft = Pick<PatientFlag, 'name' | 'color' | 'description'>;

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<PatientFlagSortKey, string> = {
  name: 'name',
  createdDate: 'created_at',
  updatedDate: 'updated_at',
};

/**
 * One page big enough to be the whole list — see `useOtherFlagNames`.
 *
 * A practice keeps tens of flags, not thousands.
 */
const ALL_FLAGS_PAGE_SIZE = 200;

/**
 * Has this flag actually been edited since it was added?
 *
 * The API stamps `updated_at` on the insert as well as on every edit, so a flag
 * nobody has touched still carries one — and an Updated Date on a row that was
 * only ever created says an edit happened that did not.
 *
 * The two stamps land a fraction of a millisecond apart on a create, and no
 * edit can be made through the drawer in under a second.
 *
 * ponytail: a one-second window, because the row carries nothing else that
 * distinguishes the two. If the API ever grows an `updated_by` (the practice
 * models already have one), key off that instead and delete this.
 */
const wasEdited = (createdAt: string, updatedAt: string) =>
  dayjs(updatedAt).diff(dayjs(createdAt)) >= 1000;

/**
 * One API row -> the feature's own shape.
 *
 * The API stamps full timestamps; the table shows dates. Truncated here rather
 * than in the column, so sorting and display agree on what the value is.
 */
export const fromApiFlag = (row: ApiPatientFlag): PatientFlag => ({
  id: row.uuid,
  name: row.name,
  color: row.color,
  description: row.description ?? '',
  createdDate: dayjs(row.created_at).format('YYYY-MM-DD'),
  // Blank until somebody edits it — `formatDate` renders that as the table's
  // em dash, the same as every other empty cell in the app.
  updatedDate: wasEdited(row.created_at, row.updated_at)
    ? dayjs(row.updated_at).format('YYYY-MM-DD')
    : '',
});

/** Every flag write invalidates the same list. */
const useFlagMutation = <T,>(
  useGenerated: (options: { mutation: { onSuccess: () => void } }) => T,
) => useInvalidatingMutation(useGenerated, getSettingsProviderPatientFlagsListQueryKey());

/**
 * The practice's patient flags: the list, its paging, and the writes.
 *
 * Server-backed, so the totals under the table are real rather than the size of
 * whatever happens to be loaded. One shared list for every provider and staff
 * account; the API stamps who added each.
 */
export function usePatientFlags(query = '') {
  const [sort, setSort] = useState<SortState<PatientFlagSortKey> | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState(AVAILABILITY_ROWS_PER_PAGE);

  /*
   * Changing the search or the sort has to send the reader back to page 1 —
   * page 4 of a list that now has one is an empty table. Held as an anchor
   * rather than reset from an effect, so the right page is used on the same
   * render that changed the filter, with no flash of the wrong request.
   */
  const signature = JSON.stringify({ query, sort, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature, index: 0 });
  const page = pageAnchor.signature === signature ? pageAnchor.index : 0;

  const listQuery = useSettingsProviderPatientFlagsList(
    {
      page: page + 1, // the API paginates from 1; the paginator counts from 0
      page_size: rowsPerPage,
      ...(query ? { search: query } : {}),
      ...(sort
        ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${API_ORDERING[sort.key]}` }
        : {}),
    },
    { query: { placeholderData: keepPreviousData } },
  );

  const createFlag = useFlagMutation(useSettingsProviderPatientFlagsCreate);
  const updateFlag = useFlagMutation(useSettingsProviderPatientFlagsPartialUpdate);
  const deleteFlag = useFlagMutation(useSettingsProviderPatientFlagsDestroy);

  const listPage = listQuery.data?.data;

  const visibleRows = (listPage?.results ?? []).map(fromApiFlag);
  const totalRows = listPage?.count ?? 0;

  const handleToggleSort = (key: PatientFlagSortKey) =>
    setSort((current) => toggleSort(current, key));

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature, index: next });

  /** Direction for a column, or `null` when it isn't the sorted one. */
  const directionFor = (key: PatientFlagSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  /** Creates or updates, depending on whether an id is given. */
  const handleSubmit = async (draft: PatientFlagDraft, id: string | null) => {
    await (id
      ? updateFlag.mutateAsync({ uuid: id, data: draft })
      : createFlag.mutateAsync({ data: draft }));
  };

  /** Soft on the server: the flag is pinned to patient records. */
  const handleDelete = (id: string) => deleteFlag.mutateAsync({ uuid: id });

  return {
    visibleRows,
    totalRows,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    page,
    rowsPerPage,
    isLoading: listQuery.isLoading,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange: setRowsPerPage,
    handleSubmit,
    handleDelete,
  };
}

/**
 * Every *other* flag's name, for the drawer's duplicate check.
 *
 * Fetched whole rather than off the current page: the check has to be able to
 * say "that name is taken" about a flag on page three. The API is still the
 * authority — it answers with its own message if two are added at once — this
 * only saves the round trip in the common case.
 */
export function useOtherFlagNames(exceptId: string | undefined) {
  const query = useSettingsProviderPatientFlagsList({ page_size: ALL_FLAGS_PAGE_SIZE });
  return (query.data?.data.results ?? []).filter((row) => row.uuid !== exceptId).map((row) => row.name);
}
