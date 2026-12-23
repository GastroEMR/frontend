import type { AppointmentTab } from '../../types';

/**
 * Tab ids, and the source of truth for `AppointmentTabId`.
 *
 * These are URL segments (`/settings/appointment/<id>`), so they match the paths
 * the settings landing card's rows already link to — renaming one here breaks
 * those links, which is exactly the coupling you want to be visible.
 */
export const APPOINTMENT_TAB_IDS = [
  'availability',
  'types',
  'status',
  'cancellation-policy',
] as const;

/** Tab strip contents, in the order they are shown. */
export const APPOINTMENT_TABS: AppointmentTab[] = [
  { id: 'availability', label: 'Availability' },
  { id: 'types', label: 'Appointment Types' },
  { id: 'status', label: 'Appointment Status' },
  { id: 'cancellation-policy', label: 'Cancellation Policy' },
];

/** Where a bare `/settings/appointment` lands. */
export const APPOINTMENT_TAB_ID_DEFAULT = 'availability' as const;

/** Rows the availability list opens on. Matches the design's paginator. */
export const AVAILABILITY_ROWS_PER_PAGE = 10;

/** Units a default duration can be entered in. Stored singular. */
export const DURATION_UNIT_OPTIONS = [
  { value: 'minute', label: 'Minute' },
  { value: 'hour', label: 'Hour' },
];

/** Longest a single appointment may be booked for, in minutes (8 hours). */
export const MAX_DURATION_MINUTES = 480;

/** Shortest bookable appointment, in minutes. */
export const MIN_DURATION_MINUTES = 5;

export const APPOINTMENT_TITLE_MAX_LENGTH = 80;
