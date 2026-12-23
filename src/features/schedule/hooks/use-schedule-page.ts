import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { keepPreviousData } from '@tanstack/react-query';
import {
  useSchedulingAppointmentsCalendarRetrieve,
  useSchedulingAppointmentsList,
} from '../../../sdk/scheduling-appointments';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { describeApiError } from '../../../lib/api-error';
import { buildCalendarParams, buildListParams, periodLabel } from '../data/appointment-query-params';
import {
  parseScheduleFilters, parseScheduleView, scheduleFiltersToParams, scheduleViewToParams, SEARCH_PARAM, type ScheduleViewState,
} from '../data/schedule-view-params';
import { countPicked } from '../constants/filter-options';
import { useLocationOptions, useProviderOptions } from '../data/use-schedule-options';
import { providerColor, type CalendarEvent } from '../components/schedule-calendar-types';
import type { CalendarResource } from '../components/schedule-calendar';
import type { AppointmentFilters } from '../types';

export const DEFAULT_ROWS_PER_PAGE = 10;

/**
 * Everything the Appointments tab needs behind one hook: the period, layout and
 * filters (kept in the URL so a refresh or a shared link lands on the same list),
 * the search, paging, and the two server queries — only the active
 * layout's query runs, and both share the period and the filters so list and
 * calendar never disagree (design).
 */
export function useSchedulePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { date, view, calendarView } = useMemo(() => parseScheduleView(searchParams), [searchParams]);

  const [search, setSearchText] = useState(() => searchParams.get(SEARCH_PARAM) ?? '');
  const setSearch = (next: string) => {
    setSearchText(next);
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (next) params.set(SEARCH_PARAM, next); else params.delete(SEARCH_PARAM);
      return params;
    }, { replace: true });
  };
  const searchTerm = useDebouncedValue(search.trim(), 300);
  const filters = useMemo(() => parseScheduleFilters(searchParams), [searchParams]);
  /** A day picked in the filter rail is applied with the filters as that one day (KAN-2031) — one URL write, so neither clobbers the other. */
  const setFilters = (next: AppointmentFilters, day?: Dayjs) => {
    const base = day ? scheduleViewToParams({ date: day.startOf('day'), view, calendarView: 'day' }, searchParams) : searchParams;
    setSearchParams(scheduleFiltersToParams(next, base), { replace: true });
  };
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  // Page-anchor trick (leads / settings tables): the page index only holds
  // while the inputs that produced it stand; any change derives it back to 0.
  const filterSignature = JSON.stringify({
    date: date.format('YYYY-MM-DD'), calendarView, searchTerm, filters, rowsPerPage,
  });
  const [pageAnchor, setPageAnchor] = useState({ signature: filterSignature, index: 0 });
  const page = pageAnchor.signature === filterSignature ? pageAnchor.index : 0;

  const updateView = (patch: Partial<ScheduleViewState>) =>
    setSearchParams(scheduleViewToParams({ date, view, calendarView, ...patch }, searchParams), { replace: true });

  const goToDate = (next: Dayjs) => updateView({ date: next.startOf('day') });

  const listQuery = useSchedulingAppointmentsList(
    buildListParams({ date, calendarView, filters, page, pageSize: rowsPerPage, search: searchTerm }),
    { query: { enabled: view === 'list', placeholderData: keepPreviousData } },
  );
  const calendarQuery = useSchedulingAppointmentsCalendarRetrieve(
    buildCalendarParams({ date, calendarView, filters, search: searchTerm }),
    { query: { enabled: view === 'calendar', placeholderData: keepPreviousData } },
  );

  const rows = listQuery.data?.data.results ?? [];
  const totalRows = listQuery.data?.data.count ?? 0;

  const locations = useLocationOptions();
  const providers = useProviderOptions();
  // The calendar kit wants Date objects; the API sends ISO strings.
  const events = useMemo<CalendarEvent[]>(() => {
    // The practice's provider list fixes each provider's colour, so it doesn't change with the period.
    const providerIds = providers.options.map((p) => p.value);
    return (calendarQuery.data?.data.results ?? []).map((a) => ({
      id: a.uuid,
      title: a.patient_name,
      start: new Date(a.start_datetime),
      end: new Date(a.end_datetime),
      status: a.status,
      mode: a.visit_mode,
      resourceId: a.provider,
      providerName: providers.options.find((p) => p.value === a.provider)?.label ?? '',
      providerColor: providerColor(a.provider, providerIds),
      locationName: locations.options.find((l) => l.value === a.location)?.label ?? '',
      cancellationReason: a.cancellation_reason,
      isInstant: a.is_instant,
      isDoubleBooked: a.is_double_booked,
    }));
  }, [calendarQuery.data, locations.options, providers.options]);

  // The providers with appointments in view, by name: the Day view's columns (KAN-1829 — not
  // every location, most of them empty) and the Week/Month colour legend (KAN-2085).
  const resources = useMemo<CalendarResource[]>(() => {
    const byId = new Map(events.map((e) => [e.resourceId, e]));
    return [...byId.values()]
      .map((e) => ({ id: e.resourceId, title: e.providerName || 'Provider', color: e.providerColor }))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [events]);

  const activeError = view === 'list' ? listQuery.error : calendarQuery.error;

  return {
    date,
    view,
    calendarView,
    periodLabel: periodLabel(date, calendarView),
    goToDate,
    /** Today as a day, whatever period was showing — a week or month that holds today is not "today" (KAN-1836). */
    goToToday: () => updateView({ date: dayjs().startOf('day'), calendarView: 'day' }),
    /** The period on screen holds today — the Today button reads as selected (KAN-2010). */
    isCurrentPeriod: date.isSame(dayjs(), calendarView),
    step: (direction: 1 | -1) => goToDate(date.add(direction, calendarView)),
    setView: (next: typeof view) => updateView({ view: next }),
    setCalendarView: (next: typeof calendarView) => updateView({ calendarView: next }),
    /** Open one day as a list — the "+N more" / "Just open this day" route. */
    openDay: (day: Dayjs) => updateView({ date: day.startOf('day'), calendarView: 'day', view: 'list' }),

    search,
    setSearch,
    searchTerm,
    filters,
    setFilters,
    isFiltered: countPicked(filters) > 0,
    activeFilterCount: countPicked(filters),

    rows,
    totalRows,
    events,
    resources,
    /** The provider list was refused: the calendar says so instead of naming nobody (KAN-2085). */
    providersDenied: Boolean(providers.denied),
    isLoading: view === 'list' ? listQuery.isPending : calendarQuery.isPending,
    errorMessage: activeError ? describeApiError(activeError, 'Could not load appointments.') : null,

    page,
    rowsPerPage,
    totalPages: Math.ceil(totalRows / rowsPerPage),
    handlePageChange: (_event: unknown, next: number) => setPageAnchor({ signature: filterSignature, index: next }),
    handleRowsPerPageChange: setRowsPerPage,
  };
}
