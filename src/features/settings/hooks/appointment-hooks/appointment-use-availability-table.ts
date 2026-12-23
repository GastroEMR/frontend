import { useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useSettingsAvailabilityProvidersList } from '../../../../sdk/settings-availability';
import type { ProviderAvailabilitySummary } from '../../../../sdk/schemas';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { AVAILABILITY_ROWS_PER_PAGE } from '../../constants/appointment-constants/appointment-constants';
import { toggleSort } from '../master-hooks/master-use-table';
import type {
  AvailabilitySortKey,
  ProviderAvailability,
  SortDirection,
  SortState,
} from '../../types';

/** One API row -> the feature's own shape. */
const fromApiSummary = (row: ProviderAvailabilitySummary): ProviderAvailability => ({
  id: row.uuid,
  name: row.name,
  availabilitySlots: row.availability_slot_count,
  blockDays: row.block_day_count,
  lastUpdatedOn: row.last_updated_at ?? '',
  updatedBy: row.last_updated_by,
});

/** Column key -> the `ordering` value the API sorts by. */
const ORDERING: Record<AvailabilitySortKey, string> = {
  name: 'name',
  lastUpdatedOn: 'last_updated',
};

/**
 * Every provider, unpaged, for the Filters panel's checkbox list.
 *
 * ponytail: page_size 200 — a practice has dozens of providers, not thousands.
 */
export function useAvailabilityRows() {
  // Active only (KAN-1733): an inactive or pending provider has no schedule to set.
  const query = useSettingsAvailabilityProvidersList({ page_size: 200, status: 'active' });

  const rows = useMemo(
    () => (query.data?.data.results ?? []).map(fromApiSummary),
    [query.data],
  );

  return { rows, isLoading: query.isLoading };
}

/** Selected provider ids; empty means every provider. The one filter the Filters button offers. */
export type ProviderFilter = string[];

export const EMPTY_PROVIDER_FILTER: ProviderFilter = [];

/**
 * The availability list, searched, filtered, sorted and paged by
 * `/api/settings/availability/providers/`.
 */
export function useAppointmentAvailabilityTable(query: string, providerFilter: ProviderFilter) {
  const [sort, setSort] = useState<SortState<AvailabilitySortKey> | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState(AVAILABILITY_ROWS_PER_PAGE);

  const debouncedSearch = useDebouncedValue(query.trim(), 300);

  /*
   * The page index is stored next to the filters it was chosen under. If those
   * no longer match, the effective page is 0 — derived, never written, so no
   * effect is needed to reset paging when a filter changes.
   */
  const filterSignature = JSON.stringify({ debouncedSearch, providerFilter, sort, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const list = useSettingsAvailabilityProvidersList(
    {
      status: 'active', // KAN-1733: inactive and pending providers are not listed
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(providerFilter.length ? { provider: providerFilter.join(',') } : {}),
      ...(sort ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${ORDERING[sort.key]}` } : {}),
      // The API paginates from 1; the paginator component counts from 0.
      page: page + 1,
      page_size: rowsPerPage,
    },
    {
      query: {
        // Keeps the previous page on screen while the next one loads, so paging
        // and typing don't flash an empty table between every result.
        placeholderData: keepPreviousData,
      },
    },
  );

  const visibleRows = (list.data?.data.results ?? []).map(fromApiSummary);
  const totalRows = list.data?.data.count ?? 0;

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) => {
    setPageAnchor({ signature: filterSignature, index: next });
  };

  /** Direction for a column, or `null` when it isn't the sorted one. */
  const directionFor = (key: AvailabilitySortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  return {
    rowsPerPage,
    visibleRows,
    totalRows,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    page,
    isLoading: list.isLoading,
    directionFor,
    handleToggleSort: (key: AvailabilitySortKey) => setSort((current) => toggleSort(current, key)),
    handlePageChange,
    handleRowsPerPageChange: setRowsPerPage,
  };
}
