import { useQueries } from '@tanstack/react-query';
import type { Dayjs } from '../../../lib/dayjs';
import {
  getSchedulingAppointmentsListQueryOptions,
  useSchedulingAppointmentsList,
} from '../../../sdk/scheduling-appointments';
import type { SchedulingAppointmentsListParams } from '../../../sdk/schemas';
import { buildListParams } from '../data/appointment-query-params';
import type { AppointmentCalendarView, AppointmentFilters } from '../types';

/** The API's page-size ceiling (MasterDataPagination). */
const PAGE_SIZE = 200;

interface Input {
  date: Dayjs;
  calendarView: AppointmentCalendarView;
  filters: AppointmentFilters;
  searchTerm: string;
  enabled: boolean;
}

/**
 * Every appointment in the period, earliest first, for the printed schedule.
 * Paper has no pager: the screen's 10-row page must not become the printout, so
 * this reads page 1 for the count and then the rest of the pages alongside.
 */
export function useSchedulePrintRows({ date, calendarView, filters, searchTerm, enabled }: Input) {
  const params = (page: number): SchedulingAppointmentsListParams => ({
    ...buildListParams({ date, calendarView, filters, page, pageSize: PAGE_SIZE, search: searchTerm }),
    ordering: 'start_datetime',
  });

  const first = useSchedulingAppointmentsList(params(0), { query: { enabled } });
  const total = first.data?.data.count ?? 0;
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const rest = useQueries({
    queries: Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) =>
      getSchedulingAppointmentsListQueryOptions(params(i + 1), { query: { enabled } }),
    ),
  });

  return {
    rows: [first, ...rest].flatMap((q) => q.data?.data.results ?? []),
    total,
    ready: first.isSuccess && rest.every((q) => q.isSuccess),
    error: first.isError || rest.some((q) => q.isError),
  };
}
