import { useState } from 'react';
import { leadSource, setRejected } from './use-screening';
import type { ChangeEvent } from 'react';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { keepPreviousData } from '@tanstack/react-query';
import {
  getLeadsListQueryKey,
  useLeadsList,
  useLeadsRejectCreate,
  useLeadsReopenCreate,
} from '../../../sdk/leads';
import type { Lead as ApiLead, LeadReject, LeadsListParams } from '../../../sdk/schemas';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import type {
  Lead,
  LeadFilters,
  LeadSortKey,
  LeadSortState,
  LeadTab,
  SortDirection,
} from '../types';

/** Rows per page a list opens on — matches the settings tables. */
export const DEFAULT_ROWS_PER_PAGE = 10;

export const EMPTY_LEAD_FILTERS: LeadFilters = {
  statuses: [],
  sources: [],
  date: '',
  from: null,
  to: null,
};

/** How many filters the panel button's badge should report. */
export function activeFilterCount(filters: LeadFilters): number {
  return filters.statuses.length + filters.sources.length + (filters.date ? 1 : 0);
}

/** unsorted -> asc -> desc -> unsorted; a new column starts at asc. */
export function toggleSort(
  current: LeadSortState | null,
  key: LeadSortKey,
): LeadSortState | null {
  if (current?.key !== key) return { key, direction: 'asc' };
  if (current.direction === 'asc') return { key, direction: 'desc' };
  return null;
}

/** Frontend sort key -> the API's `ordering` field name. */
const ORDERING_FOR: Record<LeadSortKey, string> = {
  name: 'first_name',
  submittedAt: 'created_at',
  status: 'status',
};

/**
 * The date presets resolved to absolute instants, browser-side: only the
 * browser knows the user's local "today", so the server is handed a dumb
 * `created_at` range and needs no timezone logic. `now` injectable for tests.
 */
export function dateRangeFor(
  filters: LeadFilters,
  now: Dayjs = dayjs(),
): Pick<LeadsListParams, 'date_from' | 'date_to'> {
  if (filters.date === 'today') {
    return {
      date_from: now.startOf('day').toISOString(),
      date_to: now.endOf('day').toISOString(),
    };
  }
  if (filters.date === '7' || filters.date === '30') {
    return {
      date_from: now.startOf('day').subtract(Number(filters.date), 'day').toISOString(),
    };
  }
  if (filters.date === 'custom') {
    return {
      ...(filters.from ? { date_from: dayjs(filters.from).startOf('day').toISOString() } : {}),
      ...(filters.to ? { date_to: dayjs(filters.to).endOf('day').toISOString() } : {}),
    };
  }
  return {};
}

/** The lifecycle blocks the schema can only type loosely. */
interface ApiLeadBlocks {
  rejection: { reason: string; note?: string; by: string; at: string } | null;
  conversion: { patient_uuid: string; patient_name: string; mrn: string; by: string; at: string } | null;
}

/** API row -> the feature's own shape. `id` carries the API's uuid. */
export function fromApi(row: ApiLead): Lead {
  const blocks = row as unknown as ApiLeadBlocks;
  return {
    id: row.uuid,
    firstName: row.first_name,
    lastName: row.last_name,
    dob: row.dob,
    phone: row.phone || null,
    email: row.email,
    source: leadSource(row.phone), // the API carries no source field yet
    submittedAt: row.created_at,
    status: row.status ?? 'new',
    rejection: blocks.rejection ?? undefined,
    conversion: blocks.conversion
      ? {
          patientUuid: blocks.conversion.patient_uuid,
          patientName: blocks.conversion.patient_name,
          mrn: blocks.conversion.mrn,
          by: blocks.conversion.by,
          at: blocks.conversion.at,
        }
      : undefined,
  };
}

const LEADS_QUERY_KEYS = [getLeadsListQueryKey()];

/**
 * Everything the Leads list needs behind one hook — now server-driven: search,
 * filters, sort and paging map onto `GET /api/leads/` query params (same
 * pattern as settings' `master-use-codes-table`), and reject/reopen call the
 * real transitions, invalidating the list and the open-count badge together.
 */
export function useLeadsTable(tab: LeadTab) {
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim(), 250);
  const [filters, setFilters] = useState<LeadFilters>(EMPTY_LEAD_FILTERS);
  const [sort, setSort] = useState<LeadSortState | null>(null);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  /*
   * Page-anchor trick (see settings' master-use-table): the page index is only
   * honoured while the filters that produced it stand; any change derives the
   * page back to 0 with no setState-in-effect.
   */
  const filterSignature = JSON.stringify({ tab, query, filters, sort, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  /** What narrows the list — the export sends the same, minus paging. */
  const filterParams = {
    tab,
    ...(query ? { search: query } : {}),
    ...(filters.statuses.length ? { status: filters.statuses.join(',') } : {}),
    ...dateRangeFor(filters),
    ...(sort
      ? { ordering: `${sort.direction === 'desc' ? '-' : ''}${ORDERING_FOR[sort.key]}` }
      : {}),
  } satisfies LeadsListParams;

  const listQuery = useLeadsList(
    {
      ...filterParams,
      page: page + 1, // the API paginates from 1; the paginator counts from 0
      page_size: rowsPerPage,
    },
    { query: { placeholderData: keepPreviousData } },
  );

  const pagedRows: Lead[] = (listQuery.data?.data.results ?? []).map(fromApi);
  const totalRows = listQuery.data?.data.count ?? 0;

  const rejectMutation = useInvalidatingMutation(useLeadsRejectCreate, LEADS_QUERY_KEYS);
  const reopenMutation = useInvalidatingMutation(useLeadsReopenCreate, LEADS_QUERY_KEYS);

  /** The screening agent has nothing left to confirm on a rejected lead. */
  const noteRejected = (id: string, rejected: boolean) => setRejected(pagedRows.find((lead) => lead.id === id)?.phone, rejected);

  const rejectLead = async (id: string, reason: string, note: string) => {
    // The dialog's options mirror the API enum; the cast bridges the string type.
    await rejectMutation.mutateAsync({
      uuid: id,
      data: { reason: reason as LeadReject['reason'], note },
    });
    noteRejected(id, true);
  };

  const reopenLead = async (id: string) => {
    const reopened = await reopenMutation.mutateAsync({ uuid: id });
    noteRejected(id, false);
    return reopened;
  };

  const handleToggleSort = (key: LeadSortKey) =>
    setSort((current) => toggleSort(current, key));

  const directionFor = (key: LeadSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature: filterSignature, index: next });

  return {
    /** The rows on screen — one server page, already adapted. */
    leads: pagedRows,
    pagedRows,
    totalRows,
    /** True while search or the filter panel narrows the list. */
    isFiltered: query.length > 0 || activeFilterCount(filters) > 0,
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    page,
    rowsPerPage,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    search,
    setSearch,
    filters,
    setFilters,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange: setRowsPerPage,
    rejectLead,
    reopenLead,
    filterParams,
  };
}
