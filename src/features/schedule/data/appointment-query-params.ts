// Monday-first weeks. Imported here rather than relied upon from `main.tsx`:
// these range helpers are pure and unit-tested, so they must not depend on
// which module happened to load first.
import '../../../lib/dayjs';
import type { Dayjs } from '../../../lib/dayjs';
import type {
  SchedulingAppointmentsCalendarRetrieveParams,
  SchedulingAppointmentsListCareTypeItem,
  SchedulingAppointmentsListParams,
  SchedulingAppointmentsListVisitMode,
} from '../../../sdk/schemas';
import type { AppointmentCalendarView, AppointmentFilters } from '../types';
import { DATE_FORMAT } from '../../../lib/formatters';

/**
 * Turns the page's UI state (active date, view, filters, paging) into request
 * parameters for the scheduling endpoints. Pure, so the date-range rules —
 * which differ per view and are easy to get subtly wrong — are testable alone.
 */

const API_DATE = 'YYYY-MM-DD';

/** Only send filters the user actually set; the API repeats each uuid. */
function omitEmpty(filters: AppointmentFilters) {
  return {
    provider: filters.providers.length ? filters.providers : undefined,
    location: filters.locations.length ? filters.locations : undefined,
    status: filters.statuses.length ? filters.statuses : undefined,
    appointment_type: filters.appointmentTypes.length ? filters.appointmentTypes : undefined,
    care_type: filters.careTypes.length ? (filters.careTypes as SchedulingAppointmentsListCareTypeItem[]) : undefined,
    // The API takes one mode; both picked means no narrowing at all.
    visit_mode: filters.modes.length === 1 ? (filters.modes[0] as SchedulingAppointmentsListVisitMode) : undefined,
  };
}

/**
 * Inclusive date range covered by the active view, read in `timezone` (the
 * rail's pick, browser by default). The list follows the same period as the
 * calendar (design: Day / Week / Month drive both), and the month view covers
 * the whole 6-week grid so the edge cells are not empty.
 */
export function rangeFor(
  date: Dayjs,
  calendarView: AppointmentCalendarView,
  timezone: string,
): { date_from: string; date_to: string; timezone: string } {
  if (calendarView === 'day') {
    return { date_from: date.format(API_DATE), date_to: date.format(API_DATE), timezone };
  }
  if (calendarView === 'week') {
    const start = date.startOf('week'); // Monday (locale weekStart = 1)
    return { date_from: start.format(API_DATE), date_to: start.add(6, 'day').format(API_DATE), timezone };
  }
  const gridStart = date.startOf('month').startOf('week');
  const gridEnd = date.endOf('month').endOf('week');
  return { date_from: gridStart.format(API_DATE), date_to: gridEnd.format(API_DATE), timezone };
}

export interface ListParamsInput {
  date: Dayjs;
  calendarView: AppointmentCalendarView;
  filters: AppointmentFilters;
  page: number; // zero-based, as the table uses
  pageSize: number;
  search?: string;
}

/** Params for the paginated list — the selected period, soonest upcoming visit first, past ones last (KAN-2458). */
export function buildListParams({
  date,
  calendarView,
  filters,
  page,
  pageSize,
  search,
}: ListParamsInput): SchedulingAppointmentsListParams {
  return {
    ...rangeFor(date, calendarView, filters.timezone),
    ...omitEmpty(filters),
    search: search?.trim() || undefined,
    ordering: 'upcoming',
    page: page + 1, // the API pages from 1
    page_size: pageSize,
  };
}

export interface CalendarParamsInput {
  date: Dayjs;
  calendarView: AppointmentCalendarView;
  filters: AppointmentFilters;
  search?: string;
}

/** Params for the calendar (the visible grid's range). */
export function buildCalendarParams({
  date,
  calendarView,
  filters,
  search,
}: CalendarParamsInput): SchedulingAppointmentsCalendarRetrieveParams {
  return {
    ...rangeFor(date, calendarView, filters.timezone),
    ...omitEmpty(filters),
    search: search?.trim() || undefined,
  };
}

/** Label for the toolbar's period, per granularity. */
export function periodLabel(date: Dayjs, calendarView: AppointmentCalendarView): string {
  if (calendarView === 'day') return date.format(`dddd, ${DATE_FORMAT}`);
  if (calendarView === 'month') return date.format('MMMM YYYY');
  const start = date.startOf('week');
  const end = start.add(6, 'day');
  return `${start.format(DATE_FORMAT)} – ${end.format(DATE_FORMAT)}`;
}

/** Heading on the printed schedule — "08-03-2026 – 08-09-2026". */
export function printPeriodTitle(date: Dayjs, calendarView: AppointmentCalendarView): string {
  if (calendarView === 'day') return date.format(`ddd, ${DATE_FORMAT}`);
  return periodLabel(date, calendarView);
}
