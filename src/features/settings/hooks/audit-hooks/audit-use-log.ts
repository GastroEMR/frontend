import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import dayjs, { type Dayjs } from '../../../../lib/dayjs';
import type { AutoCompleteOption } from '../../../../components/common/custom-auto-complete/custom-auto-complete';
import { useSettingsAuditLogsList } from '../../../../sdk/settings-audit';
import type { SettingsAuditLogsListParams } from '../../../../sdk/schemas';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import {
  AUDIT_RANGES,
  AUDIT_ROWS_PER_PAGE,
  type AuditRange,
} from '../../constants/audit-constants/audit-constants';
import { toggleSort } from '../master-hooks/master-use-table';
import type { AuditEntry, AuditSortKey, SortDirection, SortState } from '../../types';

/**
 * What the Filters panel narrows by.
 *
 * Each group is a list rather than a single value: "the reads and the exports"
 * is the ordinary way an audit gets narrowed. An empty list means no filter, so
 * the cleared state needs no separate "any" sentinel. `users` carries account
 * uuids. `range` is a preset, `custom`, or `''` (none picked: the API reads the last
 * year); the dates are `YYYY-MM-DD` or empty and are read only under `custom`. `patients` and `events` keep the picked options
 * whole (key + label) so a chip stays labelled after the search that found it is gone.
 */
export interface AuditFilters {
  categories: string[];
  outcomes: string[];
  users: string[];
  patients: AutoCompleteOption[];
  events: AutoCompleteOption[];
  range: AuditRange | '';
  dateFrom: string;
  dateTo: string;
}

export type AuditFilterGroup = 'categories' | 'outcomes' | 'users';

/** No range picked: the API still reads only the last year, so nothing is ever wider. */
export const EMPTY_AUDIT_FILTERS: AuditFilters = {
  categories: [],
  outcomes: [],
  users: [],
  patients: [],
  events: [],
  range: '',
  dateFrom: '',
  dateTo: '',
};

/** A preset counts once; Custom counts each date set. */
const rangeFilterCount = ({ range, dateFrom, dateTo }: AuditFilters): number => {
  if (range === 'custom') return (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);
  return range ? 1 : 0;
};

export const activeAuditFilterCount = (filters: AuditFilters): number =>
  filters.categories.length +
  filters.outcomes.length +
  filters.users.length +
  filters.patients.length +
  filters.events.length +
  rangeFilterCount(filters);

/** One year back, counting both ends: a year of whole days ending on `day`. */
export const yearBefore = (day: Dayjs): Dayjs => day.subtract(1, 'year').add(1, 'day');
export const yearAfter = (day: Dayjs): Dayjs => day.add(1, 'year').subtract(1, 'day');

/**
 * The From / To days (`YYYY-MM-DD`, empty when open) the range stands for: a preset
 * counts back from `today`, so "Today" stays today on a screen left open overnight.
 */
export function auditRangeDays(filters: AuditFilters, today: Dayjs = dayjs()): { dateFrom: string; dateTo: string } {
  if (!filters.range) return { dateFrom: '', dateTo: '' };
  const { span } = AUDIT_RANGES[filters.range];
  if (!span) return { dateFrom: filters.dateFrom, dateTo: filters.dateTo };
  return {
    dateFrom: today.subtract(span[0], span[1]).add(1, 'day').format('YYYY-MM-DD'),
    dateTo: today.format('YYYY-MM-DD'),
  };
}

/** Adds or removes one value from one group, without touching the others. */
export function toggleAuditFilter(
  filters: AuditFilters,
  group: AuditFilterGroup,
  value: string,
): AuditFilters {
  const current = filters[group];
  return {
    ...filters,
    [group]: current.includes(value)
      ? current.filter((entry) => entry !== value)
      : [...current, value],
  };
}

/**
 * The query string the list and the export share, so an export downloads
 * exactly what the table shows. Empty groups are left out — the API treats an
 * absent param as "no filter".
 */
export function auditListParams(
  search: string,
  filters: AuditFilters,
  today: Dayjs = dayjs(),
): SettingsAuditLogsListParams {
  const csv = (values: string[]) => (values.length ? values.join(',') : undefined);
  const { dateFrom, dateTo } = auditRangeDays(filters, today);
  return {
    ...(search ? { search } : {}),
    category: csv(filters.categories),
    outcome: csv(filters.outcomes),
    user: csv(filters.users),
    patient: csv(filters.patients.map((option) => option.key)),
    event: csv(filters.events.map((option) => option.key)),
    // The browser's own day bounds as instants: a bare date is a UTC day on the
    // server, which showed the wrong rows for anyone off UTC (KAN-1728).
    // Custom with no From: the API reads the year up to To (or now) on its own.
    ...(dateFrom ? { date_from: dayjs(dateFrom).startOf('day').toISOString() } : {}),
    ...(dateTo ? { date_to: dayjs(dateTo).endOf('day').toISOString() } : {}),
  };
}

/**
 * The audit log, filtered, sorted and paged by `/api/settings/audit/logs/`.
 *
 * Read-only by design: an audit trail nobody can edit is the only kind worth
 * keeping, so there is no create, update or delete here — only ways of finding
 * the row you came for.
 */
export function useAuditLog(search: string, filters: AuditFilters) {
  const [pageSize, setPageSize] = useState(AUDIT_ROWS_PER_PAGE);
  // No default: the endpoint is already newest-first, so `ordering` is only
  // sent once a column header is clicked.
  const [sort, setSort] = useState<SortState<AuditSortKey> | null>(null);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  /*
   * The page index is stored next to the filters it was chosen under. If those
   * no longer match, the effective page is 0 — derived, never written, so no
   * effect is needed to reset paging when a filter changes.
   */
  const filterSignature = JSON.stringify({ debouncedSearch, filters, sort, pageSize });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const query = useSettingsAuditLogsList(
    {
      ...auditListParams(debouncedSearch, filters),
      // The API paginates from 1; the paginator component counts from 0.
      page: page + 1,
      page_size: pageSize,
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

  const rows: AuditEntry[] = query.data?.data.results ?? [];
  const totalRows = query.data?.data.count ?? 0;

  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) => {
    setPageAnchor({ signature: filterSignature, index: next });
  };

  const directionFor = (key: AuditSortKey): SortDirection | null =>
    sort?.key === key ? sort.direction : null;

  return {
    rows,
    page,
    rowsPerPage: pageSize,
    totalRows,
    totalPages: Math.ceil(totalRows / pageSize),
    isLoading: query.isLoading,
    isError: query.isError,
    directionFor,
    handleToggleSort: (key: AuditSortKey) => setSort((current) => toggleSort(current, key)),
    handlePageChange,
    handleRowsPerPageChange: setPageSize,
  };
}
