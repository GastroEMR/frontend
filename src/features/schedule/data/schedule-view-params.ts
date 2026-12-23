// Monday-first weeks, matching appointment-query-params: these helpers are pure
// and unit-tested, so they must not depend on which module loaded first.
import '../../../lib/dayjs';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { emptyFilters } from '../constants/filter-options';
import type { AppointmentCalendarView, AppointmentFilters, AppointmentView } from '../types';

/**
 * The schedule's view state (which day, which view) as URL search parameters.
 *
 * The day used to live only in component state, so a refresh — or a session
 * timeout and sign-in, or following a link back — dropped the user onto today,
 * and no URL identified the day being viewed, so it could not be bookmarked or
 * sent to a colleague (AGC-4767). Keeping it in the URL is the same approach
 * the Prospects list already takes for its page and filters.
 *
 * Kept as pure functions rather than inline in the page so the parsing rules —
 * especially what happens to a malformed date — are testable on their own.
 */

export const DATE_PARAM = 'date';
export const VIEW_PARAM = 'view';
export const CALENDAR_VIEW_PARAM = 'calendar';
/** The search box, kept like the filters so a refresh keeps it (KAN-2030). */
export const SEARCH_PARAM = 'q';

/** ISO day, the one form that reads the same in every locale. */
const URL_DATE = 'YYYY-MM-DD';
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strict YYYY-MM-DD, or null. Shape-checked before parsing and round-tripped
 * after, so `banana`, `06/09/2026` and `2026-02-30` are all rejected rather
 * than coerced into some neighbouring day — a schedule silently showing the
 * wrong day would be worse than the bug this replaces. Deliberately done with
 * a regex instead of dayjs's customParseFormat plugin: the plugin would have
 * to be registered app-wide for one screen's benefit.
 */
function parseIsoDay(raw: string | null): Dayjs | null {
  if (!raw || !ISO_DAY.test(raw)) return null;
  const parsed = dayjs(raw);
  if (!parsed.isValid() || parsed.format(URL_DATE) !== raw) return null;
  return parsed;
}

export const DEFAULT_VIEW: AppointmentView = 'list';
/** The list opens on the current day (KAN-747 AC2). */
export const DEFAULT_CALENDAR_VIEW: AppointmentCalendarView = 'day';

const VIEWS: readonly AppointmentView[] = ['list', 'calendar'];
const CALENDAR_VIEWS: readonly AppointmentCalendarView[] = ['day', 'week', 'month'];

export interface ScheduleViewState {
  date: Dayjs;
  view: AppointmentView;
  calendarView: AppointmentCalendarView;
}

/**
 * Read the view state out of the URL, falling back to today's list view for
 * anything absent or malformed.
 */
export function parseScheduleView(params: URLSearchParams, today: Dayjs = dayjs()): ScheduleViewState {
  const parsed = parseIsoDay(params.get(DATE_PARAM));

  const rawView = params.get(VIEW_PARAM) as AppointmentView | null;
  const rawCalendarView = params.get(CALENDAR_VIEW_PARAM) as AppointmentCalendarView | null;

  return {
    // startOf('day') so the value never carries a time component the header
    // would have to ignore; every consumer treats this as a calendar day.
    date: (parsed ?? today).startOf('day'),
    view: rawView && VIEWS.includes(rawView) ? rawView : DEFAULT_VIEW,
    calendarView:
      rawCalendarView && CALENDAR_VIEWS.includes(rawCalendarView)
        ? rawCalendarView
        : DEFAULT_CALENDAR_VIEW,
  };
}

/**
 * Write the view state back onto the existing parameters, leaving any parameter
 * this module does not own untouched.
 *
 * The date is always written — an absolute day is the point of the URL, so a
 * link shared on Saturday must still open Saturday when it is read on Sunday.
 * The two view parameters are omitted at their defaults to keep the common URL
 * short.
 */
export function scheduleViewToParams(
  state: ScheduleViewState,
  current: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(current);

  params.set(DATE_PARAM, state.date.format(URL_DATE));

  if (state.view === DEFAULT_VIEW) params.delete(VIEW_PARAM);
  else params.set(VIEW_PARAM, state.view);

  if (state.calendarView === DEFAULT_CALENDAR_VIEW) params.delete(CALENDAR_VIEW_PARAM);
  else params.set(CALENDAR_VIEW_PARAM, state.calendarView);

  return params;
}

/**
 * The applied filters, kept in the URL like the day and view so a refresh or a
 * shared link reopens the same list. One parameter per value
 * (`?loc=a&loc=b`), so a value holding a comma cannot split. The
 * time zone stays out: it is always the browser's own.
 *
 * Never `location`: the static host serving the app (a storage bucket) takes
 * `?location=` as one of its own API queries and answers 400 before the app
 * loads, so a refresh with a Location filter broke the page (KAN-1832).
 */
const FILTER_PARAMS = {
  providers: 'provider',
  locations: 'loc',
  appointmentTypes: 'type',
  careTypes: 'care',
  statuses: 'status',
  modes: 'mode',
} as const satisfies Record<Exclude<keyof AppointmentFilters, 'timezone'>, string>;

export function parseScheduleFilters(params: URLSearchParams): AppointmentFilters {
  const filters = { ...emptyFilters };
  for (const [key, param] of Object.entries(FILTER_PARAMS) as [keyof typeof FILTER_PARAMS, string][]) {
    filters[key] = params.getAll(param).filter(Boolean);
  }
  return filters;
}

/** Writes the filters onto the existing parameters, leaving the rest untouched. */
export function scheduleFiltersToParams(filters: AppointmentFilters, current: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(current);
  for (const [key, param] of Object.entries(FILTER_PARAMS) as [keyof typeof FILTER_PARAMS, string][]) {
    params.delete(param);
    // A list missing from the filters writes nothing rather than throwing.
    (filters[key] ?? []).forEach((value) => params.append(param, value));
  }
  return params;
}
