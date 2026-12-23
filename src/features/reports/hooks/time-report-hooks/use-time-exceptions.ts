import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import type { TimeExceptionKindEnum, TimeExceptionPattern } from '../../../../sdk/schemas';
import { useSettingsPracticeUsersList } from '../../../../sdk/settings-practice-users';
import { PATTERN_COUNTS } from '../../constants/time-report-constants/time-report-constants';
import { useTimeclockExceptionsList, useTimeclockExceptionsPatternsList } from '../../../../sdk/timeclock';
import type { DateRange } from './time-report-math';
import { activeFilterCount, EMPTY_REPORT_FILTERS, type Employee, type ReportFilters } from './use-time-report';

/** The Time Report's filters plus the exception type (change request #39); all in the URL. */
export interface ExceptionFilters extends ReportFilters {
  kinds: TimeExceptionKindEnum[];
}

export const EMPTY_EXCEPTION_FILTERS: Partial<ExceptionFilters> = { ...EMPTY_REPORT_FILTERS, kinds: [] };

export const exceptionFilterCount = (filters: ExceptionFilters): number =>
  activeFilterCount(filters) + (filters.kinds.length ? 1 : 0);

/** The server's query for a filter set; `since` / `until` bound when the exception started. */
export const exceptionParams = (filters: ExceptionFilters, range: DateRange) => ({
  since: range.from.toISOString(),
  until: range.to.toISOString(),
  ...(filters.employee ? { user: filters.employee } : {}),
  ...(filters.kinds.length ? { kind: filters.kinds.join(',') } : {}),
});

/** Each pattern count summed across employees — the tiles above the table. */
export const countsByGroup = (rows: TimeExceptionPattern[]) =>
  PATTERN_COUNTS.map(({ key, label }) => ({ key, label, value: rows.reduce((sum, row) => sum + row[key], 0) }));

/** The Time Exceptions report: the review items a page at a time and the pattern counts (needs `reports.view_all_time`, server-checked). */
export function useTimeExceptions(filters: ExceptionFilters, range: DateRange) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const usersQuery = useSettingsPracticeUsersList({ page_size: 200, ordering: 'last_name' });
  const employees: Employee[] = (usersQuery.data?.data.results ?? []).map((user) => ({
    uuid: user.uuid,
    name: user.full_name || user.email,
    role: user.role,
  }));

  const base = exceptionParams(filters, range);
  const list = useTimeclockExceptionsList(
    { ...base, page: page + 1, page_size: pageSize },
    { query: { placeholderData: keepPreviousData } },
  );
  const patterns = useTimeclockExceptionsPatternsList(base);

  const total = list.data?.data.count ?? 0;
  return {
    employees,
    rows: list.data?.data.results ?? [],
    isLoading: list.isLoading,
    isError: list.isError,
    paging: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      onPageChange: (next: number) => setPage(next),
      onPageSizeChange: (size: number) => {
        setPageSize(size);
        setPage(0);
      },
      reset: () => setPage(0),
    },
    patterns: patterns.data?.data ?? [],
    patternsLoading: patterns.isLoading,
    counts: countsByGroup(patterns.data?.data ?? []),
  };
}
