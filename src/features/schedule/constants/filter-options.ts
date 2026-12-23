import { detectTimezone } from '../../../lib/timezones';
import type { AppointmentFilters } from '../types';
import { CARE_TYPES } from './care-types';

/** Panel width from the design (fixed 308px). */
export const FILTER_PANEL_WIDTH = 308;

export const emptyFilters: AppointmentFilters = {
  providers: [],
  locations: [],
  statuses: [],
  appointmentTypes: [],
  careTypes: [],
  modes: [],
  timezone: detectTimezone(),
};

/** The Mode filter — matches each appointment's saved mode, the one the table shows. */
export const MODE_OPTIONS = [
  { value: 'telehealth', label: 'Telehealth' },
  { value: 'in_person', label: 'In person' },
];

/** The Care Type filter. */
export const CARE_TYPE_OPTIONS = Object.entries(CARE_TYPES).map(([value, { label }]) => ({ value, label }));

/** A wait-list entry's priority, most pressing first. */
export const PRIORITY_OPTIONS = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'soon', label: 'Soon' },
  { value: 'routine', label: 'Routine' },
];

/** How many of a filter set's lists hold a pick (a plain value like `timezone` is not a filter) — the rail's
 *  count bubble, the panel header's and the "filtered" empty state. */
export const countPicked = (filters: object) => {
  const { from, to } = filters as { from?: string; to?: string };
  // A From / To pair counts as one filter.
  return Object.values(filters).filter((v) => Array.isArray(v) && v.length).length + (from || to ? 1 : 0);
};

/** Clear filters: every list emptied and the From / To dates blanked; values that are not lists stay. */
export const clearedFilters = <T extends object>(filters: T): T => ({
  ...Object.fromEntries(Object.entries(filters).map(([key, value]) => [key, Array.isArray(value) ? [] : value])),
  from: '',
  to: '',
}) as T;
